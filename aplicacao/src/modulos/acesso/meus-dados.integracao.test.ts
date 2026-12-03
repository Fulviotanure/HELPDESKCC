// Meus dados (D-077): a própria pessoa troca nome, e-mail e senha; nome e foto do Google.
import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { aplicarDadosDoGoogle } from "./dados-google";
import { removerFoto, salvarFoto } from "./foto";
import { inicializarFabrica } from "./inicializacao";
import { alterarMeuEmail, alterarMeuNome, alterarMinhaSenha, temSenha } from "./meus-dados";

const SENHA = "senha-de-teste-123";
const DOMINIO = "conciliadorcontabil.com.br";
let perfilN1 = "";
let perfilClientes = "";

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  perfilN1 = (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Suporte – N1" } })).id;
  perfilClientes = (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Clientes" } })).id;
});
afterAll(() => banco.$disconnect());

async function novaPessoa({ comSenha = true, tipo = "AGENTE" as "AGENTE" | "CLIENTE", nome = "Pessoa Meus Dados" } = {}) {
  const email = tipo === "AGENTE" ? `md-${randomUUID()}@${DOMINIO}` : `md-${randomUUID()}@cliente.exemplo`;
  const pessoa = await banco.pessoa.create({
    data: { nome, email, tipo, perfilAcessoId: tipo === "AGENTE" ? perfilN1 : perfilClientes, situacaoAcesso: "ATIVA" },
  });
  if (comSenha) {
    await banco.contaAcesso.create({ data: { pessoaId: pessoa.id, provedor: "credential", idContaProvedor: pessoa.id, senha: await hashPassword(SENHA) } });
  }
  await banco.contaAcesso.create({ data: { pessoaId: pessoa.id, provedor: "google", idContaProvedor: `g-${randomUUID()}` } });
  const sessao = (id: string) =>
    banco.sessao.create({ data: { pessoaId: pessoa.id, token: `t-${randomUUID()}`, expiraEm: new Date(Date.now() + 3_600_000), id } });
  const atual = await sessao(randomUUID());
  const outra = await sessao(randomUUID());
  return { pessoa, email, atual: atual.id, outra: outra.id };
}

describe("nome", () => {
  it("troca o nome (espaços repetidos viram um) e recusa nome inválido", async () => {
    const { pessoa } = await novaPessoa();
    expect(await alterarMeuNome(pessoa.id, "  Ana   Maria  Souza ")).toEqual({ ok: "Nome atualizado." });
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } })).nome).toBe("Ana Maria Souza");
    expect(await alterarMeuNome(pessoa.id, "a")).toHaveProperty("erros.nome");
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } })).nome).toBe("Ana Maria Souza");
  });

  it("pessoa bloqueada não troca nada", async () => {
    const { pessoa } = await novaPessoa();
    await banco.pessoa.update({ where: { id: pessoa.id }, data: { situacaoAcesso: "BLOQUEADA" } });
    await expect(alterarMeuNome(pessoa.id, "Outro Nome")).rejects.toThrow();
  });
});

describe("e-mail", () => {
  it("com a senha certa: troca, tira o Google, derruba as outras sessões e registra no histórico", async () => {
    const { pessoa, email, atual, outra } = await novaPessoa();
    const novo = `NOVO-${randomUUID()}@${DOMINIO}`;
    expect(await alterarMeuEmail(pessoa.id, atual, novo, SENHA)).toHaveProperty("ok");
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id }, include: { contas: true } });
    expect(depois.email).toBe(novo.toLowerCase());
    expect(depois.emailVerificado).toBe(false);
    expect(depois.contas.map((c) => c.provedor)).toEqual(["credential"]); // a senha continua
    expect(await banco.sessao.findUnique({ where: { id: atual } })).not.toBeNull();
    expect(await banco.sessao.findUnique({ where: { id: outra } })).toBeNull();
    const historico = await banco.historicoAcesso.findFirstOrThrow({ where: { pessoaAlvoId: pessoa.id, evento: "EMAIL_LOGIN_ALTERADO" } });
    expect(historico.autorId).toBe(pessoa.id);
    expect(historico.antes).toEqual({ email });
  });

  it("senha errada, e-mail inválido, igual ao atual ou já usado: recusa sem mudar nada", async () => {
    const { pessoa, email, atual } = await novaPessoa();
    const { email: deOutra } = await novaPessoa();
    expect(await alterarMeuEmail(pessoa.id, atual, `x-${randomUUID()}@${DOMINIO}`, "errada-errada")).toHaveProperty("erros.senhaAtual");
    expect(await alterarMeuEmail(pessoa.id, atual, "sem-arroba", SENHA)).toHaveProperty("erros.email");
    expect(await alterarMeuEmail(pessoa.id, atual, email, SENHA)).toHaveProperty("erros.email");
    expect(await alterarMeuEmail(pessoa.id, atual, deOutra.toUpperCase(), SENHA)).toHaveProperty("erros.email");
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } })).email).toBe(email);
  });

  it("agente só com e-mail do domínio (D-035); cliente com qualquer domínio", async () => {
    const agente = await novaPessoa();
    expect(await alterarMeuEmail(agente.pessoa.id, agente.atual, `x-${randomUUID()}@gmail.com`, SENHA)).toHaveProperty("erros.email");
    const cliente = await novaPessoa({ tipo: "CLIENTE" });
    expect(await alterarMeuEmail(cliente.pessoa.id, cliente.atual, `x-${randomUUID()}@outro.exemplo`, SENHA)).toHaveProperty("ok");
  });

  it("quem só entra com o Google não troca e-mail nem senha", async () => {
    const { pessoa, atual } = await novaPessoa({ comSenha: false });
    expect(await temSenha(pessoa.id)).toBe(false);
    expect(await alterarMeuEmail(pessoa.id, atual, `x-${randomUUID()}@${DOMINIO}`, "")).toHaveProperty("erros.email");
    expect(await alterarMinhaSenha(pessoa.id, atual, "", "nova-senha-123", "nova-senha-123")).toHaveProperty("erros.senhaAtual");
    expect(await banco.contaAcesso.count({ where: { pessoaId: pessoa.id, provedor: "credential" } })).toBe(0);
  });
});

describe("senha", () => {
  it("com a senha certa: troca, derruba as outras sessões e registra SENHA_ALTERADA", async () => {
    const { pessoa, atual, outra } = await novaPessoa();
    expect(await alterarMinhaSenha(pessoa.id, atual, SENHA, "nova-senha-456", "nova-senha-456")).toHaveProperty("ok");
    const conta = await banco.contaAcesso.findFirstOrThrow({ where: { pessoaId: pessoa.id, provedor: "credential" } });
    expect(await verifyPassword({ hash: conta.senha!, password: "nova-senha-456" })).toBe(true);
    expect(await verifyPassword({ hash: conta.senha!, password: SENHA })).toBe(false);
    expect(await banco.sessao.findUnique({ where: { id: atual } })).not.toBeNull();
    expect(await banco.sessao.findUnique({ where: { id: outra } })).toBeNull();
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: pessoa.id, evento: "SENHA_ALTERADA" } })).toBe(1);
  });

  it("recusa senha atual errada, nova curta, confirmação diferente e nova igual à atual", async () => {
    const { pessoa, atual } = await novaPessoa();
    expect(await alterarMinhaSenha(pessoa.id, atual, "errada-errada", "nova-senha-456", "nova-senha-456")).toHaveProperty("erros.senhaAtual");
    expect(await alterarMinhaSenha(pessoa.id, atual, SENHA, "curta", "curta")).toHaveProperty("erros.novaSenha");
    expect(await alterarMinhaSenha(pessoa.id, atual, SENHA, "nova-senha-456", "nova-senha-789")).toHaveProperty("erros.confirmacao");
    expect(await alterarMinhaSenha(pessoa.id, atual, SENHA, SENHA, SENHA)).toHaveProperty("erros.novaSenha");
    const conta = await banco.contaAcesso.findFirstOrThrow({ where: { pessoaId: pessoa.id, provedor: "credential" } });
    expect(await verifyPassword({ hash: conta.senha!, password: SENHA })).toBe(true);
  });

  it("a rota de troca de senha do Better Auth está desligada (só Meus dados troca)", async () => {
    const resposta = await autenticacao.handler(
      new Request("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ currentPassword: SENHA, newPassword: "nova-senha-456" }),
      }),
    );
    expect(resposta.status).toBe(404);
  });
});

describe("dados do Google", () => {
  const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...new Array(196).fill(7)]);
  const FOTO = "https://lh3.googleusercontent.com/a/teste=s96-c";
  const buscarJpeg = () => vi.fn(async () => new Response(JPEG, { status: 200, headers: { "content-type": "image/jpeg" } }));

  it("agente sem foto recebe a do Google (baixada em 256 px, origem GOOGLE)", async () => {
    const { pessoa } = await novaPessoa();
    const buscar = buscarJpeg();
    await aplicarDadosDoGoogle(pessoa.id, { foto: FOTO }, buscar);
    expect(buscar).toHaveBeenCalledWith("https://lh3.googleusercontent.com/a/teste=s256-c", expect.objectContaining({ redirect: "error" }));
    const foto = await banco.fotoPessoa.findUniqueOrThrow({ where: { pessoaId: pessoa.id } });
    expect(foto.origem).toBe("GOOGLE");
  });

  it("não sobrescreve a foto enviada pela pessoa", async () => {
    const { pessoa } = await novaPessoa();
    const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(192).fill(7)]);
    await salvarFoto(pessoa.id, PNG);
    const buscar = buscarJpeg();
    await aplicarDadosDoGoogle(pessoa.id, { foto: FOTO }, buscar);
    expect(buscar).not.toHaveBeenCalled();
    expect((await banco.fotoPessoa.findUniqueOrThrow({ where: { pessoaId: pessoa.id } })).tipo).toBe("image/png");
  });

  it("depois que a pessoa remove a foto, a do Google não volta", async () => {
    const { pessoa } = await novaPessoa();
    await aplicarDadosDoGoogle(pessoa.id, { foto: FOTO }, buscarJpeg());
    await removerFoto(pessoa.id);
    const buscar = buscarJpeg();
    await aplicarDadosDoGoogle(pessoa.id, { foto: FOTO }, buscar);
    expect(buscar).not.toHaveBeenCalled();
    expect(await banco.fotoPessoa.count({ where: { pessoaId: pessoa.id } })).toBe(0);
  });

  it("endereço fora do Google, imagem inválida ou falha de rede: segue sem foto", async () => {
    const { pessoa } = await novaPessoa();
    const buscar = buscarJpeg();
    await aplicarDadosDoGoogle(pessoa.id, { foto: "https://exemplo.com/foto.jpg" }, buscar);
    expect(buscar).not.toHaveBeenCalled();
    await aplicarDadosDoGoogle(pessoa.id, { foto: FOTO }, vi.fn(async () => new Response("<svg/>", { status: 200 })));
    await aplicarDadosDoGoogle(pessoa.id, { foto: FOTO }, vi.fn(async () => Promise.reject(new Error("sem rede"))));
    expect(await banco.fotoPessoa.count({ where: { pessoaId: pessoa.id } })).toBe(0);
  });

  it("cliente não recebe foto (foto é só de agente)", async () => {
    const { pessoa } = await novaPessoa({ tipo: "CLIENTE" });
    const buscar = buscarJpeg();
    await aplicarDadosDoGoogle(pessoa.id, { foto: FOTO }, buscar);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("nome vazio recebe o do Google em iniciais maiúsculas; nome preenchido não muda", async () => {
    const vazio = await novaPessoa({ nome: "" });
    await aplicarDadosDoGoogle(vazio.pessoa.id, { nome: "FULANO DE TAL" }, buscarJpeg());
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: vazio.pessoa.id } })).nome).toBe("Fulano de Tal");
    const cheio = await novaPessoa({ nome: "Nome Escolhido" });
    await aplicarDadosDoGoogle(cheio.pessoa.id, { nome: "FULANO DE TAL" }, buscarJpeg());
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: cheio.pessoa.id } })).nome).toBe("Nome Escolhido");
  });
});
