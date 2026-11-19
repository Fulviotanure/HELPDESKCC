import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { aceitarConvite, consultarConvite, enviarConvite, hashDoToken } from "./convite";
import { inicializarFabrica } from "./inicializacao";
import { carregarPessoaLogada } from "./sessao";

const MAILPIT = `http://${process.env.SMTP_HOST ?? "localhost"}:8025/api/v1`;
const perfis = new Map<string, string>();

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
});
afterAll(() => banco.$disconnect());

async function agente(perfil: string) {
  const p = await banco.pessoa.create({
    data: { nome: `Agente ${perfil}`, email: `a-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfis.get(perfil)!, situacaoAcesso: "ATIVA" },
  });
  return (await carregarPessoaLogada(p.id))!;
}

async function pessoaSemAcesso(tipo: "AGENTE" | "CLIENTE", perfil: string) {
  return banco.pessoa.create({
    data: { nome: "Convidada Teste", email: `c-${randomUUID()}@${tipo === "AGENTE" ? "conciliadorcontabil.com.br" : "teste.exemplo"}`, tipo, perfilAcessoId: perfis.get(perfil)!, situacaoAcesso: "SEM_ACESSO" },
  });
}

/** Lê no Mailpit o último convite enviado para o e-mail e extrai o token do link. */
async function tokenDoEmail(email: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const busca = await (await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    if (busca.messages?.length) {
      const mensagem = await (await fetch(`${MAILPIT}/message/${busca.messages[0].ID}`)).json();
      const achado = /\/convite\/([A-Za-z0-9_-]+)/.exec(mensagem.Text);
      if (achado) return achado[1];
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("Convite não chegou ao Mailpit.");
}

describe("convite (critério 1)", () => {
  it("convidada cria a senha, fica ativa e consegue entrar; o link vale uma vez", async () => {
    const n1 = await agente("Suporte – N1");
    const pessoa = await pessoaSemAcesso("CLIENTE", "Clientes");
    await enviarConvite(n1, pessoa.id);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } })).situacaoAcesso).toBe("CONVIDADA");

    const token = await tokenDoEmail(pessoa.email!);
    // O banco guarda só o hash, nunca o token.
    expect(await banco.convite.count({ where: { tokenHash: token } })).toBe(0);
    expect(await banco.convite.count({ where: { tokenHash: hashDoToken(token) } })).toBe(1);
    expect(await consultarConvite(token)).toEqual({ valido: true, nome: pessoa.nome, email: pessoa.email });

    await aceitarConvite(token, "senha-nova-segura");
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } });
    expect(depois.situacaoAcesso).toBe("ATIVA");
    expect(depois.emailVerificado).toBe(true);

    const login = await autenticacao.api.signInEmail({ body: { email: pessoa.email!, password: "senha-nova-segura" }, asResponse: true });
    expect(login.status).toBe(200);

    expect(await consultarConvite(token)).toEqual({ valido: false });
    await expect(aceitarConvite(token, "outra-senha-segura")).rejects.toThrow(ErroValidacao);
  });

  it("convite expira em 72 horas", async () => {
    const n1 = await agente("Suporte – N1");
    const pessoa = await pessoaSemAcesso("CLIENTE", "Clientes");
    await enviarConvite(n1, pessoa.id);
    const token = await tokenDoEmail(pessoa.email!);
    const convite = await banco.convite.findUniqueOrThrow({ where: { tokenHash: hashDoToken(token) } });
    const horas = (convite.expiraEm.getTime() - convite.criadoEm.getTime()) / 3600_000;
    expect(Math.round(horas)).toBe(72);

    await banco.convite.update({ where: { id: convite.id }, data: { expiraEm: new Date(Date.now() - 1000) } });
    expect(await consultarConvite(token)).toEqual({ valido: false });
    await expect(aceitarConvite(token, "senha-nova-segura")).rejects.toThrow(ErroValidacao);
  });

  it("reenviar invalida o convite anterior", async () => {
    const n1 = await agente("Suporte – N1");
    const pessoa = await pessoaSemAcesso("CLIENTE", "Clientes");
    await enviarConvite(n1, pessoa.id);
    const primeiro = await tokenDoEmail(pessoa.email!);
    await new Promise((r) => setTimeout(r, 50));
    await enviarConvite(n1, pessoa.id);
    const ativos = await banco.convite.count({ where: { pessoaId: pessoa.id, invalidadoEm: null, usadoEm: null } });
    expect(ativos).toBe(1);
    expect(await consultarConvite(primeiro)).toEqual({ valido: false });
  });

  it("N1 não convida agente; ninguém convida para perfil com permissões que não tem", async () => {
    const n1 = await agente("Suporte – N1");
    await expect(enviarConvite(n1, (await pessoaSemAcesso("AGENTE", "Suporte – N1")).id)).rejects.toThrow(ErroPermissao);

    const n2 = await agente("Suporte – N2");
    await expect(enviarConvite(n2, (await pessoaSemAcesso("AGENTE", "Administradores")).id)).rejects.toThrow(ErroPermissao);
    await expect(enviarConvite(n2, (await pessoaSemAcesso("AGENTE", "Suporte – N1")).id)).resolves.toBeUndefined();
  });

  it("senha curta é recusada", async () => {
    await expect(aceitarConvite("qualquer", "curta")).rejects.toThrow(ErroValidacao);
  });
});
