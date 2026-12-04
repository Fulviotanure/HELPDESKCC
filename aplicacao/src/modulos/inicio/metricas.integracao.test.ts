// Métricas do Início do agente (D-080): atendidos, avaliados, CSAT/NPS e painel da fila Suporte – N1.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { metricasDaPessoa, painelN1 } from "./metricas";

const marca = randomUUID().slice(0, 8);
let agenteId: string;
let outroId: string;
let solicitanteId: string;
let equipeN1: string;
const perfis = new Map<string, string>();
const chamados: string[] = [];
// Quarta-feira, 02/12/2026, 15:00 em Brasília (18:00 UTC).
const AGORA = new Date("2026-12-02T18:00:00Z");

async function pessoa(tipo: "AGENTE" | "CLIENTE", nome: string) {
  return (
    await banco.pessoa.create({
      data: {
        nome: `${nome} ${marca}`,
        email: `met-${randomUUID()}@${tipo === "AGENTE" ? "conciliadorcontabil.com.br" : "cliente.exemplo"}`,
        tipo,
        perfilAcessoId: perfis.get(tipo === "AGENTE" ? "Suporte – N1" : "Clientes")!,
        situacaoAcesso: "ATIVA",
      },
    })
  ).id;
}

async function chamado(dados: { criadoEm?: Date; primeiraRespostaEm?: Date; novoNaFilaDesde?: Date; nota?: number }) {
  const c = await banco.chamado.create({
    data: {
      solicitanteId,
      equipeId: equipeN1,
      assunto: `Métrica ${marca}`,
      descricao: "x",
      origem: "PORTAL",
      criadoEm: dados.criadoEm ?? AGORA,
      primeiraRespostaEm: dados.primeiraRespostaEm ?? null,
      novoNaFilaDesde: dados.novoNaFilaDesde ?? null,
      ...(dados.nota !== undefined ? { avaliacaoNota: dados.nota, avaliadoEm: AGORA, avaliacaoComentario: dados.nota <= 6 ? "ruim" : null } : {}),
    },
  });
  chamados.push(c.id);
  return c.id;
}

async function resposta(chamadoId: string, autorId: string, quando: Date, tipo: "MENSAGEM_PUBLICA" | "NOTA_INTERNA" = "MENSAGEM_PUBLICA") {
  await banco.interacao.create({ data: { chamadoId, autorId, tipo, texto: "ok", criadoEm: quando } });
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  equipeN1 = (await banco.equipe.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id;
  agenteId = await pessoa("AGENTE", "Agente");
  outroId = await pessoa("AGENTE", "Outro");
  solicitanteId = await pessoa("CLIENTE", "Cliente");
});

afterAll(async () => {
  // Interações não podem ser apagadas (imutáveis): os dados do teste ficam no banco de teste, com marca própria.
  await banco.$disconnect();
});

describe("métricas pessoais (D-080)", () => {
  it("conta chamados distintos com resposta pública da pessoa, por dia, semana e mês", async () => {
    const hoje = await chamado({ nota: 10 });
    await resposta(hoje, agenteId, new Date("2026-12-02T13:00:00Z"));
    await resposta(hoje, agenteId, new Date("2026-12-02T14:00:00Z")); // mesma pessoa, mesmo chamado: conta uma vez
    const segunda = await chamado({ nota: 9 });
    await resposta(segunda, agenteId, new Date("2026-11-30T15:00:00Z")); // segunda 30/11: conta na semana, mas é do mês anterior
    const mesAnterior = await chamado({ nota: 3 });
    await resposta(mesAnterior, agenteId, new Date("2026-11-20T15:00:00Z")); // nem semana nem mês
    const soNota = await chamado({});
    await resposta(soNota, agenteId, new Date("2026-12-02T13:00:00Z"), "NOTA_INTERNA"); // nota interna não é atendimento
    const doOutro = await chamado({ nota: 0 });
    await resposta(doOutro, outroId, new Date("2026-12-02T13:00:00Z")); // de outra pessoa

    const m = await metricasDaPessoa(agenteId, AGORA);
    expect(m.atendidos).toEqual({ dia: 1, semana: 2, mes: 1 });
    // Atendidos no mês: só o de hoje (nota 10) -> 1 avaliado, CSAT 100, NPS 100.
    expect(m.satisfacaoMes).toEqual({ avaliados: 1, csat: 100, nps: 100 });
    // Por período (desenho Início): o de hoje vale para dia, semana e mês.
    expect(m.satisfacao.dia).toEqual({ avaliados: 1, csat: 100, nps: 100 });
    expect(m.satisfacao.mes).toEqual(m.satisfacaoMes);
    expect(m.satisfacao.semana.avaliados).toBeGreaterThanOrEqual(1);
    expect(m.csatBateuMeta).toBe(true);
    expect(m.npsBateuMeta).toBe(true);
    // Gráfico do mês inteiro: dezembro tem 31 dias; hoje é 02/12, os seguintes são futuros; 30/11 fica de fora.
    expect(m.serie).toHaveLength(31);
    expect(m.serie[0]).toEqual({ dia: "2026-12-01", atendidos: 0, futuro: false });
    expect(m.serie[1]).toEqual({ dia: "2026-12-02", atendidos: 1, futuro: false });
    expect(m.serie[2].futuro).toBe(true);
    expect(m.serie.at(-1)?.dia).toBe("2026-12-31");
    expect(m.serie.some((s) => s.dia === "2026-11-30")).toBe(false);
  });

  it("sem atendimento, tudo zero e sem CSAT nem NPS", async () => {
    const sem = await pessoa("AGENTE", "Sem atendimento");
    const m = await metricasDaPessoa(sem, AGORA);
    expect(m.atendidos).toEqual({ dia: 0, semana: 0, mes: 0 });
    expect(m.satisfacaoMes).toEqual({ avaliados: 0, csat: null, nps: null });
    expect(m.csatBateuMeta).toBeNull();
    await banco.pessoa.delete({ where: { id: sem } });
  });
});

describe("painel da fila Suporte – N1 (D-080)", () => {
  it("lista quem espera com os minutos na fila e resume as primeiras respostas de hoje", async () => {
    const espera = await chamado({ novoNaFilaDesde: new Date("2026-12-02T17:50:00Z") }); // 10 min
    const respNoPrazo = await chamado({ criadoEm: new Date("2026-12-02T16:00:00Z"), primeiraRespostaEm: new Date("2026-12-02T16:05:00Z") });
    const respFora = await chamado({ criadoEm: new Date("2026-12-02T16:00:00Z"), primeiraRespostaEm: new Date("2026-12-02T16:30:00Z") });
    void respNoPrazo;
    void respFora;
    const painel = await painelN1(AGORA, 1_000_000);
    const meu = painel.esperando.find((c) => c.assunto === `Métrica ${marca}`);
    expect(meu).toMatchObject({ minutos: 10, prazo: "FORA_DO_PRAZO" });
    expect(painel.metaMinutos).toBe(7);
    expect(painel.hoje.respondidas).toBeGreaterThanOrEqual(2);
    expect(painel.hoje.noPrazo).toBeGreaterThanOrEqual(1);
    expect(painel.hoje.foraDoPrazo).toBeGreaterThanOrEqual(1);
    // Regressão (03/12/2026): quem ainda espera há mais de 7 min também conta como fora do prazo.
    expect(painel.hoje.esperandoAtrasados).toBeGreaterThanOrEqual(1);
    expect(painel.hoje.foraDoPrazo).toBe(painel.hoje.respondidas - painel.hoje.noPrazo + painel.hoje.esperandoAtrasados);
    expect(painel.hoje.percentualNoPrazo).toBe(Math.round((painel.hoje.noPrazo / (painel.hoje.noPrazo + painel.hoje.foraDoPrazo)) * 100));
    void espera;
  });

  it("no Início mostra só os que entraram por último, do mais novo ao mais antigo", async () => {
    const todos = await painelN1(AGORA, 1_000_000, true);
    const tres = await painelN1(AGORA, 3, true);
    expect(tres.esperando.length).toBe(Math.min(3, todos.esperando.length));
    expect(tres.esperando.map((c) => c.numero)).toEqual(todos.esperando.slice(0, 3).map((c) => c.numero));
    for (let i = 1; i < todos.esperando.length; i++) expect(todos.esperando[i - 1].desde.getTime()).toBeGreaterThanOrEqual(todos.esperando[i].desde.getTime());
  });
});
