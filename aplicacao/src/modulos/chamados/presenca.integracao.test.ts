// Quem está vendo o ticket (D-132): olho da conversa e evento "visualizou o ticket" no histórico.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { presencaDoAgente, presencaDoCliente } from "./presenca";

const perfis = new Map<string, string>();
const filas = new Map<string, string>();
let n1: PessoaLogada;
let n2: PessoaLogada;
let clienteId = "";
let orgId = "";

async function agente(perfil: string, fila: string): Promise<PessoaLogada> {
  const p = await banco.pessoa.create({
    data: {
      nome: `${perfil} ${randomUUID().slice(0, 4)}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfis.get(perfil)!,
      situacaoAcesso: "ATIVA",
      equipes: { create: { equipeId: filas.get(fila)! } },
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

async function ticket(interno = false) {
  return banco.chamado.create({
    data: { solicitanteId: clienteId, organizacaoId: orgId, equipeId: filas.get("Suporte – N1")!, assunto: "Ticket de presença", descricao: "x", origem: "INTERNO", interno },
  });
}

const visualizacoes = (chamadoId: string, autorId?: string) => banco.interacao.count({ where: { chamadoId, evento: "CHAMADO_VISUALIZADO", ...(autorId ? { autorId } : {}) } });
const depois = (base: Date, ms: number) => new Date(base.getTime() + ms);

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  for (const e of await banco.equipe.findMany()) filas.set(e.nome, e.id);
  n1 = await agente("Suporte – N1", "Suporte – N1");
  n2 = await agente("Suporte – N2", "Suporte – N2");
  orgId = (
    await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: "Org", razaoSocial: "Org Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
    })
  ).id;
  clienteId = (
    await banco.pessoa.create({
      data: {
        nome: "Cliente Presença",
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get("Clientes")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: orgId } },
      },
    })
  ).id;
});
afterAll(() => banco.$disconnect());

describe("presença no ticket (D-132)", () => {
  it("1ª vez vira evento; avisos seguidos não; quem volta depois de 45 s sem ver gera outro", async () => {
    const t = await ticket();
    const agora = new Date();
    expect(await presencaDoAgente(n1, t.id, agora)).toEqual([{ id: n1.id, nome: n1.nome, tipo: "AGENTE" }]);
    await presencaDoAgente(n1, t.id, depois(agora, 15_000));
    await presencaDoAgente(n1, t.id, depois(agora, 30_000));
    expect(await visualizacoes(t.id, n1.id)).toBe(1);
    await presencaDoAgente(n1, t.id, depois(agora, 30_000 + 46_000));
    expect(await visualizacoes(t.id, n1.id)).toBe(2);
  });

  it("dois avisos juntos da mesma pessoa (duas abas) geram um evento só", async () => {
    const t = await ticket();
    const agora = new Date();
    await Promise.all([presencaDoAgente(n1, t.id, agora), presencaDoAgente(n1, t.id, agora)]);
    expect(await visualizacoes(t.id, n1.id)).toBe(1);
  });

  it("lista quem está vendo agora (agentes e cliente), na ordem de chegada; quem parou some", async () => {
    const t = await ticket();
    const agora = new Date();
    await presencaDoAgente(n2, t.id, agora);
    await presencaDoCliente(clienteId, t.id, depois(agora, 1_000));
    const lista = await presencaDoAgente(n1, t.id, depois(agora, 2_000));
    expect(lista.map((p) => [p.id, p.tipo])).toEqual([
      [n2.id, "AGENTE"],
      [clienteId, "CLIENTE"],
      [n1.id, "AGENTE"],
    ]);
    expect(await visualizacoes(t.id, clienteId)).toBe(1);
    // 50 s depois só o n1 continua avisando: os outros pararam de ver.
    expect((await presencaDoAgente(n1, t.id, depois(agora, 50_000))).map((p) => p.id)).toEqual([n1.id]);
  });

  it("cliente que não pode ver (ticket interno) não marca nada; agente sem chamados.ver_todos é recusado", async () => {
    const interno = await ticket(true);
    await presencaDoCliente(clienteId, interno.id);
    expect(await banco.presencaChamado.count({ where: { chamadoId: interno.id } })).toBe(0);
    expect(await visualizacoes(interno.id)).toBe(0);
    const semVer = { ...n1, permissoes: new Set([...n1.permissoes].filter((p) => p !== "chamados.ver_todos")) } as PessoaLogada;
    await expect(presencaDoAgente(semVer, interno.id)).rejects.toThrow(ErroPermissao);
    await expect(presencaDoAgente(n1, randomUUID())).rejects.toThrow(/não encontrado/);
  });
});
