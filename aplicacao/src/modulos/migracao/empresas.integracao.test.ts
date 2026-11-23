import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import type { ClienteMovidesk, EmpresaMovidesk } from "./empresas";
import { excluirDadosFicticios } from "./ficticios";
import { importarEmpresasEClientes } from "./importacao";

beforeAll(() => inicializarFabrica(banco, undefined));
afterAll(() => banco.$disconnect());

const sufixo = () => randomUUID().slice(0, 8);
const cnpjAleatorio = () => completarCnpj(String(randomInt(1e11, 1e12 - 1)).padStart(12, "0"));

function empresa(campos: Partial<EmpresaMovidesk> = {}): EmpresaMovidesk {
  const nome = `Empresa ${sufixo()}`;
  return {
    registro: 1,
    nomeFantasia: nome,
    razaoSocial: `${nome} Ltda`,
    cnpjCpf: cnpjAleatorio(),
    codigoReferencia: "123",
    codigoReferenciaAdicional: null,
    classificacao: "Prime",
    emailPrincipal: null,
    telefonePrincipal: "(11) 1234-5678",
    cep: "01234567",
    logradouro: "Rua Fictícia",
    numero: "10",
    complemento: null,
    bairro: null,
    cidade: "São Paulo",
    uf: "SP",
    ativo: true,
    observacoesInternas: null,
    bancoDados: "Base_X",
    bancoDados2: null,
    layoutSistemaContabil: "10-Layout",
    cnpjCpfEmpresaContabil: null,
    extratoAutomatico: true,
    pacoteConhecimento: "Sim",
    csResponsavel: null,
    vendedorResponsavel: "Vendedor Fictício",
    ...campos,
  };
}

function cliente(empresas: string[], campos: Partial<ClienteMovidesk> = {}): ClienteMovidesk {
  return {
    registro: 2,
    nome: "Cliente Importado",
    email: `cli-${randomUUID()}@empresa.exemplo`,
    cpf: null,
    cargo: null,
    perfil: "Clientes",
    ativo: true,
    classificacao: null,
    codigoReferencia: `cli-${sufixo()}`,
    codigoReferenciaAdicional: null,
    fusoHorario: null,
    empresas,
    ...campos,
  };
}

describe("importarEmpresasEClientes", () => {
  it("cria empresas com campos adicionais e CS, clientes vinculados (gestor pelo perfil) e histórico", async () => {
    const primeiroNome = `Csteste${sufixo()}`;
    const perfilCs = await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "CS" } });
    const cs = await banco.pessoa.create({
      data: { nome: `${primeiroNome} da Silva`, email: `cs-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfilCs.id },
    });
    const a = empresa({ csResponsavel: primeiroNome });
    const b = empresa({ cnpjCpf: null, ativo: false, csResponsavel: "Ninguém Com Esse Nome", classificacao: "Inexistente" });
    const gestor = cliente([a.nomeFantasia], { perfil: "Clientes Gestores", ativo: false });
    const semEmail = cliente([a.nomeFantasia, b.nomeFantasia], { email: null });

    const r = await importarEmpresasEClientes([a, b], [gestor, semEmail]);
    expect(r).toEqual({
      empresasCriadas: 2,
      empresasJaExistiam: 0,
      clientesCriados: 2,
      clientesJaExistiam: 0,
      clientesBloqueados: 1,
      csNaoEncontrados: 1,
      classificacoesNaoEncontradas: { Inexistente: 1 },
    });

    const orgA = await banco.organizacao.findUniqueOrThrow({ where: { cnpjCpf: a.cnpjCpf! }, include: { classificacao: true } });
    expect(orgA).toMatchObject({ situacao: "ATIVO", csResponsavelId: cs.id, bancoDados: "Base_X", extratoAutomatico: true, uf: "SP" });
    expect(orgA.classificacao?.nome).toBe("PRIME");
    const orgB = await banco.organizacao.findFirstOrThrow({ where: { nomeFantasia: b.nomeFantasia } });
    expect(orgB).toMatchObject({ situacao: "INATIVO", csResponsavelId: null, classificacaoId: null });

    const g = await banco.pessoa.findUniqueOrThrow({ where: { email: gestor.email! }, include: { vinculos: true, historicoComoAlvo: true } });
    expect(g).toMatchObject({ tipo: "CLIENTE", situacaoAcesso: "BLOQUEADA" });
    expect(g.vinculos.map((v) => [v.organizacaoId, v.gestor])).toEqual([[orgA.id, true]]);
    expect(g.historicoComoAlvo[0].depois).toMatchObject({ origem: "importacao_movidesk" });

    const s = await banco.pessoa.findFirstOrThrow({ where: { email: null, codigoReferencia: semEmail.codigoReferencia }, include: { vinculos: true } });
    expect(s.situacaoAcesso).toBe("SEM_ACESSO");
    expect(s.vinculos.map((v) => v.organizacaoId).sort()).toEqual([orgA.id, orgB.id].sort());
  });

  it("rodar de novo não duplica nem altera empresa ou cliente existente", async () => {
    const a = empresa();
    const c = cliente([a.nomeFantasia]);
    await importarEmpresasEClientes([a], [c]);
    await banco.organizacao.update({ where: { cnpjCpf: a.cnpjCpf! }, data: { nomeFantasia: `${a.nomeFantasia} editada` } });

    const r = await importarEmpresasEClientes([a], [c]);
    expect(r).toMatchObject({ empresasCriadas: 0, empresasJaExistiam: 1, clientesCriados: 0, clientesJaExistiam: 1 });
    expect(await banco.organizacao.count({ where: { cnpjCpf: a.cnpjCpf! } })).toBe(1);
    expect((await banco.organizacao.findUniqueOrThrow({ where: { cnpjCpf: a.cnpjCpf! } })).nomeFantasia).toBe(`${a.nomeFantasia} editada`);
  });
});

describe("excluirDadosFicticios", () => {
  it("simula sem alterar e depois exclui pessoas, empresas e departamentos do sufixo, com histórico", async () => {
    const final = `.t${sufixo()}.exemplo`;
    const dominio = `empresa${final}`;
    const perfil = await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Administradores" } });
    // Garante um administrador ativo que não é do sufixo (proteção 5).
    await banco.pessoa.create({
      data: { nome: "Admin Real", email: `adm-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfil.id, situacaoAcesso: "ATIVA" },
    });
    const ficticio = await banco.pessoa.create({
      data: { nome: "Admin Fictício", email: `adm@${dominio}`, tipo: "AGENTE", perfilAcessoId: perfil.id, situacaoAcesso: "ATIVA" },
    });
    const emp = await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: "Fictícia", razaoSocial: "Fictícia Ltda", dominios: { create: { dominio } } },
    });
    const dep = await banco.organizacao.create({ data: { tipo: "DEPARTAMENTO", nomeFantasia: "Fiscal", organizacaoPaiId: emp.id } });
    const outra = await banco.organizacao.create({ data: { tipo: "EMPRESA", nomeFantasia: "Outra", razaoSocial: "Outra Ltda" } });

    const simulado = await excluirDadosFicticios({ gravar: false, sufixo: final });
    expect(simulado).toEqual({ agentes: 1, clientes: 0, empresas: 1, departamentos: 1, chamadosFicticios: 0 });
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: ficticio.id } })).excluidoEm).toBeNull();

    await excluirDadosFicticios({ gravar: true, sufixo: final });
    const p = await banco.pessoa.findUniqueOrThrow({ where: { id: ficticio.id }, include: { historicoComoAlvo: true } });
    expect(p.excluidoEm).not.toBeNull();
    expect(p.historicoComoAlvo.at(-1)).toMatchObject({ evento: "PESSOA_BLOQUEADA" });
    const orgs = await banco.organizacao.findMany({ where: { id: { in: [emp.id, dep.id, outra.id] } } });
    expect(Object.fromEntries(orgs.map((o) => [o.id, o.excluidoEm !== null]))).toEqual({ [emp.id]: true, [dep.id]: true, [outra.id]: false });
  });

  it("recusa sufixo inválido", async () => {
    await expect(excluirDadosFicticios({ gravar: false, sufixo: "%" })).rejects.toThrow("Sufixo inválido.");
  });
});
