// Testador independente (Etapa 2): casos de borda das regras do chamado (especificação 02, seções 3 e 4; critérios
// 1–7, 9a, 9b, 13 e 14; D-039, D-041). Dados fictícios, criados aqui com nomes aleatórios.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { StatusChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { criarEquipe } from "@/modulos/configuracoes/servico";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { chamadoParaCliente, linhaDoTempoDoCliente } from "./cliente";
import { opcoesDeDestino } from "./destinos";
import { obterChamadoParaAgente } from "./leitura";
import type { AcaoResposta } from "./regras";
import {
  abrirChamado,
  adicionarSolicitante,
  alterarDados,
  alterarStatus,
  assumir,
  editarNotaInterna,
  encaminhar,
  MENSAGEM_VERSAO,
  registrarMensagemDoCliente,
  registrarNotaInterna,
  removerSolicitante,
  responder,
} from "./servico";

const perfis = new Map<string, string>();
const filas = new Map<string, string>();
let adm: PessoaLogada;
let n1: PessoaLogada;
let agA: PessoaLogada; // membro da fila de teste e da fila B
let agB: PessoaLogada; // membro só da fila de teste
let filaTeste = "";
let filaB = "";
let orgId = "";
let clienteId = "";
let adicionalClienteId = "";
let s1 = ""; // folha com campo opcional (TEXTO)
let s2 = ""; // folha com campo obrigatório (LISTA)
let s3Pai = ""; // tem filho: não é escolhível
let s4Inativo = "";
let campoOpcional = "";
let campoObrigatorio = "";
let nomeS1 = "";
let nomeS2 = "";

const sufixo = () => randomUUID().slice(0, 6);

async function agente(perfil: string, equipes: string[]): Promise<PessoaLogada> {
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente borda ${sufixo()}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfis.get(perfil)!,
      situacaoAcesso: "ATIVA",
      equipes: { create: equipes.map((equipeId) => ({ equipeId })) },
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

async function cliente(orgs: string[], extra: { situacaoAcesso?: "ATIVA" | "BLOQUEADA" } = {}) {
  return banco.pessoa.create({
    data: {
      nome: `Cliente borda ${sufixo()}`,
      email: `cl-${randomUUID()}@cliente.exemplo`,
      tipo: "CLIENTE",
      perfilAcessoId: perfis.get("Clientes")!,
      situacaoAcesso: extra.situacaoAcesso ?? "ATIVA",
      vinculos: { create: orgs.map((organizacaoId) => ({ organizacaoId })) },
    },
  });
}

const novaOrg = () =>
  banco.organizacao.create({
    data: {
      tipo: "EMPRESA",
      nomeFantasia: `Org borda ${sufixo()}`,
      razaoSocial: "Org Borda Ltda",
      cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
    },
  });

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  for (const e of await banco.equipe.findMany()) filas.set(e.nome, e.id);
  adm = await agente("Administradores", []);
  n1 = await agente("Suporte – N1", [filas.get("Suporte – N1")!]);
  filaTeste = await criarEquipe(adm, `Fila borda ${sufixo()}`, "");
  filaB = await criarEquipe(adm, `Fila borda B ${sufixo()}`, "");
  agA = await agente("Suporte – N2", [filaTeste, filaB]);
  agB = await agente("Suporte – N2", [filaTeste]);

  orgId = (await novaOrg()).id;
  clienteId = (await cliente([orgId])).id;
  adicionalClienteId = (await cliente([orgId])).id;

  const m = sufixo();
  nomeS1 = `Serviço S1 ${m}`;
  nomeS2 = `Serviço S2 ${m}`;
  s1 = (await banco.servico.create({ data: { nome: nomeS1 } })).id;
  s2 = (await banco.servico.create({ data: { nome: nomeS2 } })).id;
  s3Pai = (await banco.servico.create({ data: { nome: `Serviço S3 ${m}` } })).id;
  await banco.servico.create({ data: { nome: `Serviço S3a ${m}`, paiId: s3Pai } });
  s4Inativo = (await banco.servico.create({ data: { nome: `Serviço S4 ${m}`, ativo: false } })).id;
  campoOpcional = (
    await banco.campoAdicional.create({
      data: { nome: `Opcional ${m}`, tipo: "TEXTO", visivelCliente: false, servicos: { create: { servicoId: s1 } } },
    })
  ).id;
  campoObrigatorio = (
    await banco.campoAdicional.create({
      data: { nome: `Obrigatório ${m}`, tipo: "LISTA", opcoes: ["X", "Y"], visivelCliente: true, servicos: { create: { servicoId: s2, obrigatorio: true } } },
    })
  ).id;
});
afterAll(() => banco.$disconnect());

async function abrir(extra: Partial<Parameters<typeof abrirChamado>[1]> = {}) {
  const r = await abrirChamado(n1, {
    solicitanteId: clienteId,
    servicoId: s1,
    assunto: "Chamado de borda do testador",
    descricao: "Descrição fictícia.",
    ...extra,
  });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}
const ler = (id: string) => banco.chamado.findUniqueOrThrow({ where: { id } });
const contar = (chamadoId: string, filtro: Record<string, unknown>) => banco.interacao.count({ where: { chamadoId, ...filtro } });

/** Chamado num status qualquer, com responsável (agA) quando o status pede. FECHADO é simulado direto no banco. */
async function emStatus(status: StatusChamado) {
  const c = await abrir();
  if (status === "NOVO") return c;
  await assumir(agA, c.id);
  if (status === "AGUARDANDO_CLIENTE") await responder(agA, c.id, "Aguardo retorno.", "AGUARDAR_CLIENTE");
  if (status === "RESOLVIDO" || status === "FECHADO") await responder(agA, c.id, "Resolvido.", "RESOLVER");
  if (status === "FECHADO") await banco.chamado.update({ where: { id: c.id }, data: { status: "FECHADO", fechadoEm: new Date() } });
  return c;
}

// ─── Critério 1: número único também pela regra de abertura ─────────────────

describe("numeração (critério 1)", () => {
  it("aberturas simultâneas pelo serviço recebem números distintos", async () => {
    const criados = await Promise.all(Array.from({ length: 8 }, () => abrir()));
    expect(new Set(criados.map((c) => c.numero)).size).toBe(8);
  });
});

// ─── Critério 2: limites da abertura ────────────────────────────────────────

describe("abertura: limites (critério 2)", () => {
  it("assunto com exatamente 10 e 150 caracteres passa; 9 e 151 não", async () => {
    await expect(abrir({ assunto: "a".repeat(10) })).resolves.toHaveProperty("id");
    await expect(abrir({ assunto: "a".repeat(150) })).resolves.toHaveProperty("id");
    for (const assunto of ["a".repeat(9), "a".repeat(151), "   a   b   "]) {
      const r = await abrirChamado(n1, { solicitanteId: clienteId, servicoId: s1, assunto, descricao: "x" });
      expect("erros" in r && r.erros.assunto).toBeTruthy();
    }
  });

  it("serviço inativo, com filhos ou inexistente; origem do portal; urgência inválida", async () => {
    const base = { solicitanteId: clienteId, assunto: "Assunto válido de teste", descricao: "x" };
    for (const servicoId of [s4Inativo, s3Pai, randomUUID(), "nao-e-uuid"]) {
      const r = await abrirChamado(n1, { ...base, servicoId });
      expect("erros" in r && r.erros.servicoId).toBeTruthy();
    }
    const portal = await abrirChamado(n1, { ...base, servicoId: s1, origem: "PORTAL" });
    expect("erros" in portal && portal.erros.origem).toBeTruthy();
    const urg = await abrirChamado(n1, { ...base, servicoId: s1, urgencia: "CRITICA" });
    expect("erros" in urg && urg.erros.urgencia).toBeTruthy();
  });

  it("solicitante bloqueado não recebe ticket novo", async () => {
    const bloqueado = await cliente([orgId], { situacaoAcesso: "BLOQUEADA" });
    const r = await abrirChamado(n1, { solicitanteId: bloqueado.id, servicoId: s1, assunto: "Assunto válido de teste", descricao: "x" });
    expect("erros" in r && r.erros.solicitanteId).toBeTruthy();
  });

  it("cliente com duas organizações precisa escolher; sem vínculo é recusado", async () => {
    const outra = await novaOrg();
    const dois = await cliente([orgId, outra.id]);
    const r = await abrirChamado(n1, { solicitanteId: dois.id, servicoId: s1, assunto: "Assunto válido de teste", descricao: "x" });
    expect("erros" in r && r.erros.organizacaoId).toBeTruthy();
    const ok = await abrir({ solicitanteId: dois.id, organizacaoId: outra.id });
    expect((await ler(ok.id)).organizacaoId).toBe(outra.id);
    const sem = await cliente([]);
    const r2 = await abrirChamado(n1, { solicitanteId: sem.id, servicoId: s1, assunto: "Assunto válido de teste", descricao: "x" });
    expect("erros" in r2 && r2.erros.organizacaoId).toBeTruthy();
  });

  it("campo obrigatório com valor fora da lista é recusado; valor certo é gravado", async () => {
    const r = await abrirChamado(n1, {
      solicitanteId: clienteId,
      servicoId: s2,
      assunto: "Assunto válido de teste",
      descricao: "x",
      campos: { [campoObrigatorio]: "Z" },
    });
    expect("erros" in r && r.erros[`campo_${campoObrigatorio}`]).toBe("Valor inválido.");
    const ok = await abrir({ servicoId: s2, campos: { [campoObrigatorio]: "Y" } });
    expect(await banco.chamadoValorCampo.findMany({ where: { chamadoId: ok.id }, select: { valor: true } })).toEqual([{ valor: "Y" }]);
  });
});

// ─── Critério 3 e 4: ações do editor de resposta a partir de cada status ─────

type Esperado = StatusChamado | RegExp;
const MATRIZ: Record<StatusChamado, Record<AcaoResposta, Esperado>> = {
  // D-079: quem responde ticket sem agente o assume; com serviço definido, já pode resolver.
  NOVO: { RESPONDER: "EM_ATENDIMENTO", AGUARDAR_CLIENTE: "AGUARDANDO_CLIENTE", RESOLVER: "RESOLVIDO" },
  EM_ATENDIMENTO: { RESPONDER: "EM_ATENDIMENTO", AGUARDAR_CLIENTE: "AGUARDANDO_CLIENTE", RESOLVER: "RESOLVIDO" },
  AGUARDANDO_CLIENTE: { RESPONDER: "EM_ATENDIMENTO", AGUARDAR_CLIENTE: "AGUARDANDO_CLIENTE", RESOLVER: "RESOLVIDO" },
  // Resolvido: "Responder" reabre (D-041); "aguardar cliente" não é transição do diagrama (seção 4).
  RESOLVIDO: { RESPONDER: "EM_ATENDIMENTO", AGUARDAR_CLIENTE: /Não é possível/, RESOLVER: "RESOLVIDO" },
  FECHADO: { RESPONDER: /só aceita nota/, AGUARDAR_CLIENTE: /só aceita nota/, RESOLVER: /só aceita nota/ },
};

describe("responder: cada ação a partir de cada status (critérios 3 e 4)", () => {
  for (const [de, acoes] of Object.entries(MATRIZ) as [StatusChamado, Record<AcaoResposta, Esperado>][]) {
    for (const [acao, esperado] of Object.entries(acoes) as [AcaoResposta, Esperado][]) {
      it(`${de} + ${acao} → ${esperado instanceof RegExp ? "recusado" : esperado}`, async () => {
        const c = await emStatus(de);
        const antes = await ler(c.id);
        const mensagensAntes = await contar(c.id, { tipo: "MENSAGEM_PUBLICA" });
        const eventosAntes = await contar(c.id, { evento: "STATUS_ALTERADO" });
        const autor = antes.responsavelId ? agA : n1;
        if (esperado instanceof RegExp) {
          await expect(responder(autor, c.id, "Tentativa de resposta.", acao)).rejects.toThrow(esperado);
          const depois = await ler(c.id);
          expect(depois.status).toBe(de);
          expect(depois.versao).toBe(antes.versao);
          expect(await contar(c.id, { tipo: "MENSAGEM_PUBLICA" })).toBe(mensagensAntes); // nada gravado
          return;
        }
        await responder(autor, c.id, "Resposta pública do teste.", acao);
        const depois = await ler(c.id);
        expect(depois.status).toBe(esperado);
        expect(depois.versao).toBe(antes.versao + 1);
        expect(depois.primeiraRespostaEm).not.toBeNull();
        expect(depois.novoNaFilaDesde).toBeNull();
        expect(await contar(c.id, { tipo: "MENSAGEM_PUBLICA" })).toBe(mensagensAntes + 1);
        expect(await contar(c.id, { evento: "STATUS_ALTERADO" })).toBe(eventosAntes + (esperado === de ? 0 : 1));
        if (esperado === "RESOLVIDO") expect(depois.resolvidoEm).not.toBeNull();
        else expect(depois.resolvidoEm).toBeNull();
        if (esperado !== "EM_ATENDIMENTO" || autor.id === depois.responsavelId) expect(depois.aguardandoAgenteDesde).toBeNull();
      });
    }
  }

  it("primeira resposta não é sobrescrita pelas seguintes", async () => {
    const c = await abrir();
    await responder(n1, c.id, "Primeira.");
    const primeira = (await ler(c.id)).primeiraRespostaEm;
    await responder(n1, c.id, "Segunda.");
    expect((await ler(c.id)).primeiraRespostaEm).toEqual(primeira);
  });

  it("D-079: sem agente o status não muda; quem responde assume o ticket", async () => {
    const c = await abrir();
    for (const para of ["EM_ATENDIMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO"] as StatusChamado[]) {
      await expect(alterarStatus(n1, c.id, para)).rejects.toThrow(/Assuma o ticket/);
    }
    expect((await ler(c.id)).status).toBe("NOVO");
    await responder(n1, c.id, "Respondi sem assumir antes.");
    const d = await ler(c.id);
    expect(d.responsavelId).toBe(n1.id);
    expect(d.status).toBe("EM_ATENDIMENTO");
    expect(await contar(c.id, { evento: "RESPONSAVEL_ALTERADO" })).toBe(1);
  });

  it("ação desconhecida (inclusive nome de propriedade de objeto) e texto vazio são recusados", async () => {
    const c = await abrir();
    for (const acao of ["FECHAR", "toString", "__proto__", "constructor"]) {
      await expect(responder(n1, c.id, "Texto.", acao as AcaoResposta)).rejects.toThrow(/Ação inválida/);
    }
    await expect(responder(n1, c.id, "   \n  ")).rejects.toThrow(ErroValidacao);
    await expect(responder(n1, c.id, "x".repeat(20_001))).rejects.toThrow(ErroValidacao);
    expect(await contar(c.id, { tipo: "MENSAGEM_PUBLICA" })).toBe(0);
  });
});

describe("alterarStatus: transições (critério 3)", () => {
  it("Resolvido → Em atendimento limpa resolvidoEm; Resolvido → Fechado é recusado", async () => {
    const c = await emStatus("RESOLVIDO");
    await expect(alterarStatus(n1, c.id, "FECHADO")).rejects.toThrow(/Não é possível/);
    await alterarStatus(n1, c.id, "EM_ATENDIMENTO");
    const d = await ler(c.id);
    expect(d.status).toBe("EM_ATENDIMENTO");
    expect(d.resolvidoEm).toBeNull();
  });

  it("Fechado não volta; Novo não é escolhido; status desconhecido é recusado", async () => {
    const f = await emStatus("FECHADO");
    for (const para of ["EM_ATENDIMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO", "NOVO"] as StatusChamado[]) {
      await expect(alterarStatus(n1, f.id, para)).rejects.toThrow(ErroValidacao);
    }
    const a = await emStatus("EM_ATENDIMENTO");
    await expect(alterarStatus(n1, a.id, "NOVO")).rejects.toThrow(/Não é possível/);
    await expect(alterarStatus(n1, a.id, "PERDIDO" as StatusChamado)).rejects.toThrow(/Status inválido/);
  });

  it("D-117: não existe Cancelado; pedir esse status é recusado e nada muda", async () => {
    const c = await abrir();
    await assumir(n1, c.id);
    const antes = await ler(c.id);
    await expect(alterarStatus(n1, c.id, "CANCELADO" as StatusChamado)).rejects.toThrow(/Status inválido/);
    const d = await ler(c.id);
    expect(d.status).toBe(antes.status);
    expect(d.versao).toBe(antes.versao);
  });

  it("mesmo status é aceito sem evento nem nova versão", async () => {
    const c = await emStatus("EM_ATENDIMENTO");
    const antes = await ler(c.id);
    await alterarStatus(n1, c.id, "EM_ATENDIMENTO");
    expect((await ler(c.id)).versao).toBe(antes.versao);
  });
});

// ─── Critério 5: mensagem do cliente em cada status ─────────────────────────

describe("mensagem do cliente em cada status (critério 5)", () => {
  const casos: [StatusChamado, StatusChamado | RegExp][] = [
    ["NOVO", "NOVO"],
    ["EM_ATENDIMENTO", "EM_ATENDIMENTO"],
    ["AGUARDANDO_CLIENTE", "EM_ATENDIMENTO"],
    ["RESOLVIDO", "EM_ATENDIMENTO"],
    ["FECHADO", /encerrado/],
  ];
  for (const [de, esperado] of casos) {
    it(`${de} → ${esperado instanceof RegExp ? "recusada" : esperado}`, async () => {
      const c = await emStatus(de);
      const antes = await ler(c.id);
      if (esperado instanceof RegExp) {
        await expect(registrarMensagemDoCliente(clienteId, c.id, "Mensagem do cliente.")).rejects.toThrow(esperado);
        expect(await contar(c.id, { tipo: "MENSAGEM_PUBLICA", autorId: clienteId })).toBe(0);
        return;
      }
      await registrarMensagemDoCliente(clienteId, c.id, "Mensagem do cliente.");
      const d = await ler(c.id);
      expect(d.status).toBe(esperado);
      expect(d.aguardandoAgenteDesde).not.toBeNull();
      expect(d.resolvidoEm).toBeNull();
      expect(d.novoNaFilaDesde?.getTime() ?? null).toBe(antes.novoNaFilaDesde?.getTime() ?? null); // não mexe em "Novos"
      expect(await contar(c.id, { evento: "STATUS_ALTERADO", autorId: clienteId })).toBe(esperado === de ? 0 : 1);
    });
  }

  it("segunda mensagem mantém o 'aguardando desde' da primeira", async () => {
    const c = await emStatus("EM_ATENDIMENTO");
    await responder(agA, c.id, "Responsável respondeu.");
    await registrarMensagemDoCliente(clienteId, c.id, "Primeira.");
    const desde = (await ler(c.id)).aguardandoAgenteDesde;
    await registrarMensagemDoCliente(clienteId, c.id, "Segunda.");
    expect((await ler(c.id)).aguardandoAgenteDesde).toEqual(desde);
  });

  it("solicitante adicional pode mandar; ao sair, 'não encontrado'; cliente bloqueado e agente também", async () => {
    const c = await abrir();
    const r = await adicionarSolicitante(n1, c.id, adicionalClienteId);
    expect(r).toHaveProperty("versao");
    await registrarMensagemDoCliente(adicionalClienteId, c.id, "Sou solicitante adicional.");
    await removerSolicitante(n1, c.id, adicionalClienteId);
    await expect(registrarMensagemDoCliente(adicionalClienteId, c.id, "Ainda posso?")).rejects.toThrow(/não encontrado/);
    // Solicitante bloqueado depois da abertura não manda mais mensagem.
    const bloqueado = await cliente([orgId]);
    const doBloqueado = await abrir({ solicitanteId: bloqueado.id });
    await banco.pessoa.update({ where: { id: bloqueado.id }, data: { situacaoAcesso: "BLOQUEADA" } });
    await expect(registrarMensagemDoCliente(bloqueado.id, doBloqueado.id, "Oi")).rejects.toThrow(/não encontrado/);
    await expect(registrarMensagemDoCliente(n1.id, c.id, "Sou agente")).rejects.toThrow(/não encontrado/);
    await expect(registrarMensagemDoCliente(clienteId, randomUUID(), "Oi")).rejects.toThrow(/não encontrado/);
    await expect(registrarMensagemDoCliente("x", c.id, "Oi")).rejects.toThrow(/não encontrado/);
  });
});

// ─── Atribuição e encaminhamento (D-038, D-039, critério 9b) ────────────────

describe("assumir", () => {
  it("já sendo responsável: nada muda (sem evento, mesma versão)", async () => {
    const c = await abrir();
    await assumir(agA, c.id);
    const antes = await ler(c.id);
    const eventos = await contar(c.id, { tipo: "EVENTO" });
    const r = await assumir(agA, c.id, antes.versao);
    expect(r.versao).toBe(antes.versao);
    expect((await ler(c.id)).versao).toBe(antes.versao);
    expect(await contar(c.id, { tipo: "EVENTO" })).toBe(eventos);
  });

  it("Novo → Em atendimento e marca aguardando; mantém a fila e o 'novo na fila'", async () => {
    const c = await abrir();
    await assumir(agA, c.id);
    const d = await ler(c.id);
    expect(d.status).toBe("EM_ATENDIMENTO");
    expect(d.equipeId).toBe(filas.get("Suporte – N1"));
    expect(d.aguardandoAgenteDesde).not.toBeNull();
    expect(d.novoNaFilaDesde).not.toBeNull();
    expect(await contar(c.id, { evento: "EQUIPE_ALTERADA" })).toBe(0);
  });

  it("em Aguardando cliente: troca o responsável sem mudar status nem marcar aguardando agente", async () => {
    const c = await emStatus("AGUARDANDO_CLIENTE");
    await assumir(agB, c.id);
    const d = await ler(c.id);
    expect(d.responsavelId).toBe(agB.id);
    expect(d.status).toBe("AGUARDANDO_CLIENTE");
    expect(d.aguardandoAgenteDesde).toBeNull();
  });

  it("resolvido ou fechado não são assumidos", async () => {
    for (const s of ["RESOLVIDO", "FECHADO"] as StatusChamado[]) {
      const c = await emStatus(s);
      await expect(assumir(agB, c.id)).rejects.toThrow(/abertos/);
    }
  });

  it("versão desatualizada é recusada (critério 14)", async () => {
    const c = await abrir();
    const { versao } = await ler(c.id);
    await responder(n1, c.id, "Muda a versão."); // D-079: responder também assume (fica com o N1)
    await expect(assumir(agA, c.id, versao)).rejects.toThrow(MENSAGEM_VERSAO);
    expect((await ler(c.id)).responsavelId).toBe(n1.id);
  });
});

describe("encaminhar: bordas (critério 9b)", () => {
  it("para a mesma fila, sem responsável: sem evento de fila; volta a 'Novos' (e ao status Novo) mesmo depois de respondido", async () => {
    const c = await abrir();
    await responder(n1, c.id, "Já respondido."); // D-079: quem responde assume
    expect((await ler(c.id)).novoNaFilaDesde).toBeNull();
    await encaminhar(n1, c.id, { equipeId: filas.get("Suporte – N1")! });
    const d = await ler(c.id);
    expect(d.novoNaFilaDesde).not.toBeNull();
    expect(d.responsavelId).toBeNull();
    expect(d.status).toBe("NOVO");
    expect(await contar(c.id, { evento: "EQUIPE_ALTERADA" })).toBe(0);
    expect(await contar(c.id, { evento: "RESPONSAVEL_ALTERADO", depois: { equals: { responsavel: null } } })).toBe(1);
  });

  it("só a fila tira o responsável (evento) e o status volta a Novo (D-079)", async () => {
    const c = await emStatus("AGUARDANDO_CLIENTE");
    await encaminhar(n1, c.id, { equipeId: filaTeste });
    const d = await ler(c.id);
    expect(d.responsavelId).toBeNull();
    expect(d.equipeId).toBe(filaTeste);
    expect(d.status).toBe("NOVO");
    expect(d.aguardandoAgenteDesde).toBeNull();
    expect(await contar(c.id, { evento: "STATUS_ALTERADO", depois: { equals: { status: "NOVO", motivo: "ticket sem agente" } } })).toBe(1);
    expect(await contar(c.id, { evento: "RESPONSAVEL_ALTERADO", depois: { equals: { responsavel: null } } })).toBe(1);
    expect(await contar(c.id, { evento: "EQUIPE_ALTERADA" })).toBe(1);
  });

  it("para a mesma pessoa na mesma fila: nenhum evento, status e marcadores intactos", async () => {
    const c = await abrir();
    await encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: agA.id });
    await responder(agA, c.id, "Peguei.");
    const antes = await ler(c.id);
    const eventos = await contar(c.id, { tipo: "EVENTO" });
    await encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: agA.id });
    const d = await ler(c.id);
    expect(await contar(c.id, { tipo: "EVENTO" })).toBe(eventos);
    expect(d.status).toBe(antes.status);
    expect(d.aguardandoAgenteDesde).toBeNull();
    expect(d.novoNaFilaDesde).toBeNull();
  });

  it("mesma pessoa em outra fila de que é membro: evento de fila e de volta a 'Novos' da nova fila", async () => {
    const c = await abrir();
    await encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: agA.id });
    await responder(agA, c.id, "Peguei.");
    await encaminhar(n1, c.id, { equipeId: filaB, responsavelId: agA.id });
    const d = await ler(c.id);
    expect(d.equipeId).toBe(filaB);
    expect(d.responsavelId).toBe(agA.id);
    expect(d.novoNaFilaDesde).not.toBeNull();
    expect(await contar(c.id, { evento: "RESPONSAVEL_ALTERADO" })).toBe(1); // só o primeiro
  });

  it("pessoa nova em Aguardando cliente: não volta a Em atendimento nem marca aguardando agente", async () => {
    const c = await emStatus("AGUARDANDO_CLIENTE");
    await encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: agB.id });
    const d = await ler(c.id);
    expect(d.status).toBe("AGUARDANDO_CLIENTE");
    expect(d.aguardandoAgenteDesde).toBeNull();
    expect(d.novoNaFilaDesde).not.toBeNull();
  });

  it("recusa fila inativa ou inexistente, agente bloqueado, cliente e agente de outra fila", async () => {
    const c = await abrir();
    const inativa = await banco.equipe.create({ data: { nome: `Inativa ${sufixo()}`, ativa: false } });
    await expect(encaminhar(n1, c.id, { equipeId: inativa.id })).rejects.toThrow(/Fila inválida/);
    await expect(encaminhar(n1, c.id, { equipeId: randomUUID() })).rejects.toThrow(/Fila inválida/);
    await expect(encaminhar(n1, c.id, { equipeId: "lixo" })).rejects.toThrow(/Fila inválida/);
    const bloqueado = await banco.pessoa.create({
      data: {
        nome: "Bloqueado",
        email: `bl-${randomUUID()}@conciliadorcontabil.com.br`,
        tipo: "AGENTE",
        perfilAcessoId: perfis.get("Suporte – N2")!,
        situacaoAcesso: "BLOQUEADA",
        equipes: { create: { equipeId: filaTeste } },
      },
    });
    await expect(encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: bloqueado.id })).rejects.toThrow(/agente ativo/);
    await expect(encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: clienteId })).rejects.toThrow(/agente ativo/);
    await expect(encaminhar(n1, c.id, { equipeId: filaB, responsavelId: agB.id })).rejects.toThrow(/agente ativo/);
    const d = await ler(c.id);
    expect(d.equipeId).toBe(filas.get("Suporte – N1"));
    expect(d.responsavelId).toBeNull();
  });

  it("D-123: agente da fila ainda sem o primeiro login (SEM_ACESSO) aparece no seletor e recebe o ticket", async () => {
    const c = await abrir();
    const novato = await banco.pessoa.create({
      data: {
        nome: `Novato ${sufixo()}`,
        email: `nv-${randomUUID()}@conciliadorcontabil.com.br`,
        tipo: "AGENTE",
        perfilAcessoId: perfis.get("Suporte – N2")!,
        situacaoAcesso: "SEM_ACESSO",
        equipes: { create: { equipeId: filaTeste } },
      },
    });
    const opcoes = await opcoesDeDestino();
    expect(opcoes.find((f) => f.id === filaTeste)?.agentes.map((a) => a.id)).toContain(novato.id);
    await encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: novato.id });
    const d = await ler(c.id);
    expect(d.equipeId).toBe(filaTeste);
    expect(d.responsavelId).toBe(novato.id);
  });

  it("resolvido ou encerrado não é encaminhado", async () => {
    for (const s of ["RESOLVIDO", "FECHADO"] as StatusChamado[]) {
      const c = await emStatus(s);
      await expect(encaminhar(n1, c.id, { equipeId: filaTeste })).rejects.toThrow(/abertos/);
    }
  });

  it("versão desatualizada é recusada e nada muda (critério 14)", async () => {
    const c = await abrir();
    const { versao } = await ler(c.id);
    await alterarDados(n1, c.id, { urgencia: "URGENTE" });
    await expect(encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: agA.id }, versao)).rejects.toThrow(MENSAGEM_VERSAO);
    const d = await ler(c.id);
    expect(d.equipeId).toBe(filas.get("Suporte – N1"));
    expect(await contar(c.id, { evento: "EQUIPE_ALTERADA" })).toBe(0);
  });
});

// ─── Critério 14: versão em status e resposta; corrida real ─────────────────

describe("edição simultânea (critério 14)", () => {
  it("status e resposta com versão desatualizada são recusados sem gravar nada", async () => {
    const c = await emStatus("EM_ATENDIMENTO");
    const { versao } = await ler(c.id);
    await alterarDados(n1, c.id, { urgencia: "URGENTE" });
    await expect(alterarStatus(agA, c.id, "AGUARDANDO_CLIENTE", { versao })).rejects.toThrow(MENSAGEM_VERSAO);
    const mensagens = await contar(c.id, { tipo: "MENSAGEM_PUBLICA" });
    await expect(responder(agA, c.id, "Texto", "RESPONDER", versao)).rejects.toThrow(MENSAGEM_VERSAO);
    expect(await contar(c.id, { tipo: "MENSAGEM_PUBLICA" })).toBe(mensagens);
    expect((await ler(c.id)).status).toBe("EM_ATENDIMENTO");
  });

  it("duas edições ao mesmo tempo com a mesma versão: só uma passa", async () => {
    const c = await abrir();
    const { versao } = await ler(c.id);
    const r = await Promise.allSettled([
      alterarDados(n1, c.id, { urgencia: "URGENTE" }, versao),
      alterarDados(agA, c.id, { urgencia: "URGENTE" }, versao),
    ]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(r.filter((x) => x.status === "rejected")).toHaveLength(1);
    expect(await contar(c.id, { evento: "URGENCIA_ALTERADA" })).toBe(1);
  });

  it("dois agentes assumem ao mesmo tempo com a mesma versão: só um fica responsável", async () => {
    const c = await abrir();
    const { versao } = await ler(c.id);
    const r = await Promise.allSettled([assumir(agA, c.id, versao), assumir(agB, c.id, versao)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await contar(c.id, { evento: "RESPONSAVEL_ALTERADO" })).toBe(1);
  });

  it("nota interna não muda a versão (D-041)", async () => {
    const c = await abrir();
    await assumir(n1, c.id); // em ticket Novo a nota atribui o ticket (e aí muda a versão); com agente, não
    const { versao } = await ler(c.id);
    await registrarNotaInterna(n1, c.id, "Nota que não conflita.");
    expect((await ler(c.id)).versao).toBe(versao);
    await expect(alterarDados(agA, c.id, { urgencia: "URGENTE" }, versao)).resolves.toHaveProperty("versao");
  });
});

// ─── Dados do chamado: serviço, campos, tags, observadores ──────────────────

describe("alterarDados: serviço e campos adicionais", () => {
  it("trocar para serviço com campo obrigatório novo exige o campo e não grava nada", async () => {
    const c = await abrir({ campos: { [campoOpcional]: "abc" } });
    const antes = await ler(c.id);
    const r = await alterarDados(n1, c.id, { servicoId: s2 }, antes.versao);
    expect("erros" in r && r.erros[`campo_${campoObrigatorio}`]).toBe("Campo obrigatório.");
    const d = await ler(c.id);
    expect(d.servicoId).toBe(s1);
    expect(d.versao).toBe(antes.versao);
    expect(await contar(c.id, { evento: "SERVICO_ALTERADO" })).toBe(0);
    expect(await banco.chamadoValorCampo.count({ where: { chamadoId: c.id } })).toBe(1);
  });

  it("trocar com o campo obrigatório preenchido: evento com os nomes, valores do serviço antigo saem", async () => {
    const c = await abrir({ campos: { [campoOpcional]: "abc" } });
    const r = await alterarDados(n1, c.id, { servicoId: s2, campos: { [campoObrigatorio]: "X" } });
    expect(r).toHaveProperty("versao");
    expect((await ler(c.id)).servicoId).toBe(s2);
    const valores = await banco.chamadoValorCampo.findMany({ where: { chamadoId: c.id }, select: { campoId: true, valor: true } });
    expect(valores).toEqual([{ campoId: campoObrigatorio, valor: "X" }]);
    const ev = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, evento: "SERVICO_ALTERADO" } });
    expect(ev.antes).toEqual({ servico: nomeS1 });
    expect(ev.depois).toEqual({ servico: nomeS2 });
  });

  it("remover valor: opcional sai; obrigatório é recusado; valor fora da lista é recusado", async () => {
    const c = await abrir({ campos: { [campoOpcional]: "abc" } });
    expect(await alterarDados(n1, c.id, { campos: { [campoOpcional]: "" } })).toHaveProperty("versao");
    expect(await banco.chamadoValorCampo.count({ where: { chamadoId: c.id } })).toBe(0);
    expect(await alterarDados(n1, c.id, { campos: { [campoOpcional]: "  novo  " } })).toHaveProperty("versao");
    expect((await banco.chamadoValorCampo.findFirstOrThrow({ where: { chamadoId: c.id } })).valor).toBe("novo");

    const o = await abrir({ servicoId: s2, campos: { [campoObrigatorio]: "X" } });
    const vazio = await alterarDados(n1, o.id, { campos: { [campoObrigatorio]: "" } });
    expect("erros" in vazio && vazio.erros[`campo_${campoObrigatorio}`]).toBe("Campo obrigatório.");
    const fora = await alterarDados(n1, o.id, { campos: { [campoObrigatorio]: "Z" } });
    expect("erros" in fora && fora.erros[`campo_${campoObrigatorio}`]).toBe("Valor inválido.");
    expect((await banco.chamadoValorCampo.findFirstOrThrow({ where: { chamadoId: o.id } })).valor).toBe("X");
  });

  it("campo de outro serviço e serviços não escolhíveis são recusados", async () => {
    const c = await abrir();
    const r = await alterarDados(n1, c.id, { campos: { [campoObrigatorio]: "X" } });
    expect("erros" in r && r.erros.campos).toBeTruthy();
    for (const servicoId of [s3Pai, s4Inativo, randomUUID(), "lixo"]) {
      const x = await alterarDados(n1, c.id, { servicoId });
      expect("erros" in x && x.erros.servicoId).toBeTruthy();
    }
  });

  it("assunto igual depois de normalizar não gera evento; urgência e assunto inválidos são recusados", async () => {
    const c = await abrir({ assunto: "Assunto que não muda" });
    await alterarDados(n1, c.id, { assunto: "  Assunto   que não muda " });
    expect(await contar(c.id, { evento: "ASSUNTO_ALTERADO" })).toBe(0);
    const r = await alterarDados(n1, c.id, { assunto: "curto", urgencia: "CRITICA" });
    expect("erros" in r && Object.keys(r.erros).sort()).toEqual(["assunto", "urgencia"]);
  });

  it("justificativa é gravada, aparece ao cliente e pode ser limpa", async () => {
    const c = await abrir();
    await alterarDados(n1, c.id, { justificativa: "Prazo depende do banco." });
    expect((await chamadoParaCliente(clienteId, c.id))?.justificativa).toBe("Prazo depende do banco.");
    await alterarDados(n1, c.id, { justificativa: "" });
    expect((await ler(c.id)).justificativa).toBeNull();
  });

  it("encerrado não aceita alteração de dados", async () => {
    for (const s of ["FECHADO"] as StatusChamado[]) {
      const c = await emStatus(s);
      await expect(alterarDados(n1, c.id, { urgencia: "URGENTE" })).rejects.toThrow(/só aceita nota/);
    }
  });
});

describe("tags e solicitantes adicionais", () => {
  it("tags com maiúsculas e repetidas viram uma só, minúscula; lista vazia limpa; 11 tags é recusado", async () => {
    const nome = `Fechamento${sufixo()}`;
    const c = await abrir({ tags: [nome.toUpperCase(), nome, ` ${nome.toLowerCase()} `] });
    const tags = await banco.chamadoTag.findMany({ where: { chamadoId: c.id }, select: { tag: { select: { nome: true } } } });
    expect(tags.map((t) => t.tag.nome)).toEqual([nome.toLowerCase()]);
    const outro = await abrir({ tags: [nome] }); // reaproveita a tag existente
    expect(await banco.tag.count({ where: { nome: nome.toLowerCase() } })).toBe(1);
    await alterarDados(n1, outro.id, { tags: [] });
    expect(await banco.chamadoTag.count({ where: { chamadoId: outro.id } })).toBe(0);
    const r = await alterarDados(n1, c.id, { tags: Array.from({ length: 11 }, (_, i) => `t${i}-${nome}`) });
    expect("erros" in r && r.erros.tags).toBeTruthy();
  });

  it("abertura com adicionais: o principal na lista é ignorado; repetidos contam uma vez; agente, pessoa excluída, sem tipo, id inválido e mais de 20 são recusados", async () => {
    const c = await abrir({ solicitantesAdicionaisIds: [clienteId, adicionalClienteId, adicionalClienteId] });
    const adicionais = await banco.chamadoSolicitante.findMany({ where: { chamadoId: c.id }, select: { pessoaId: true } });
    expect(adicionais.map((o) => o.pessoaId)).toEqual([adicionalClienteId]);

    const excluida = await banco.pessoa.create({
      data: {
        nome: "Excluída",
        email: `ex-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get("Clientes")!,
        situacaoAcesso: "ATIVA",
        excluidoEm: new Date(),
        vinculos: { create: { organizacaoId: orgId } },
      },
    });
    const semTipo = await banco.pessoa.create({ data: { nome: "Sem tipo", email: `st-${randomUUID()}@cliente.exemplo`, situacaoAcesso: "PRIMEIRO_ACESSO" } });
    const base = { solicitanteId: clienteId, organizacaoId: orgId, servicoId: s1, assunto: "Chamado de teste dos adicionais", descricao: "Descrição fictícia." };
    for (const id of [excluida.id, semTipo.id, randomUUID(), "lixo", agB.id]) {
      const x = await abrirChamado(n1, { ...base, solicitantesAdicionaisIds: [id] });
      expect("erros" in x && x.erros.solicitantesAdicionais).toBeTruthy();
    }
    const antes = await banco.chamado.count({ where: { assunto: base.assunto } });
    const muitos = await abrirChamado(n1, { ...base, solicitantesAdicionaisIds: Array.from({ length: 21 }, () => randomUUID()) });
    expect("erros" in muitos && muitos.erros.solicitantesAdicionais).toMatch(/No máximo/);
    expect(await banco.chamado.count({ where: { assunto: base.assunto } })).toBe(antes); // nada foi aberto
  });
});

describe("solicitantes adicionais em ticket sem empresa", () => {
  it("ticket interno de agente sem vínculo: cliente não entra; agente sim", async () => {
    const semVinculo = await agente("Suporte – N2", []);
    await banco.vinculoOrganizacao.deleteMany({ where: { pessoaId: semVinculo.id } }); // só os vínculos deste agente fictício
    const c = await abrir({ solicitanteId: semVinculo.id, interno: true, origem: "INTERNO" });
    expect((await ler(c.id)).organizacaoId).toBeNull();
    await expect(adicionarSolicitante(n1, c.id, adicionalClienteId)).rejects.toThrow(/não pode ser solicitante/);
    expect(await adicionarSolicitante(n1, c.id, agB.id)).toHaveProperty("versao");
  });
});

// ─── Critério 7: notas internas ─────────────────────────────────────────────

describe("notas internas (critério 7)", () => {
  it("o autor edita a própria nota e a versão anterior é guardada; texto igual não cria versão", async () => {
    const c = await abrir();
    await registrarNotaInterna(agA, c.id, "Versão 1");
    const nota = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, tipo: "NOTA_INTERNA" } });
    await editarNotaInterna(agA, nota.id, "Versão 2");
    await editarNotaInterna(agA, nota.id, "  Versão 2  ");
    const versoes = await banco.interacaoVersao.findMany({ where: { interacaoId: nota.id } });
    expect(versoes.map((v) => v.textoAnterior)).toEqual(["Versão 1"]);
    const d = await banco.interacao.findUniqueOrThrow({ where: { id: nota.id } });
    expect(d.texto).toBe("Versão 2");
    expect(d.editadoEm).not.toBeNull();
  });

  it("mensagem pública e evento não são editáveis como nota; nota em ticket inexistente é recusada", async () => {
    const c = await abrir();
    await responder(n1, c.id, "Mensagem pública.");
    const msg = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA" } });
    const ev = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, tipo: "EVENTO" } });
    await expect(editarNotaInterna(adm, msg.id, "Alterada")).rejects.toThrow(/Nota não encontrada/);
    await expect(editarNotaInterna(adm, ev.id, "Alterada")).rejects.toThrow(/Nota não encontrada/);
    await expect(registrarNotaInterna(n1, randomUUID(), "Nota")).rejects.toThrow(/não encontrado/);
  });

  it("nota em ticket fechado é aceita", async () => {
    const c = await emStatus("FECHADO");
    await expect(registrarNotaInterna(agA, c.id, "Registro depois de fechado.")).resolves.toBeUndefined();
  });
});

// ─── Critério 6: vazamento para o cliente ───────────────────────────────────

describe("vazamento para o cliente (critério 6)", () => {
  it("motivo de cancelamento antigo, eventos de fila/responsável/serviço e notas editadas não saem", async () => {
    const c = await abrir({ campos: { [campoOpcional]: "CAMPO_INTERNO_SECRETO" } });
    await registrarNotaInterna(n1, c.id, "NOTA_V1_SECRETA");
    const nota = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, tipo: "NOTA_INTERNA" } });
    await editarNotaInterna(n1, nota.id, "NOTA_V2_SECRETA");
    await encaminhar(n1, c.id, { equipeId: filaTeste, responsavelId: agA.id });
    await alterarDados(n1, c.id, { urgencia: "URGENTE" });
    await responder(agA, c.id, "Resposta visível.");
    // Cancelamento de antes da D-117: o evento antigo continua na linha do tempo (imutável) e o cliente vê só "Cancelado".
    await banco.interacao.create({ data: { chamadoId: c.id, autorId: agA.id, tipo: "EVENTO", evento: "STATUS_ALTERADO", antes: { status: "EM_ATENDIMENTO" }, depois: { status: "CANCELADO", motivo: "MOTIVO_INTERNO_SECRETO" } } });

    const linha = await linhaDoTempoDoCliente(clienteId, c.id);
    const dados = await chamadoParaCliente(clienteId, c.id);
    expect(dados).not.toBeNull();
    const tudo = JSON.stringify(linha) + JSON.stringify(dados);
    for (const segredo of ["NOTA_V1_SECRETA", "NOTA_V2_SECRETA", "MOTIVO_INTERNO_SECRETO", "CAMPO_INTERNO_SECRETO", "Fila borda", "URGENTE", "Opcional"]) {
      expect(tudo).not.toContain(segredo);
    }
    expect(linha?.filter((i) => i.tipo === "mensagem").map((i) => (i as { texto: string }).texto)).toEqual(["Resposta visível."]);
    expect(linha?.filter((i) => i.tipo === "status").map((i) => (i as { rotulo: string }).rotulo)).toEqual(["Aberto", "Cancelado"]);
  });

  it("id que não é UUID não derruba a leitura do cliente", async () => {
    await expect(chamadoParaCliente(clienteId, "nao-e-uuid")).resolves.toBeNull();
    await expect(linhaDoTempoDoCliente(clienteId, "nao-e-uuid")).resolves.toBeNull();
    await expect(chamadoParaCliente(clienteId, randomUUID())).resolves.toBeNull();
    await expect(chamadoParaCliente("nao-e-uuid", randomUUID())).resolves.toBeNull();
  });
});

// ─── Critérios 9a e 13: acesso ──────────────────────────────────────────────

describe("acesso (critérios 9a e 13)", () => {
  it("N1 abre por link um ticket da fila do CS; número inválido devolve nada", async () => {
    const c = await abrir();
    await encaminhar(n1, c.id, { equipeId: filas.get("CS")! });
    const lido = await obterChamadoParaAgente(n1, String(c.numero));
    expect(lido?.id).toBe(c.id);
    expect(lido?.equipe.nome).toBe("CS");
    for (const n of ["abc", "1; DROP", "-1", "1".repeat(10), ""]) expect(await obterChamadoParaAgente(n1, n)).toBeNull();
  });

  it("agente só com chamados.ver_todos lê, mas não altera nada", async () => {
    const c = await abrir();
    await registrarNotaInterna(n1, c.id, "Nota do N1"); // atribui o ticket Novo ao N1
    const { versao } = await ler(c.id);
    const nota = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, tipo: "NOTA_INTERNA" } });
    const leitor = { ...n1, permissoes: new Set(["chamados.ver_todos"]) } as PessoaLogada;
    expect((await obterChamadoParaAgente(leitor, String(c.numero)))?.id).toBe(c.id);
    const tentativas = [
      () => responder(leitor, c.id, "x"),
      () => registrarNotaInterna(leitor, c.id, "x"),
      () => editarNotaInterna(leitor, nota.id, "x"),
      () => assumir(leitor, c.id),
      () => encaminhar(leitor, c.id, { equipeId: filaTeste }),
      () => alterarStatus(leitor, c.id, "RESOLVIDO"),
      () => alterarDados(leitor, c.id, { urgencia: "URGENTE" }),
    ];
    for (const t of tentativas) await expect(t()).rejects.toThrow(ErroPermissao);
    expect((await ler(c.id)).versao).toBe(versao);
  });

  it("cliente (sessão carregada do banco) não tem nenhuma permissão de ticket", async () => {
    const c = await abrir();
    const sessaoCliente = (await carregarPessoaLogada(clienteId))!;
    expect(sessaoCliente.permissoes.size).toBe(0);
    await expect(obterChamadoParaAgente(sessaoCliente, String(c.numero))).rejects.toThrow(ErroPermissao);
    await expect(abrirChamado(sessaoCliente, { solicitanteId: clienteId, servicoId: s1, assunto: "Assunto válido de teste", descricao: "x" })).rejects.toThrow(
      ErroPermissao,
    );
    await expect(responder(sessaoCliente, c.id, "x")).rejects.toThrow(ErroPermissao);
    await expect(registrarNotaInterna(sessaoCliente, c.id, "x")).rejects.toThrow(ErroPermissao);
    await expect(assumir(sessaoCliente, c.id)).rejects.toThrow(ErroPermissao);
  });

  it("agente bloqueado perde as permissões", async () => {
    const p = await banco.pessoa.create({
      data: {
        nome: "Agente bloqueado",
        email: `bl-${randomUUID()}@conciliadorcontabil.com.br`,
        tipo: "AGENTE",
        perfilAcessoId: perfis.get("Administradores")!,
        situacaoAcesso: "BLOQUEADA",
      },
    });
    const sessao = (await carregarPessoaLogada(p.id))!;
    expect(sessao.permissoes.size).toBe(0);
    const c = await abrir();
    await expect(responder(sessao, c.id, "x")).rejects.toThrow(ErroPermissao);
  });
});

describe("serviço volta para a definir (D-127)", () => {
  it("em atendimento: tira o serviço, registra o evento e apaga os campos adicionais dele", async () => {
    const c = await abrir({ campos: { [campoOpcional]: "abc" } });
    await assumir(agA, c.id);
    const r = await alterarDados(agA, c.id, { servicoId: null });
    expect("versao" in r).toBe(true);
    expect((await ler(c.id)).servicoId).toBeNull();
    expect(await banco.chamadoValorCampo.count({ where: { chamadoId: c.id } })).toBe(0);
    expect(await contar(c.id, { evento: "SERVICO_ALTERADO" })).toBe(1);
  });

  it("sem serviço, pedir null não muda nada nem registra evento", async () => {
    const c = await abrir({ servicoId: undefined });
    const r = await alterarDados(n1, c.id, { servicoId: null });
    expect("versao" in r).toBe(true);
    expect(await contar(c.id, { evento: "SERVICO_ALTERADO" })).toBe(0);
  });

  it("ticket resolvido não fica sem serviço", async () => {
    const c = await emStatus("RESOLVIDO");
    const r = await alterarDados(agA, c.id, { servicoId: null });
    expect(r).toEqual({ erros: { servicoId: "Ticket resolvido precisa de serviço." } });
    expect((await ler(c.id)).servicoId).toBe(s1);
  });
});
