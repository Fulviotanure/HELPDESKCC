// Casos de borda da Etapa 1 (cadastros): curingas na busca, N1 editando empresa existente, proteção 1 em editar e
// excluir perfil, proteção 4 no cadastro, Administradores sob bloqueio simultâneo e vínculos vistos pela organização.
// Dados fictícios com sufixo aleatório.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import {
  adicionarDominio,
  criarDepartamento,
  excluirDepartamento,
  listarOrganizacoes,
  obterOrganizacao,
  salvarOrganizacao,
} from "@/modulos/organizacoes/servico";
import { atualizarPerfil, excluirPerfil } from "@/modulos/permissoes/perfis";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { bloquearPessoa, criarPessoa, listarPessoas, vincularOrganizacao } from "./servico";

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

async function agente(perfil: string) {
  const p = await banco.pessoa.create({
    data: { nome: `Agente ${perfil}`, email: `a-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfis.get(perfil)!, situacaoAcesso: "ATIVA" },
  });
  return (await carregarPessoaLogada(p.id))!;
}

let seq = Math.floor(Math.random() * 1e8);
const cnpjNovo = () => completarCnpj(String(++seq).padStart(8, "0") + "0007");

async function novaEmpresa(autor: Awaited<ReturnType<typeof agente>>, nomeFantasia: string) {
  const r = await salvarOrganizacao(autor, null, form({ nomeFantasia, razaoSocial: `${nomeFantasia} Ltda`, cnpjCpf: cnpjNovo() }));
  if (!("id" in r)) throw new Error(JSON.stringify(r));
  return r.id;
}

describe("busca com % e _ digitados (curingas do LIKE)", () => {
  it("'%' e '_' são literais na busca de organizações", async () => {
    const n2 = await agente("Suporte – N2");
    const marca = randomUUID().slice(0, 8);
    const comSublinhado = await novaEmpresa(n2, `Alfa_X${marca}`);
    const semSublinhado = await novaEmpresa(n2, `AlfaYX${marca}`);
    const comum = await novaEmpresa(n2, `Org${marca}Fim`);

    const porSublinhado = (await listarOrganizacoes(n2, { busca: `a_X${marca}` })).itens.map((i) => i.id);
    expect(porSublinhado).toContain(comSublinhado);
    expect(porSublinhado).not.toContain(semSublinhado);

    expect((await listarOrganizacoes(n2, { busca: `Org%Fim` })).itens.map((i) => i.id)).not.toContain(comum);
    expect((await listarOrganizacoes(n2, { busca: `Org${marca}%` })).itens.map((i) => i.id)).not.toContain(comum);
    // Só '%' não pode trazer tudo.
    const tudo = await listarOrganizacoes(n2, {});
    const soPorcento = await listarOrganizacoes(n2, { busca: "%" });
    expect(soPorcento.total).toBeLessThan(tudo.total);
  });

  it("'%' e '_' são literais na busca de pessoas (nome, e-mail e organização vinculada)", async () => {
    const n2 = await agente("Suporte – N2");
    const marca = randomUUID().slice(0, 8);
    const r = await criarPessoa(n2, form({ nome: `Pessoa ${marca}`, email: `pb-${marca}@teste.exemplo`, perfilAcessoId: perfis.get("Clientes")! }));
    if (!("id" in r)) throw new Error(JSON.stringify(r));
    expect((await listarPessoas(n2, { busca: `Pessoa ${marca}` })).itens.map((i) => i.id)).toContain(r.id);
    expect((await listarPessoas(n2, { busca: `P%${marca}` })).itens.map((i) => i.id)).not.toContain(r.id);
    expect((await listarPessoas(n2, { busca: `pb_${marca}` })).itens.map((i) => i.id)).not.toContain(r.id);
    expect((await listarPessoas(n2, { busca: `pb-${marca}@` })).itens.map((i) => i.id)).toContain(r.id);
    const tudo = await listarPessoas(n2, {});
    expect((await listarPessoas(n2, { busca: "%" })).total).toBeLessThan(tudo.total);
  });
});

describe("N1 (critério 6) em registros que já existem", () => {
  it("não edita empresa existente, não adiciona domínio e não exclui departamento", async () => {
    const n1 = await agente("Suporte – N1");
    const n2 = await agente("Suporte – N2");
    const marca = randomUUID().slice(0, 8);
    const id = await novaEmpresa(n2, `Existente ${marca}`);
    await expect(salvarOrganizacao(n1, id, form({ nomeFantasia: "Alterada pelo N1", razaoSocial: "Alterada Ltda" }))).rejects.toThrow(ErroPermissao);
    expect((await banco.organizacao.findUniqueOrThrow({ where: { id } })).nomeFantasia).toBe(`Existente ${marca}`);
    await expect(adicionarDominio(n1, id, `${marca}.exemplo`)).rejects.toThrow(ErroPermissao);

    // N1 pode cadastrar departamento, mas não excluir.
    await criarDepartamento(n1, id, `Depto ${marca}`);
    const depto = await banco.organizacao.findFirstOrThrow({ where: { organizacaoPaiId: id, tipo: "DEPARTAMENTO" } });
    await expect(excluirDepartamento(n1, depto.id)).rejects.toThrow(ErroPermissao);
  });
});

describe("proteções de perfil que faltavam (critério 7)", () => {
  it("sem perfis.gerenciar não edita nem exclui perfil (proteção 1)", async () => {
    const n2 = await agente("Suporte – N2");
    const id = perfis.get("Suporte – N1")!;
    await expect(atualizarPerfil(n2, id, { nome: "Suporte – N1", descricao: null, escopoChamadosCliente: null, padrao: true, chaves: [] })).rejects.toThrow(ErroPermissao);
    await expect(excluirPerfil(n2, id)).rejects.toThrow(ErroPermissao);
  });

  it("N2 não cadastra pessoa já com perfil Administradores ou Supervisor (proteção 4 no cadastro)", async () => {
    const n2 = await agente("Suporte – N2");
    for (const perfil of ["Administradores", "Supervisor"]) {
      const r = await criarPessoa(n2, form({ nome: `Elevada ${perfil}`, email: `el-${randomUUID()}@teste.exemplo`, perfilAcessoId: perfis.get(perfil)! }));
      expect(r).toEqual({ erros: { perfilAcessoId: expect.any(String) } });
    }
  });
});

describe("Administradores nunca fica sem pessoa ativa (critério 8) — bloqueios simultâneos", () => {
  it("dois administradores bloqueando um ao outro ao mesmo tempo não zeram o perfil", async () => {
    // Só no banco de teste: deixa apenas os dois administradores deste teste ativos.
    await banco.pessoa.updateMany({
      where: { perfilAcessoId: perfis.get("Administradores"), situacaoAcesso: "ATIVA" },
      data: { situacaoAcesso: "BLOQUEADA" },
    });
    const a = await agente("Administradores");
    const b = await agente("Administradores");
    await Promise.allSettled([bloquearPessoa(a, b.id), bloquearPessoa(b, a.id)]);
    const ativos = await banco.pessoa.count({
      where: { perfilAcessoId: perfis.get("Administradores"), situacaoAcesso: "ATIVA", excluidoEm: null },
    });
    // Recria um administrador ativo para não deixar o banco de teste sem nenhum, qualquer que seja o resultado.
    if (ativos === 0) await agente("Administradores");
    expect(ativos).toBeGreaterThanOrEqual(1);
  });
});

describe("pessoa em duas organizações (critério 12) vista pela organização", () => {
  it("aparece no cartão Pessoas das duas empresas, com o gestor certo em cada uma", async () => {
    const n2 = await agente("Suporte – N2");
    const marca = randomUUID().slice(0, 8);
    const a = await novaEmpresa(n2, `Org A ${marca}`);
    const b = await novaEmpresa(n2, `Org B ${marca}`);
    const r = await criarPessoa(n2, form({ nome: `Dupla ${marca}`, perfilAcessoId: perfis.get("Clientes Gestores")!, organizacaoId: a, gestor: "on" }));
    if (!("id" in r)) throw new Error(JSON.stringify(r));
    await vincularOrganizacao(n2, r.id, b, false);

    const orgA = await obterOrganizacao(n2, a);
    const orgB = await obterOrganizacao(n2, b);
    expect(orgA?.vinculos.find((v) => v.pessoa.id === r.id)?.gestor).toBe(true);
    expect(orgB?.vinculos.find((v) => v.pessoa.id === r.id)?.gestor).toBe(false);
  });
});
