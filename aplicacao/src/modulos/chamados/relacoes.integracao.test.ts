// Ticket pai e filho (D-112): árvore de vários níveis sem ciclo, um pai só, sem ligação de status, criar novo levando
// interações escolhidas e o que o portal mostra.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { chamadoParaCliente, linhaDoTempoDoCliente } from "./cliente";
import {
  abrirChamado,
  adicionarFilho,
  alterarStatus,
  assumir,
  criarRelacionado,
  type DadosAbertura,
  definirPai,
  desvincular,
  escolherCopias,
  MENSAGEM_VERSAO,
  registrarNotaInterna,
  responder,
} from "./servico";

const sufixo = () => randomUUID().slice(0, 6);

let n1: PessoaLogada;
let servicoId = "";
let orgA = "";
let orgB = "";
let clienteA = "";
let clienteB = "";

async function empresa(): Promise<string> {
  return (
    await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: `Empresa árvore ${sufixo()}`, razaoSocial: "Empresa Árvore Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
    })
  ).id;
}

async function cliente(organizacaoId: string): Promise<string> {
  return (
    await banco.pessoa.create({
      data: {
        nome: `Cliente árvore ${sufixo()}`,
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: (await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Clientes" } })).id,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId } },
      },
    })
  ).id;
}

async function ticket(extra: Partial<DadosAbertura> = {}) {
  const r = await abrirChamado(n1, {
    solicitanteId: clienteA,
    organizacaoId: orgA,
    servicoId,
    assunto: `Ticket da árvore ${sufixo()}`,
    descricao: "Descrição fictícia da árvore.",
    ...extra,
  });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}

const ler = (id: string) => banco.chamado.findUniqueOrThrow({ where: { id } });
const eventos = (id: string, evento: string) => banco.interacao.findMany({ where: { chamadoId: id, evento } });

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  const filaId = (await banco.equipe.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id;
  const perfil = await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } });
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente árvore ${sufixo()}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfil.id,
      situacaoAcesso: "ATIVA",
      equipes: { create: { equipeId: filaId } },
    },
  });
  n1 = (await carregarPessoaLogada(p.id))!;
  servicoId = (await banco.servico.create({ data: { nome: `Serviço árvore ${sufixo()}` } })).id;
  orgA = await empresa();
  orgB = await empresa();
  clienteA = await cliente(orgA);
  clienteB = await cliente(orgB);
});
afterAll(() => banco.$disconnect());

describe("relacionar a um já existente", () => {
  it("define o pai e adiciona filho, com evento nos dois tickets e versão nova", async () => {
    const pai = await ticket();
    const filho = await ticket();
    const neto = await ticket();
    const { versao } = await definirPai(n1, filho.id, `#${pai.numero}`, (await ler(filho.id)).versao);
    expect((await ler(filho.id)).paiId).toBe(pai.id);
    expect(versao).toBe((await ler(filho.id)).versao);
    expect((await eventos(filho.id, "PAI_DEFINIDO"))[0]).toMatchObject({ autorId: n1.id, depois: { numero: pai.numero } });
    expect((await eventos(pai.id, "FILHO_ADICIONADO"))[0]).toMatchObject({ depois: { numero: filho.numero } });

    // vários níveis: o filho ganha um filho
    await adicionarFilho(n1, filho.id, String(neto.numero));
    expect((await ler(neto.id)).paiId).toBe(filho.id);
  });

  it("recusa ciclo (direto e em vários níveis), o próprio ticket e um segundo pai", async () => {
    const a = await ticket();
    const b = await ticket();
    const c = await ticket();
    await definirPai(n1, b.id, a.numero); // a > b
    await definirPai(n1, c.id, b.numero); // a > b > c
    await expect(definirPai(n1, a.id, c.numero)).rejects.toThrow(/ciclo/);
    await expect(adicionarFilho(n1, c.id, a.numero)).rejects.toThrow(/ciclo/);
    await expect(definirPai(n1, a.id, a.numero)).rejects.toThrow(/dele mesmo/);
    const outro = await ticket();
    await expect(definirPai(n1, c.id, outro.numero)).rejects.toThrow(/já tem ticket pai/);
    await expect(adicionarFilho(n1, a.id, b.numero)).rejects.toThrow(/já é filho/);
    await expect(definirPai(n1, outro.id, "999999999")).rejects.toThrow(/não existe/);
    await expect(definirPai(n1, outro.id, "abc")).rejects.toThrow(/número do ticket/);
  });

  it("ligações ao mesmo tempo não formam ciclo", async () => {
    const x = await ticket();
    const y = await ticket();
    const r = await Promise.allSettled([definirPai(n1, x.id, y.numero), definirPai(n1, y.id, x.numero)]);
    expect(r.filter((s) => s.status === "fulfilled")).toHaveLength(1);
    const [lx, ly] = [await ler(x.id), await ler(y.id)];
    expect(lx.paiId === y.id && ly.paiId === y.id).toBe(false);
    expect(Boolean(lx.paiId) !== Boolean(ly.paiId)).toBe(true);
  });

  it("confere a versão do ticket da tela e exige chamados.editar e chamados.ver_todos", async () => {
    const pai = await ticket();
    const filho = await ticket();
    await expect(definirPai(n1, filho.id, pai.numero, 1_000)).rejects.toThrow(MENSAGEM_VERSAO);
    const semVerTodos = { ...n1, permissoes: new Set(["chamados.editar"]) } as PessoaLogada;
    await expect(definirPai(semVerTodos, filho.id, pai.numero)).rejects.toThrow(ErroPermissao);
    const semEditar = { ...n1, permissoes: new Set(["chamados.ver_todos"]) } as PessoaLogada;
    await expect(adicionarFilho(semEditar, pai.id, filho.numero)).rejects.toThrow(ErroPermissao);
  });

  it("desvincula vendo de qualquer um dos dois lados", async () => {
    const pai = await ticket();
    const f1 = await ticket();
    const f2 = await ticket();
    await adicionarFilho(n1, pai.id, f1.numero);
    await adicionarFilho(n1, pai.id, f2.numero);
    await desvincular(n1, f1.id, pai.id); // da tela do filho
    await desvincular(n1, pai.id, f2.id); // da tela do pai
    expect((await ler(f1.id)).paiId).toBeNull();
    expect((await ler(f2.id)).paiId).toBeNull();
    expect(await eventos(pai.id, "FILHO_REMOVIDO")).toHaveLength(2);
    expect(await eventos(f1.id, "PAI_REMOVIDO")).toHaveLength(1);
    await expect(desvincular(n1, f1.id, pai.id)).rejects.toThrow(/não estão ligados/);
  });

  it("sem ligação de status: encerrar o pai não mexe no filho", async () => {
    const pai = await ticket();
    const filho = await ticket();
    await adicionarFilho(n1, pai.id, filho.numero);
    await assumir(n1, pai.id);
    await alterarStatus(n1, pai.id, "AGUARDANDO_CLIENTE");
    expect((await ler(filho.id)).status).toBe("NOVO");
  });
});

describe("criar novo levando interações", () => {
  async function origemComConversa() {
    const o = await ticket();
    await assumir(n1, o.id);
    await responder(n1, o.id, "Primeira resposta pública da árvore.");
    await registrarNotaInterna(n1, o.id, "Nota interna da árvore.");
    await responder(n1, o.id, "Última resposta pública da árvore.");
    return o;
  }
  const copias = (id: string) => banco.interacao.findMany({ where: { chamadoId: id, copiadaDeChamadoId: { not: null } }, orderBy: { criadoEm: "asc" } });

  it("escolherCopias: todas, primeira, última, nenhuma e seleção só do que existe", () => {
    const itens = [{ id: "descricao" }, { id: "a" }, { id: "b" }];
    expect(escolherCopias(itens, "todas")).toEqual(itens);
    expect(escolherCopias(itens, "primeira")).toEqual([{ id: "descricao" }]);
    expect(escolherCopias(itens, "ultima")).toEqual([{ id: "b" }]);
    expect(escolherCopias(itens, "nenhuma")).toEqual([]);
    expect(escolherCopias(itens, { ids: ["b", "descricao"] })).toEqual([{ id: "descricao" }, { id: "b" }]);
    expect(escolherCopias(itens, { ids: ["x"] })).toBeNull();
  });

  it("criarRelacionado (D-115): abre na hora com os dados do de origem, liga e copia mensagens e nota com autor, texto e data", async () => {
    const o = await origemComConversa();
    const r = await criarRelacionado(n1, o.id, "filho", "todas", "Assunto do filho da árvore");
    if (!("numero" in r)) throw new Error(r.erro);
    const f = await banco.chamado.findUniqueOrThrow({ where: { numero: r.numero } });
    const origem = await ler(o.id);
    expect(f).toMatchObject({ paiId: o.id, assunto: "Assunto do filho da árvore", solicitanteId: clienteA, organizacaoId: orgA, servicoId, descricao: origem.descricao, equipeId: origem.equipeId, responsavelId: n1.id, status: "EM_ATENDIMENTO" });
    const lidas = await copias(f.id);
    expect(lidas.map((i) => i.texto)).toEqual(["Primeira resposta pública da árvore.", "Nota interna da árvore.", "Última resposta pública da árvore."]);
    expect(lidas.map((i) => i.tipo)).toEqual(["MENSAGEM_PUBLICA", "NOTA_INTERNA", "MENSAGEM_PUBLICA"]);
    expect(lidas[0].autorId).toBe(n1.id);
    expect(lidas.every((i) => i.copiadaDeChamadoId === o.id)).toBe(true);
    const original = await banco.interacao.findFirstOrThrow({ where: { chamadoId: o.id, texto: "Nota interna da árvore." } });
    expect(lidas[1].criadoEm.getTime()).toBe(original.criadoEm.getTime());
    // assunto vazio: fica o do ticket de origem
    const r2 = await criarRelacionado(n1, o.id, "filho", "nenhuma", "  ");
    if (!("numero" in r2)) throw new Error(r2.erro);
    expect((await banco.chamado.findUniqueOrThrow({ where: { numero: r2.numero } })).assunto).toBe(origem.assunto);
    expect(await eventos(o.id, "FILHO_ADICIONADO")).toHaveLength(2);
  });

  it("regressão: valor de campo de um serviço anterior não impede criar o relacionado (só vão os campos do serviço atual)", async () => {
    const o = await ticket();
    const antigo = await banco.campoAdicional.create({ data: { nome: `Campo antigo ${sufixo()}`, tipo: "TEXTO" } });
    const atual = await banco.campoAdicional.create({ data: { nome: `Campo atual ${sufixo()}`, tipo: "TEXTO" } });
    await banco.servicoCampo.create({ data: { servicoId, campoId: atual.id } });
    await banco.chamadoValorCampo.createMany({
      data: [
        { chamadoId: o.id, campoId: antigo.id, valor: "Valor de serviço anterior" },
        { chamadoId: o.id, campoId: atual.id, valor: "Valor do serviço atual" },
      ],
    });
    const r = await criarRelacionado(n1, o.id, "filho", "nenhuma");
    if (!("numero" in r)) throw new Error(r.erro);
    const novo = await banco.chamado.findUniqueOrThrow({ where: { numero: r.numero }, select: { valores: { select: { campoId: true, valor: true } } } });
    expect(novo.valores).toEqual([{ campoId: atual.id, valor: "Valor do serviço atual" }]);
    await banco.servicoCampo.deleteMany({ where: { campoId: atual.id } });
  });

  it("D-118: o relacionado fica na fila e com o agente do de origem; a janela pode trocar (só a fila = sem agente)", async () => {
    const o = await ticket();
    await assumir(n1, o.id);
    const origem = await ler(o.id);
    const r = await criarRelacionado(n1, o.id, "filho", "nenhuma");
    if (!("numero" in r)) throw new Error(r.erro);
    const mantido = await banco.chamado.findUniqueOrThrow({ where: { numero: r.numero } });
    expect(mantido).toMatchObject({ equipeId: origem.equipeId, responsavelId: n1.id, status: "EM_ATENDIMENTO" });
    expect(await eventos(mantido.id, "RESPONSAVEL_ALTERADO")).toHaveLength(1);

    // Fila existente da fábrica da qual o agente não é membro (criar equipe direto no banco desarruma os perfis que veem todas).
    const outraFila = await banco.equipe.findFirstOrThrow({ where: { nome: "Suporte – N2" } });
    const r2 = await criarRelacionado(n1, o.id, "filho", "nenhuma", undefined, { equipeId: outraFila.id, responsavelId: null });
    if (!("numero" in r2)) throw new Error(r2.erro);
    expect(await banco.chamado.findUniqueOrThrow({ where: { numero: r2.numero } })).toMatchObject({ equipeId: outraFila.id, responsavelId: null, status: "NOVO" });
    // agente que não é da fila escolhida é recusado
    expect(await criarRelacionado(n1, o.id, "filho", "nenhuma", undefined, { equipeId: outraFila.id, responsavelId: n1.id })).toMatchObject({ erro: expect.stringMatching(/agente ativo desta fila/) });
  });

  it("primeira, última e seleção", async () => {
    const o = await origemComConversa();
    const p1 = await ticket({ vinculo: { origemId: o.id, papel: "filho", interacoes: "primeira" } });
    expect((await copias(p1.id)).map((i) => i.texto)).toEqual(["Primeira resposta pública da árvore."]);
    const p2 = await ticket({ vinculo: { origemId: o.id, papel: "filho", interacoes: "ultima" } });
    expect((await copias(p2.id)).map((i) => i.texto)).toEqual(["Última resposta pública da árvore."]);
    const nota = await banco.interacao.findFirstOrThrow({ where: { chamadoId: o.id, tipo: "NOTA_INTERNA" } });
    const p3 = await ticket({ vinculo: { origemId: o.id, papel: "filho", interacoes: { ids: [nota.id] } } });
    expect((await copias(p3.id)).map((i) => i.texto)).toEqual(["Nota interna da árvore."]);
    // interação de outro ticket não entra
    const r = await abrirChamado(n1, {
      solicitanteId: clienteA,
      organizacaoId: orgA,
      servicoId,
      assunto: `Ticket da árvore ${sufixo()}`,
      descricao: "Descrição.",
      vinculo: { origemId: p1.id, papel: "filho", interacoes: { ids: [nota.id] } },
    });
    expect(r).toMatchObject({ erros: { vinculo: expect.stringMatching(/interações/) } });
  });

  it("pai novo: o de origem vira filho; origem que já tem pai é recusada", async () => {
    const o = await ticket();
    const rp = await criarRelacionado(n1, o.id, "pai", "nenhuma");
    if (!("numero" in rp)) throw new Error(rp.erro);
    const pai = await banco.chamado.findUniqueOrThrow({ where: { numero: rp.numero } });
    expect((await ler(o.id)).paiId).toBe(pai.id);
    expect(await copias(pai.id)).toHaveLength(0);
    expect(await criarRelacionado(n1, o.id, "pai", "todas")).toMatchObject({ erro: expect.stringMatching(/já tem pai/) });
    const r = await abrirChamado(n1, {
      solicitanteId: clienteA,
      organizacaoId: orgA,
      servicoId,
      assunto: `Ticket da árvore ${sufixo()}`,
      descricao: "Descrição.",
      vinculo: { origemId: o.id, papel: "pai", interacoes: "todas" },
    });
    expect(r).toMatchObject({ erros: { vinculo: expect.stringMatching(/já tem pai/) } });
  });

  it("mensagem pública levada para outra empresa entra como ação interna (o cliente de um não vê a conversa do outro)", async () => {
    const o = await origemComConversa();
    const f = await ticket({ solicitanteId: clienteB, organizacaoId: orgB, vinculo: { origemId: o.id, papel: "filho", interacoes: "todas" } });
    expect((await copias(f.id)).every((i) => i.tipo === "NOTA_INTERNA")).toBe(true);
    const linha = await linhaDoTempoDoCliente(clienteB, f.id);
    expect(linha?.some((i) => i.tipo === "mensagem" && i.copiada)).toBe(false);
  });

  it("ligar exige chamados.ver_todos também na abertura", async () => {
    const o = await ticket();
    const semVerTodos = { ...n1, permissoes: new Set(["chamados.editar"]) } as PessoaLogada;
    await expect(criarRelacionado(semVerTodos, o.id, "filho", "todas")).rejects.toThrow(ErroPermissao);
    await expect(
      abrirChamado(semVerTodos, { solicitanteId: clienteA, organizacaoId: orgA, servicoId, assunto: `Ticket da árvore ${sufixo()}`, descricao: "D.", vinculo: { origemId: o.id, papel: "filho", interacoes: "todas" } }),
    ).rejects.toThrow(ErroPermissao);
  });
});

describe("portal", () => {
  it("o cliente vê pai e filhos que também pode abrir; interno e de outra empresa não aparecem; cópia marcada sem número", async () => {
    const pai = await ticket();
    await assumir(n1, pai.id);
    await responder(n1, pai.id, "Resposta levada ao filho da árvore.");
    const filhoDoCliente = await ticket({ vinculo: { origemId: pai.id, papel: "filho", interacoes: "primeira" } });
    const deOutraEmpresa = await ticket({ solicitanteId: clienteB, organizacaoId: orgB });
    const interno = await ticket({ solicitanteId: n1.id, organizacaoId: null, interno: true });
    await adicionarFilho(n1, pai.id, deOutraEmpresa.numero);
    await adicionarFilho(n1, pai.id, interno.numero);

    const visto = await chamadoParaCliente(clienteA, pai.id);
    expect(visto?.relacionados).toEqual([expect.objectContaining({ numero: filhoDoCliente.numero, relacao: "filho" })]);
    const doFilho = await chamadoParaCliente(clienteA, filhoDoCliente.id);
    expect(doFilho?.relacionados).toEqual([expect.objectContaining({ numero: pai.numero, relacao: "pai" })]);
    // o cliente B vê o próprio ticket, mas não o pai, que é da empresa A
    expect((await chamadoParaCliente(clienteB, deOutraEmpresa.id))?.relacionados).toEqual([]);

    const linha = await linhaDoTempoDoCliente(clienteA, filhoDoCliente.id);
    expect(linha?.find((i) => i.tipo === "mensagem" && i.copiada)).toMatchObject({ texto: "Resposta levada ao filho da árvore." });
  });
});
