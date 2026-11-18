import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { adicionarDominio } from "@/modulos/organizacoes/servico";
import { antesDeCriarSessao } from "./ganchos";
import { inicializarFabrica } from "./inicializacao";
import { carregarPessoaLogada } from "./sessao";

const perfis = new Map<string, string>();
beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
});
afterAll(() => banco.$disconnect());

let seq = Math.floor(Math.random() * 1e8);
const empresa = () =>
  banco.organizacao.create({
    data: { tipo: "EMPRESA", nomeFantasia: "Empresa", razaoSocial: "Empresa Ltda", cnpjCpf: completarCnpj(String(++seq).padStart(8, "0") + "0004") },
  });

describe("entrada pelo Google de quem já estava cadastrado (critério 17)", () => {
  it("SEM_ACESSO vira ATIVA, mantém perfil e vínculos e perde convites pendentes", async () => {
    const org = await empresa();
    const pessoa = await banco.pessoa.create({
      data: {
        nome: "Migrada",
        email: `m-${randomUUID()}@teste.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get("Clientes Gestores")!,
        situacaoAcesso: "CONVIDADA",
        vinculos: { create: { organizacaoId: org.id, gestor: true } },
        convites: { create: { tokenHash: randomUUID(), expiraEm: new Date(Date.now() + 3600_000) } },
      },
    });

    expect(await antesDeCriarSessao(pessoa.id, "/callback/:id")).toBe(true);
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id }, include: { vinculos: true, convites: true } });
    expect(depois.situacaoAcesso).toBe("ATIVA");
    expect(depois.emailVerificado).toBe(true);
    expect(depois.perfilAcessoId).toBe(perfis.get("Clientes Gestores"));
    expect(depois.vinculos).toEqual([expect.objectContaining({ organizacaoId: org.id, gestor: true })]);
    expect(depois.convites.every((c) => c.invalidadoEm)).toBe(true);
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: pessoa.id, evento: "ACESSO_ATIVADO_GOOGLE" } })).toBe(1);
  });

  it("por senha, SEM_ACESSO não entra; bloqueada não entra nem pelo Google", async () => {
    const semAcesso = await banco.pessoa.create({
      data: { nome: "Sem acesso", email: `s-${randomUUID()}@teste.exemplo`, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "SEM_ACESSO" },
    });
    expect(await antesDeCriarSessao(semAcesso.id, "/sign-in/email")).toBe(false);
    expect(await antesDeCriarSessao(semAcesso.id, undefined)).toBe(false);
    const bloqueada = await banco.pessoa.update({ where: { id: semAcesso.id }, data: { situacaoAcesso: "BLOQUEADA" } });
    expect(await antesDeCriarSessao(bloqueada.id, "/callback/:id")).toBe(false);
  });
});

describe("limite de tentativas (critério 3)", () => {
  it("a 6ª tentativa de login no mesmo minuto e IP é bloqueada", async () => {
    const ip = `10.250.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    const tentar = () =>
      autenticacao.handler(
        new Request("http://localhost:3000/api/auth/sign-in/email", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-forwarded-for": ip },
          body: JSON.stringify({ email: `x-${randomUUID()}@teste.exemplo`, password: "senha-errada-123" }),
        }),
      );
    const status: number[] = [];
    for (let i = 0; i < 6; i++) status.push((await tentar()).status);
    expect(status.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(status[5]).toBe(429);
  });
});

describe("domínio duplicado (critério 11)", () => {
  it("o mesmo domínio não pertence a duas organizações", async () => {
    const admin = await banco.pessoa.create({
      data: { nome: "Adm", email: `a-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfis.get("Administradores")!, situacaoAcesso: "ATIVA" },
    });
    const autor = (await carregarPessoaLogada(admin.id))!;
    const dominio = `${randomUUID().slice(0, 8)}.exemplo`;
    await adicionarDominio(autor, (await empresa()).id, dominio);
    await expect(adicionarDominio(autor, (await empresa()).id, dominio.toUpperCase())).rejects.toThrow(ErroValidacao);
  });
});
