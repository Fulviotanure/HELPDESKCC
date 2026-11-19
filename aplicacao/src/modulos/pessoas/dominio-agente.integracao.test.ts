// D-035: pessoa do tipo AGENTE só com e-mail @conciliadorcontabil.com.br (cadastro, troca de e-mail e convite).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { enviarConvite } from "@/modulos/acesso/convite";
import { MENSAGEM_EMAIL_AGENTE } from "@/modulos/acesso/google";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada } from "@/modulos/acesso/sessao";
import { atualizarPessoa, criarPessoa } from "./servico";

const perfis = new Map<string, string>();
beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
});
afterAll(() => banco.$disconnect());

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

async function administrador() {
  const p = await banco.pessoa.create({
    data: { nome: "Adm", email: `adm-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfis.get("Administradores")!, situacaoAcesso: "ATIVA" },
  });
  return (await carregarPessoaLogada(p.id))!;
}

describe("D-035: e-mail de agente só do domínio da empresa", () => {
  it("cadastro de agente com Gmail é recusado; com o domínio, aceito (maiúsculas não importam)", async () => {
    const adm = await administrador();
    const perfilN1 = perfis.get("Suporte – N1")!;
    expect(await criarPessoa(adm, form({ nome: "Agente Gmail", email: `g-${randomUUID()}@gmail.exemplo`, perfilAcessoId: perfilN1 }))).toEqual({
      erros: { email: MENSAGEM_EMAIL_AGENTE },
    });
    // Domínio parecido não passa.
    expect(
      await criarPessoa(adm, form({ nome: "Agente Falso", email: `f-${randomUUID()}@conciliadorcontabil.com.br.exemplo`, perfilAcessoId: perfilN1 })),
    ).toEqual({ erros: { email: MENSAGEM_EMAIL_AGENTE } });
    const ok = await criarPessoa(adm, form({ nome: "Agente Ok", email: `OK-${randomUUID()}@ConciliadorContabil.com.br`, perfilAcessoId: perfilN1 }));
    expect("id" in ok).toBe(true);
  });

  it("cliente continua com qualquer e-mail", async () => {
    const adm = await administrador();
    const r = await criarPessoa(adm, form({ nome: "Cliente Gmail", email: `cg-${randomUUID()}@gmail.exemplo`, perfilAcessoId: perfis.get("Clientes")! }));
    expect("id" in r).toBe(true);
  });

  it("trocar o e-mail de um agente para fora do domínio é recusado e nada muda", async () => {
    const adm = await administrador();
    const email = `ag-${randomUUID()}@conciliadorcontabil.com.br`;
    const agente = await banco.pessoa.create({
      data: { nome: "Agente", email, tipo: "AGENTE", perfilAcessoId: perfis.get("Suporte – N1")!, situacaoAcesso: "ATIVA" },
    });
    expect(await atualizarPessoa(adm, agente.id, form({ nome: "Agente", email: `x-${randomUUID()}@gmail.exemplo` }))).toEqual({
      erros: { email: MENSAGEM_EMAIL_AGENTE },
    });
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: agente.id } });
    expect(depois.email).toBe(email);
    expect(depois.situacaoAcesso).toBe("ATIVA");
  });

  it("agente antigo com e-mail de fora pode ter outros dados editados, mas não recebe convite", async () => {
    const adm = await administrador();
    const email = `antigo-${randomUUID()}@gmail.exemplo`;
    const agente = await banco.pessoa.create({
      data: { nome: "Agente Antigo", email, tipo: "AGENTE", perfilAcessoId: perfis.get("Suporte – N1")!, situacaoAcesso: "SEM_ACESSO" },
    });
    expect("id" in (await atualizarPessoa(adm, agente.id, form({ nome: "Agente Antigo Editado", email })))).toBe(true);
    await expect(enviarConvite(adm, agente.id)).rejects.toThrow(ErroValidacao);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: agente.id } })).situacaoAcesso).toBe("SEM_ACESSO");
  });
});
