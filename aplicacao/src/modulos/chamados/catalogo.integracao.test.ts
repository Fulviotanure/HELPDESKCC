// Etapa 2, passo 4: catálogo de serviços e campos adicionais.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import {
  alternarServicoAtivo,
  atualizarCampo,
  atualizarServico,
  criarCampo,
  criarServico,
  moverServico,
  vincularCampo,
} from "./catalogo";

let adm: PessoaLogada;
let n1: PessoaLogada;

async function agente(perfil: string) {
  const perfilId = (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: perfil } })).id;
  const p = await banco.pessoa.create({
    data: { nome: perfil, email: `ag-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfilId, situacaoAcesso: "ATIVA" },
  });
  return (await carregarPessoaLogada(p.id))!;
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  adm = await agente("Administradores");
  n1 = await agente("Suporte – N1");
});
afterAll(() => banco.$disconnect());

const nome = (base: string) => `${base} ${randomUUID().slice(0, 6)}`;
const servico = (n: string, paiId: string | null = null) => criarServico(adm, { nome: n, paiId, equipeId: null, orientacao: null });

describe("serviços", () => {
  it("só catalogo.gerenciar mexe no catálogo", async () => {
    await expect(criarServico(n1, { nome: nome("X"), paiId: null, equipeId: null, orientacao: null })).rejects.toThrow(ErroPermissao);
  });

  it("até 3 níveis, sem ciclo e sem nome repetido no mesmo nível", async () => {
    const a = await servico(nome("A"));
    const b = await servico("Nível B", a);
    const c = await servico("Nível C", b);
    await expect(servico("Nível D", c)).rejects.toThrow(/3 níveis/);
    await expect(servico("nível b", a)).rejects.toThrow(/com este nome/);
    await expect(atualizarServico(adm, a, { nome: (await banco.servico.findUniqueOrThrow({ where: { id: a } })).nome, paiId: c, equipeId: null, orientacao: null })).rejects.toThrow(
      /dentro dele mesmo/,
    );
  });

  it("mover troca a posição entre irmãos", async () => {
    const pai = await servico(nome("Pai"));
    const [x, y] = [await servico("Filho X", pai), await servico("Filho Y", pai)];
    await moverServico(adm, y, "acima");
    const ordem = await banco.servico.findMany({ where: { paiId: pai }, orderBy: { ordem: "asc" }, select: { id: true } });
    expect(ordem.map((s) => s.id)).toEqual([y, x]);
  });

  it("desativar é reversível e não apaga", async () => {
    const s = await servico(nome("Temporário"));
    await alternarServicoAtivo(adm, s);
    expect((await banco.servico.findUniqueOrThrow({ where: { id: s } })).ativo).toBe(false);
    await alternarServicoAtivo(adm, s);
    expect((await banco.servico.findUniqueOrThrow({ where: { id: s } })).ativo).toBe(true);
  });
});

describe("campos adicionais", () => {
  it("lista exige opções; nome único; tipo não muda depois de preenchido", async () => {
    await expect(criarCampo(adm, { nome: nome("Lista vazia"), tipo: "LISTA", opcoes: ["", " "], visivelCliente: false })).rejects.toThrow(ErroValidacao);
    const n = nome("Banco");
    const id = await criarCampo(adm, { nome: n, tipo: "LISTA", opcoes: ["A", "A", "B"], visivelCliente: true });
    expect((await banco.campoAdicional.findUniqueOrThrow({ where: { id } })).opcoes).toEqual(["A", "B"]);
    await expect(criarCampo(adm, { nome: n, tipo: "TEXTO", opcoes: [], visivelCliente: false })).rejects.toThrow(/mesmo nome|Já existe/);

    // Com valor gravado em um chamado, trocar o tipo é recusado (renomear continua permitido).
    const fila = await banco.equipe.findUniqueOrThrow({ where: { nome: "Suporte – N1" } });
    const chamado = await banco.chamado.create({
      data: { solicitanteId: adm.id, equipeId: fila.id, assunto: "Assunto de teste válido", descricao: "x", origem: "INTERNO", interno: true },
    });
    await banco.chamadoValorCampo.create({ data: { chamadoId: chamado.id, campoId: id, valor: "A" } });
    await expect(atualizarCampo(adm, id, { nome: n, tipo: "TEXTO", opcoes: [], visivelCliente: true })).rejects.toThrow(/tipo não muda/);
    await expect(atualizarCampo(adm, id, { nome: `${n} novo`, tipo: "LISTA", opcoes: ["A", "B", "C"], visivelCliente: true })).resolves.toBeUndefined();

    // Auditoria M3: campo interno já preenchido não passa a ser visível ao cliente.
    const nomeInterno = nome("DB interno");
    const interno = await criarCampo(adm, { nome: nomeInterno, tipo: "TEXTO", opcoes: [], visivelCliente: false });
    await banco.chamadoValorCampo.create({ data: { chamadoId: chamado.id, campoId: interno, valor: "base-123" } });
    await expect(atualizarCampo(adm, interno, { nome: nomeInterno, tipo: "TEXTO", opcoes: [], visivelCliente: true })).rejects.toThrow(/não pode passar a ser visível/);
  });

  it("ligar de novo atualiza o obrigatório", async () => {
    const s = await servico(nome("Com campo"));
    const campo = await criarCampo(adm, { nome: nome("Data"), tipo: "DATA", opcoes: [], visivelCliente: true });
    await vincularCampo(adm, campo, s, false);
    await vincularCampo(adm, campo, s, true);
    const ligacoes = await banco.servicoCampo.findMany({ where: { servicoId: s } });
    expect(ligacoes).toEqual([expect.objectContaining({ campoId: campo, obrigatorio: true })]);
  });
});
