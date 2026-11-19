// D-042: empresa dos agentes e consulta de CNPJ (sem rede: só as recusas antes da chamada externa).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { criarPessoa } from "@/modulos/pessoas/servico";
import { concluirPrimeiroAcessoCliente } from "@/modulos/acesso/primeiro-acesso";
import { consultarCnpj, dentroDoLimite } from "./consulta-cnpj";
import { definirEmpresaDosAgentes, excluirOrganizacao } from "./servico";

let adm: PessoaLogada;
let n2: PessoaLogada;
const perfis = new Map<string, string>();

async function agente(perfil: string) {
  const p = await banco.pessoa.create({
    data: { nome: perfil, email: `ag-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfis.get(perfil)!, situacaoAcesso: "ATIVA" },
  });
  return (await carregarPessoaLogada(p.id))!;
}

const empresa = () =>
  banco.organizacao.create({
    data: { tipo: "EMPRESA", nomeFantasia: "Casa", razaoSocial: "Casa Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
  });

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  adm = await agente("Administradores");
  n2 = await agente("Suporte – N2");
});
// Não deixa a marcação para os outros testes.
afterAll(async () => {
  await banco.organizacao.updateMany({ where: { empresaDosAgentes: true }, data: { empresaDosAgentes: false } });
  await banco.$disconnect();
});

describe("empresa dos agentes", () => {
  it("só conta.configurar marca; vincula os agentes atuais e os novos; só uma; não é excluída", async () => {
    const casa = await empresa();
    await expect(definirEmpresaDosAgentes(n2, casa.id)).rejects.toThrow(ErroPermissao);
    await definirEmpresaDosAgentes(adm, casa.id);
    expect(await banco.vinculoOrganizacao.count({ where: { organizacaoId: casa.id, pessoaId: { in: [adm.id, n2.id] } } })).toBe(2);

    const form = new FormData();
    form.set("nome", "Agente Novo");
    form.set("email", `novo-${randomUUID()}@conciliadorcontabil.com.br`);
    form.set("perfilAcessoId", perfis.get("Suporte – N1")!);
    const r = await criarPessoa(adm, form);
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    expect(await banco.vinculoOrganizacao.count({ where: { organizacaoId: casa.id, pessoaId: r.id } })).toBe(1);

    const outra = await empresa();
    await definirEmpresaDosAgentes(adm, outra.id);
    expect(await banco.organizacao.count({ where: { empresaDosAgentes: true } })).toBe(1);
    await expect(excluirOrganizacao(adm, outra.id)).rejects.toThrow(/não pode ser excluída/);

    // Auditoria M4: ninguém de fora se vincula à empresa dos agentes pelo primeiro acesso de cliente.
    const deFora = await banco.pessoa.create({ data: { nome: "De fora", email: `fora-${randomUUID()}@gmail.exemplo`, situacaoAcesso: "PRIMEIRO_ACESSO" } });
    await expect(concluirPrimeiroAcessoCliente(deFora.id, { empresa: "Casa", cnpj: outra.cnpjCpf! })).rejects.toThrow(/próprio Conciliador/);
    expect(await banco.vinculoOrganizacao.count({ where: { pessoaId: deFora.id } })).toBe(0);
  });
});

describe("consulta de CNPJ", () => {
  it("recusa CNPJ inválido sem chamar o serviço externo", async () => {
    expect(await consultarCnpj("11.111.111/1111-11")).toEqual({ erro: "CNPJ inválido." });
    expect(await consultarCnpj("123")).toEqual({ erro: "CNPJ inválido." });
  });

  it("limite de 10 consultas por minuto por pessoa (auditoria B6)", () => {
    const pessoa = randomUUID();
    const agora = Date.now();
    for (let i = 0; i < 10; i++) expect(dentroDoLimite(pessoa, agora)).toBe(true);
    expect(dentroDoLimite(pessoa, agora)).toBe(false);
    expect(dentroDoLimite(pessoa, agora + 61_000)).toBe(true);
  });
});
