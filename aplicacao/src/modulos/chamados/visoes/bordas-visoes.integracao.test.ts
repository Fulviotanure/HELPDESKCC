// Testador independente (Etapa 2): bordas do motor de visões (especificação 02, seções 3.4 e 5; critérios 8, 9, 10;
// D-037, D-038, D-039). Cada consulta é restrita aos chamados criados aqui, para não depender do resto do banco.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { criarEquipe } from "@/modulos/configuracoes/servico";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { escolherFila, TODAS_AS_FILAS } from "../filas";
import { abrirChamado, alterarDados, alterarStatus, assumir, encaminhar, registrarMensagemDoCliente, responder } from "../servico";
import { contarFiltro, contarVisoes, contextoDe, listarChamadosDaVisao, montarWhere } from "./consulta";
import { EU, FILA_ATUAL, MINHAS_EQUIPES, SEM_RESPONSAVEL, VISOES_DE_FABRICA } from "./definicoes";
import {
  alternarVisaoAtiva,
  atualizarVisao,
  criarVisao,
  excluirVisao,
  listarVisoesParaConfigurar,
  moverVisao,
  obterVisao,
  restaurarPadrao,
} from "./servico";
import { validarFiltro } from "./validacao";

const sufixo = () => randomUUID().slice(0, 6);
let adm: PessoaLogada;
let n1: PessoaLogada;
let agA: PessoaLogada; // perfil próprio (vê só a fila F); membro de F e G
let agB: PessoaLogada; // perfil próprio; membro de F
let semFila: PessoaLogada; // perfil sem filas visíveis
let filaF = "";
let filaG = "";
let o1 = "";
let o2 = "";
let cli1 = "";
let cli2 = "";
let sp = ""; // pai
let sf1 = ""; // filho folha
let sm = ""; // filho intermediário
let sg = ""; // neto folha
let sx = ""; // outro
const t: Record<string, { id: string; numero: number }> = {};
const visao = new Map<string, string>();
let todosMeus: string[] = [];

async function pessoaAgente(perfilId: string, equipes: string[]) {
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente visões ${sufixo()}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfilId,
      situacaoAcesso: "ATIVA",
      equipes: { create: equipes.map((equipeId) => ({ equipeId })) },
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

async function org() {
  return (
    await banco.organizacao.create({
      data: {
        tipo: "EMPRESA",
        nomeFantasia: `Org visões ${sufixo()}`,
        razaoSocial: "Org Visões Ltda",
        cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
      },
    })
  ).id;
}

async function cliente(organizacaoId: string, perfilClientes: string) {
  return (
    await banco.pessoa.create({
      data: {
        nome: `Cliente visões ${sufixo()}`,
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfilClientes,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId } },
      },
    })
  ).id;
}

async function abrir(extra: Partial<Parameters<typeof abrirChamado>[1]>) {
  const r = await abrirChamado(n1, {
    solicitanteId: cli1,
    servicoId: sx,
    assunto: "Chamado de visão do testador",
    descricao: "x",
    origem: "TELEFONE",
    ...extra,
  });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  const perfil = async (nome: string) => (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome } })).id;
  for (const v of await banco.visaoChamados.findMany({ where: { chaveFabrica: { not: null } } })) visao.set(v.chaveFabrica!, v.id);
  adm = await pessoaAgente(await perfil("Administradores"), []);
  n1 = await pessoaAgente(await perfil("Suporte – N1"), [(await banco.equipe.findUniqueOrThrow({ where: { nome: "Suporte – N1" } })).id]);
  filaF = await criarEquipe(adm, `Fila F ${sufixo()}`, "");
  filaG = await criarEquipe(adm, `Fila G ${sufixo()}`, "");
  const perfilF = await banco.perfilAcesso.create({
    data: {
      nome: `Perfil F ${sufixo()}`,
      tipo: "AGENTE",
      permissoes: { create: ["chamados.ver_todos", "chamados.editar"].map((chave) => ({ chave })) },
      filas: { create: { equipeId: filaF } },
    },
  });
  const perfilSemFila = await banco.perfilAcesso.create({
    data: { nome: `Perfil sem fila ${sufixo()}`, tipo: "AGENTE", permissoes: { create: [{ chave: "chamados.ver_todos" }] } },
  });
  agA = await pessoaAgente(perfilF.id, [filaF, filaG]);
  agB = await pessoaAgente(perfilF.id, [filaF]);
  semFila = await pessoaAgente(perfilSemFila.id, [filaF]);

  const clientes = await perfil("Clientes");
  o1 = await org();
  o2 = await org();
  cli1 = await cliente(o1, clientes);
  cli2 = await cliente(o2, clientes);

  const m = sufixo();
  sp = (await banco.servico.create({ data: { nome: `Pai ${m}` } })).id;
  sf1 = (await banco.servico.create({ data: { nome: `Filho ${m}`, paiId: sp } })).id;
  sm = (await banco.servico.create({ data: { nome: `Meio ${m}`, paiId: sp } })).id;
  sg = (await banco.servico.create({ data: { nome: `Neto ${m}`, paiId: sm } })).id;
  sx = (await banco.servico.create({ data: { nome: `Outro ${m}` } })).id;

  // t1: O1, filho, URGENTE, telefone, tag; F com agA (Novos + Aguardando agente de agA)
  t.t1 = await abrir({ servicoId: sf1, urgencia: "URGENTE", tags: [`Fechamento-${m}`] });
  await encaminhar(n1, t.t1.id, { equipeId: filaF, responsavelId: agA.id });
  // t2: O2, neto, URGENTE, WhatsApp; só a fila G
  t.t2 = await abrir({ solicitanteId: cli2, servicoId: sg, urgencia: "URGENTE", origem: "WHATSAPP" });
  await encaminhar(n1, t.t2.id, { equipeId: filaG });
  // t3: O1, interno, e-mail; F, já respondido pelo N1, que assumiu ao responder (D-079; sai de Novos)
  t.t3 = await abrir({ interno: true, origem: "EMAIL" });
  await encaminhar(n1, t.t3.id, { equipeId: filaF });
  await responder(n1, t.t3.id, "Resposta que tira dos Novos.");
  // t4: solicitante agente (interno), F com agB, agB respondeu
  t.t4 = await abrir({ solicitanteId: agB.id, interno: true, origem: "INTERNO", organizacaoId: o1 });
  await encaminhar(n1, t.t4.id, { equipeId: filaF, responsavelId: agB.id });
  await responder(agB, t.t4.id, "Comigo.");
  todosMeus = Object.values(t).map((c) => c.id);

  // Datas: t1 criado em 10/03/2026 02:30 UTC = 09/03/2026 23:30 em Brasília; t2 atualizado há 10 dias.
  await banco.$executeRaw`UPDATE chamado SET "criadoEm" = '2026-03-10T02:30:00Z' WHERE id = ${t.t1.id}::uuid`;
  await banco.$executeRaw`UPDATE chamado SET "atualizadoEm" = now() - interval '10 days', "criadoEm" = now() - interval '10 days' WHERE id = ${t.t2.id}::uuid`;
});
afterAll(() => banco.$disconnect());

/** Números dos MEUS chamados que o filtro traz para a pessoa. */
async function trazidos(pessoa: PessoaLogada, condicoes: unknown[]): Promise<string[]> {
  const f = validarFiltro({ condicoes });
  if ("erro" in f) throw new Error(f.erro);
  const where: Prisma.ChamadoWhereInput = { AND: [await montarWhere(f.ok, await contextoDe(pessoa)), { id: { in: todosMeus } }] };
  const ids = (await banco.chamado.findMany({ where, select: { id: true } })).map((c) => c.id);
  return Object.entries(t)
    .filter(([, c]) => ids.includes(c.id))
    .map(([k]) => k)
    .sort();
}

describe("filtros: cada campo (critério 9)", () => {
  it("serviço inclui filhos e netos", async () => {
    expect(await trazidos(agA, [{ campo: "servico", valores: [sp] }])).toEqual(["t1", "t2"]);
    expect(await trazidos(agA, [{ campo: "servico", valores: [sm] }])).toEqual(["t2"]);
    expect(await trazidos(agA, [{ campo: "servico", valores: [sf1, sx] }])).toEqual(["t1", "t3", "t4"]);
  });

  it("organização, solicitante, origem, urgência, interno", async () => {
    expect(await trazidos(agA, [{ campo: "organizacao", valores: [o1] }])).toEqual(["t1", "t3", "t4"]);
    expect(await trazidos(agA, [{ campo: "solicitante", valores: [cli2, agB.id] }])).toEqual(["t2", "t4"]);
    expect(await trazidos(agA, [{ campo: "origem", valores: ["WHATSAPP", "EMAIL"] }])).toEqual(["t2", "t3"]);
    expect(await trazidos(agA, [{ campo: "urgencia", valores: ["URGENTE"] }])).toEqual(["t1", "t2"]);
    expect(await trazidos(agA, [{ campo: "interno", valor: true }])).toEqual(["t3", "t4"]);
    expect(await trazidos(agA, [{ campo: "interno", valor: false }])).toEqual(["t1", "t2"]);
  });

  it("tags sem diferenciar maiúsculas", async () => {
    const tag = (await banco.chamadoTag.findFirstOrThrow({ where: { chamadoId: t.t1.id }, include: { tag: true } })).tag.nome;
    expect(await trazidos(agA, [{ campo: "tags", valores: [tag.toUpperCase()] }])).toEqual(["t1"]);
  });

  it("responsável: eu, sem responsável, id e combinação (OU)", async () => {
    expect(await trazidos(agA, [{ campo: "responsavel", valores: [EU] }])).toEqual(["t1"]);
    expect(await trazidos(agB, [{ campo: "responsavel", valores: [EU] }])).toEqual(["t4"]);
    expect(await trazidos(agA, [{ campo: "responsavel", valores: [SEM_RESPONSAVEL] }])).toEqual(["t2"]);
    expect(await trazidos(agA, [{ campo: "responsavel", valores: [EU, SEM_RESPONSAVEL] }])).toEqual(["t1", "t2"]);
    expect(await trazidos(adm, [{ campo: "responsavel", valores: [n1.id] }])).toEqual(["t3"]);
    expect(await trazidos(adm, [{ campo: "responsavel", valores: [agB.id] }])).toEqual(["t4"]);
  });

  // D-079: a fila vem das equipes da pessoa, não do perfil: "semFila" (perfil sem fila, membro de F) vê F.
  it("equipe: fila atual, minhas equipes, perfil sem fila mas membro, 'Todas as filas'", async () => {
    expect(await trazidos(agA, [{ campo: "equipe", valores: [FILA_ATUAL] }])).toEqual(["t1", "t3", "t4"]);
    expect(await trazidos(agA, [{ campo: "equipe", valores: [MINHAS_EQUIPES] }])).toEqual(["t1", "t2", "t3", "t4"]);
    expect(await trazidos(agB, [{ campo: "equipe", valores: [MINHAS_EQUIPES] }])).toEqual(["t1", "t3", "t4"]);
    expect(await trazidos(semFila, [{ campo: "equipe", valores: [FILA_ATUAL] }])).toEqual(["t1", "t3", "t4"]);
    expect(await trazidos(semFila, [{ campo: "equipe", valores: [FILA_ATUAL, filaG] }])).toEqual(["t1", "t2", "t3", "t4"]);
    await escolherFila(adm, filaG);
    expect(await trazidos(adm, [{ campo: "equipe", valores: [FILA_ATUAL] }])).toEqual(["t2"]);
    await escolherFila(adm, TODAS_AS_FILAS);
    expect(await trazidos(adm, [{ campo: "equipe", valores: [FILA_ATUAL] }])).toEqual(["t1", "t2", "t3", "t4"]);
  });

  it("novo na fila e aguardando agente", async () => {
    expect(await trazidos(agA, [{ campo: "novoNaFila", valor: true }])).toEqual(["t1", "t2"]);
    expect(await trazidos(agA, [{ campo: "novoNaFila", valor: false }])).toEqual(["t3", "t4"]);
    expect(await trazidos(agA, [{ campo: "aguardandoAgente", valor: true }])).toEqual(["t1"]);
  });

  it("condições ligadas por E", async () => {
    expect(await trazidos(agA, [{ campo: "organizacao", valores: [o1] }, { campo: "interno", valor: false }])).toEqual(["t1"]);
    expect(await trazidos(agA, [{ campo: "organizacao", valores: [o2] }, { campo: "interno", valor: true }])).toEqual([]);
  });

  it("filtro vazio traz tudo", async () => {
    expect(await trazidos(agA, [])).toEqual(["t1", "t2", "t3", "t4"]);
  });
});

// Urgentes e Não assumidos ficaram desativadas pela D-079, mas a definição continua (o administrador pode reativar).
describe("visões de fábrica Urgentes e Não assumidos (D-050, D-051; testador)", () => {
  const condicoesDe = (chave: string) => VISOES_DE_FABRICA.find((v) => v.chave === chave)!.filtros.condicoes;

  it("Urgentes: só os urgentes abertos da fila atual (t2 é urgente, mas de outra fila)", async () => {
    expect(await trazidos(agA, condicoesDe("urgentes"))).toEqual(["t1"]);
    expect(await trazidos(semFila, condicoesDe("urgentes"))).toEqual(["t1"]); // membro de F (D-079)
  });

  it("Não assumidos: abertos da fila atual sem agente (t1, t3 e t4 têm agente; t2 é de outra fila)", async () => {
    expect(await trazidos(agA, condicoesDe("nao-assumidos"))).toEqual([]);
    const solto = await abrir({});
    await encaminhar(n1, solto.id, { equipeId: filaF });
    const f = validarFiltro({ condicoes: condicoesDe("nao-assumidos") });
    if ("erro" in f) throw new Error(f.erro);
    expect(await banco.chamado.count({ where: { AND: [await montarWhere(f.ok, await contextoDe(agA)), { id: solto.id }] } })).toBe(1);
  });

  it("chamado urgente encerrado sai de Urgentes; desmarcar urgente também tira", async () => {
    const c = await abrir({ urgencia: "URGENTE" });
    await encaminhar(n1, c.id, { equipeId: filaF });
    const urgentes = async () => {
      const f = validarFiltro({ condicoes: condicoesDe("urgentes") });
      if ("erro" in f) throw new Error(f.erro);
      return (await banco.chamado.findMany({ where: { AND: [await montarWhere(f.ok, await contextoDe(agA)), { id: c.id }] }, select: { id: true } })).length;
    };
    expect(await urgentes()).toBe(1);
    await alterarDados(n1, c.id, { urgencia: "NORMAL" });
    expect(await urgentes()).toBe(0);
    await alterarDados(n1, c.id, { urgencia: "URGENTE" });
    expect(await urgentes()).toBe(1);
    await assumir(n1, c.id); // D-079: o status só muda com agente
    await alterarStatus(n1, c.id, "CANCELADO", { motivo: "Encerrado no teste." });
    expect(await urgentes()).toBe(0);
  });
});

describe("filtros de período (fuso de Brasília)", () => {
  it("criado em: intervalo usa o dia de Brasília (23:30 de 09/03 é dia 09)", async () => {
    expect(await trazidos(agA, [{ campo: "criadoEm", de: "2026-03-09", ate: "2026-03-09" }])).toEqual(["t1"]);
    expect(await trazidos(agA, [{ campo: "criadoEm", de: "2026-03-10", ate: "2026-03-10" }])).toEqual([]);
    expect(await trazidos(agA, [{ campo: "criadoEm", ate: "2026-03-09" }])).toEqual(["t1"]);
    expect((await trazidos(agA, [{ campo: "criadoEm", de: "2026-03-10" }])).includes("t1")).toBe(false);
  });

  it("últimos N dias", async () => {
    expect((await trazidos(agA, [{ campo: "atualizadoEm", ultimosDias: 7 }])).includes("t2")).toBe(false);
    expect((await trazidos(agA, [{ campo: "atualizadoEm", ultimosDias: 11 }])).includes("t2")).toBe(true);
    expect((await trazidos(agA, [{ campo: "criadoEm", ultimosDias: 30 }])).includes("t1")).toBe(false);
    expect((await trazidos(agA, [{ campo: "criadoEm", ultimosDias: 3650 }])).includes("t1")).toBe(true);
  });
});

describe("visões de fábrica e contadores (critério 9)", () => {
  it("contadores do menu batem com o total de cada visão para quem vê", async () => {
    for (const pessoa of [agA, agB]) {
      const contagens = await contarVisoes(pessoa);
      for (const v of VISOES_DE_FABRICA) {
        const lista = await listarChamadosDaVisao(pessoa, visao.get(v.chave)!);
        if (!lista) continue; // visão de fábrica desativada no banco de teste
        expect(contagens.get(visao.get(v.chave)!)).toBe(lista.total);
      }
    }
  });

  it("urgentes vêm primeiro, qualquer que seja a ordenação escolhida (D-050)", async () => {
    const normal = await abrir({}); // Todos traz só os do agente (D-079): um normal de agA ao lado do t1 urgente
    await encaminhar(n1, normal.id, { equipeId: filaF, responsavelId: agA.id });
    for (const [ordenarPor, desc] of [["numero", false], ["numero", true], ["atualizadoEm", true]] as const) {
      const lista = await listarChamadosDaVisao(agA, visao.get("todos")!, { ordenarPor, desc });
      const niveis = lista!.itens.map((c) => c.urgencia);
      expect(niveis).toContain("URGENTE");
      expect(niveis).toContain("NORMAL");
      expect(niveis.indexOf("NORMAL")).toBeGreaterThan(niveis.lastIndexOf("URGENTE"));
    }
  });

  it("Novos de F (D-079): só os sem agente da fila atual; t1, t3 e t4 têm agente", async () => {
    const solto = await abrir({});
    await encaminhar(n1, solto.id, { equipeId: filaF });
    const novos = await listarChamadosDaVisao(agB, visao.get("novos")!);
    const nums = novos!.itens.map((c) => c.numero);
    expect(nums).toContain(solto.numero);
    for (const c of [t.t1, t.t3, t.t4]) expect(nums).not.toContain(c.numero);
    expect(nums).not.toContain(t.t2.numero); // fila G não é visível ao perfil F
  });

  it("mensagem do cliente põe o ticket de volta em 'Aguardando agente' do responsável", async () => {
    // agB respondeu t4 (sai de Aguardando); o solicitante de t4 é agente, então usa outro ticket
    const c = await abrir({});
    await encaminhar(n1, c.id, { equipeId: filaF, responsavelId: agB.id });
    await responder(agB, c.id, "Respondido.");
    const aguardando = async () => (await listarChamadosDaVisao(agB, visao.get("aguardando-agente")!))!.itens.map((x) => x.numero);
    expect(await aguardando()).not.toContain(c.numero);
    await registrarMensagemDoCliente(cli1, c.id, "Retorno do cliente.");
    expect(await aguardando()).toContain(c.numero);
  });

  it("sem chamados.ver_todos: lista recusada e contadores vazios", async () => {
    const semVer = { ...agA, permissoes: new Set<string>() } as PessoaLogada;
    await expect(listarChamadosDaVisao(semVer, visao.get("todos")!)).rejects.toThrow(ErroPermissao);
    expect((await contarVisoes(semVer)).size).toBe(0);
  });

  it("página além do fim: sem itens, total mantido; id de visão inválido ou inexistente: null", async () => {
    const p1 = await listarChamadosDaVisao(agA, visao.get("todos")!);
    const longe = await listarChamadosDaVisao(agA, visao.get("todos")!, { pagina: 99_999 });
    expect(longe!.itens).toEqual([]);
    expect(longe!.total).toBe(p1!.total);
    expect(await listarChamadosDaVisao(agA, "lixo")).toBeNull();
    expect(await listarChamadosDaVisao(agA, randomUUID())).toBeNull();
  });

  it("busca com % e _ é literal (não vira curinga)", async () => {
    const c = await abrir({ assunto: `Desconto de 100% no plano ${sufixo()}` });
    await encaminhar(n1, c.id, { equipeId: filaF });
    // Sem agente, o ticket está em Novos da fila F (D-079).
    const r = await listarChamadosDaVisao(agA, visao.get("novos")!, { busca: "100%" });
    expect(r!.itens.map((x) => x.numero)).toEqual([c.numero]);
    const sublinhado = await listarChamadosDaVisao(agA, visao.get("novos")!, { busca: "_" });
    expect(sublinhado!.itens.map((x) => x.numero)).not.toContain(c.numero);
  });
});

describe("configuração: colunas na ordem salva e permissões (critérios 8 e 10)", () => {
  it("a lista devolve as colunas na ordem salva; reordenar persiste; visão desativada some da lista e do menu", async () => {
    const nome = `Ordem ${sufixo()}`;
    const id = await criarVisao(adm, {
      nome,
      filtros: { condicoes: [{ campo: "equipe", valores: [filaF] }] },
      colunas: ["status", "assunto", "numero"],
      ordenarPor: "numero",
      ordemDescendente: true,
    });
    try {
      expect((await listarChamadosDaVisao(agA, id))!.visao.colunas).toEqual(["status", "assunto", "numero"]);
      await atualizarVisao(adm, id, {
        nome,
        filtros: { condicoes: [{ campo: "equipe", valores: [filaF] }] },
        colunas: ["numero", "tags", "status"],
        ordenarPor: "numero",
        ordemDescendente: false,
      });
      const lista = await listarChamadosDaVisao(agA, id);
      expect(lista!.visao.colunas).toEqual(["numero", "tags", "status"]);
      // Ordenação padrão da visão, crescente, dentro de cada grupo: urgentes sempre primeiro (D-050). Ajuste do testador
      // em 24/11/2026: a versão anterior exigia ordem numérica pura e só passava porque o único urgente da fila F
      // tinha o menor número.
      const nums = lista!.itens.map((c) => c.numero);
      const esperado = [...lista!.itens]
        .sort((a, b) => Number(b.urgencia === "URGENTE") - Number(a.urgencia === "URGENTE") || a.numero - b.numero)
        .map((c) => c.numero);
      expect(nums).toEqual(esperado);
      expect((await contarVisoes(agA)).has(id)).toBe(true);
      await alternarVisaoAtiva(adm, id);
      expect(await listarChamadosDaVisao(agA, id)).toBeNull();
      expect((await contarVisoes(agA)).has(id)).toBe(false);
    } finally {
      await excluirVisao(adm, id);
    }
  });

  it("sem visoes.gerenciar nada da configuração passa", async () => {
    const id = visao.get("todos")!;
    const dados = { nome: "Qualquer", filtros: { condicoes: [] }, colunas: ["numero"], ordenarPor: "numero", ordemDescendente: false };
    const tentativas = [
      () => listarVisoesParaConfigurar(agA),
      () => obterVisao(agA, id),
      () => atualizarVisao(agA, id, dados),
      () => alternarVisaoAtiva(agA, id),
      () => moverVisao(agA, id, "abaixo"),
      () => restaurarPadrao(agA, id),
      () => excluirVisao(agA, id),
      () => contarFiltro(agA, { condicoes: [] }),
    ];
    for (const tentativa of tentativas) await expect(tentativa()).rejects.toThrow(ErroPermissao);
  });

  it("atualizar com filtro, coluna ou ordenação inválidos é recusado e nada muda", async () => {
    const id = visao.get("finalizados")!;
    const antes = await banco.visaoChamados.findUniqueOrThrow({ where: { id } });
    const base = { nome: antes.nome, filtros: antes.filtros, colunas: antes.colunas, ordenarPor: antes.ordenarPor, ordemDescendente: antes.ordemDescendente };
    await expect(atualizarVisao(adm, id, { ...base, filtros: { condicoes: [{ campo: "status", valores: ["NOVO"], extra: "x" }, { campo: "x" }] } })).rejects.toThrow(ErroValidacao);
    await expect(atualizarVisao(adm, id, { ...base, colunas: ["numero", "senha"] })).rejects.toThrow(ErroValidacao);
    await expect(atualizarVisao(adm, id, { ...base, ordenarPor: "tags" })).rejects.toThrow(ErroValidacao);
    await expect(atualizarVisao(adm, id, { ...base, nome: " " })).rejects.toThrow(ErroValidacao);
    const depois = await banco.visaoChamados.findUniqueOrThrow({ where: { id } });
    expect(depois.colunas).toEqual(antes.colunas);
    expect(depois.filtros).toEqual(antes.filtros);
  });

  it("restaurar padrão volta filtros, colunas e ordenação de fábrica", async () => {
    const id = visao.get("finalizados")!;
    const fabrica = VISOES_DE_FABRICA.find((v) => v.chave === "finalizados")!;
    const antes = await banco.visaoChamados.findUniqueOrThrow({ where: { id } });
    try {
      await atualizarVisao(adm, id, { nome: antes.nome, filtros: { condicoes: [] }, colunas: ["assunto"], ordenarPor: "assunto", ordemDescendente: false });
      await restaurarPadrao(adm, id);
      const v = await banco.visaoChamados.findUniqueOrThrow({ where: { id } });
      expect(v.colunas).toEqual(fabrica.colunas);
      expect(v.filtros).toEqual(fabrica.filtros);
      expect(v.ordenarPor).toBe(fabrica.ordenarPor);
      expect(v.ordemDescendente).toBe(fabrica.ordemDescendente);
    } finally {
      await banco.visaoChamados.update({
        where: { id },
        data: { nome: antes.nome, filtros: antes.filtros as Prisma.InputJsonValue, colunas: antes.colunas, ordenarPor: antes.ordenarPor, ordemDescendente: antes.ordemDescendente },
      });
    }
  });

  it("prévia do filtro: conta para quem configura; filtro inválido é recusado", async () => {
    await expect(contarFiltro(adm, { condicoes: [{ campo: "senha", valores: ["x"] }] })).rejects.toThrow(ErroValidacao);
    const n = await contarFiltro(adm, { condicoes: [{ campo: "solicitante", valores: [cli2] }] });
    expect(n).toBe(1);
  });
});

describe("dados alterados refletem na visão", () => {
  it("trocar a tag tira o ticket do filtro por tag", async () => {
    const c = await abrir({ tags: [`temporaria-${sufixo()}`] });
    todosMeus.push(c.id);
    t.t5 = c;
    const tag = (await banco.chamadoTag.findFirstOrThrow({ where: { chamadoId: c.id }, include: { tag: true } })).tag.nome;
    expect(await trazidos(agA, [{ campo: "tags", valores: [tag] }])).toEqual(["t5"]);
    await alterarDados(n1, c.id, { tags: ["outra"] });
    expect(await trazidos(agA, [{ campo: "tags", valores: [tag] }])).toEqual([]);
    delete t.t5;
    todosMeus = todosMeus.filter((x) => x !== c.id);
  });
});
