import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "./inicializacao";

const SENHA = "senha-de-teste-123";
let perfilN1 = "";

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  perfilN1 = (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Suporte – N1" } })).id;
});
afterAll(() => banco.$disconnect());

async function criarComSenha(situacaoAcesso: "ATIVA" | "BLOQUEADA" | "SEM_ACESSO", excluida = false) {
  const email = `p-${randomUUID()}@teste.exemplo`;
  const pessoa = await banco.pessoa.create({
    data: {
      nome: "Pessoa de teste",
      email,
      tipo: "AGENTE",
      perfilAcessoId: perfilN1,
      situacaoAcesso,
      excluidoEm: excluida ? new Date() : null,
    },
  });
  await banco.contaAcesso.create({
    data: { pessoaId: pessoa.id, provedor: "credential", idContaProvedor: pessoa.id, senha: await hashPassword(SENHA) },
  });
  return { pessoa, email };
}

const entrar = (email: string, password = SENHA) =>
  autenticacao.api.signInEmail({ body: { email, password }, asResponse: true });

describe("login com senha", () => {
  it("pessoa ativa entra e a sessão fica no banco", async () => {
    const { pessoa, email } = await criarComSenha("ATIVA");
    const resposta = await entrar(email);
    expect(resposta.status).toBe(200);
    expect(await banco.sessao.count({ where: { pessoaId: pessoa.id } })).toBe(1);
  });

  it("senha errada é recusada com a mesma resposta de e-mail inexistente (critério 3)", async () => {
    const { email } = await criarComSenha("ATIVA");
    const errada = await entrar(email, "outra-senha-qualquer");
    const inexistente = await entrar(`nao-existe-${randomUUID()}@teste.exemplo`);
    expect(errada.status).toBe(401);
    expect(inexistente.status).toBe(401);
    expect((await errada.json()).code).toBe((await inexistente.json()).code);
  });

  it("bloqueada, excluída ou sem acesso não entram, mesmo com a senha certa (critério 4)", async () => {
    for (const [situacao, excluida] of [["BLOQUEADA", false], ["ATIVA", true], ["SEM_ACESSO", false]] as const) {
      const { pessoa, email } = await criarComSenha(situacao, excluida);
      const resposta = await entrar(email);
      expect(resposta.status).not.toBe(200);
      expect(await banco.sessao.count({ where: { pessoaId: pessoa.id } })).toBe(0);
    }
  });

  it("cadastro público por e-mail e senha não existe (critério 2)", async () => {
    const resposta = await autenticacao.handler(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ email: `x-${randomUUID()}@teste.exemplo`, password: SENHA, name: "x" }),
      }),
    );
    expect(resposta.status).toBe(404);
  });
});
