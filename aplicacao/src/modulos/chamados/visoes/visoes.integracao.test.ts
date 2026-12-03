// Etapa 2, passo 5: configuração e consulta das visões (critérios 8, 9 e 10).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { criarEquipe } from "@/modulos/configuracoes/servico";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { abrirChamado, alterarStatus, assumir, encaminhar, responder } from "../servico";
import { contarVisaoDeFabrica, contarVisoes, listarChamadosDaVisao } from "./consulta";
import { criarVisao, excluirVisao, restaurarPadrao } from "./servico";

let adm: PessoaLogada;
let n1: PessoaLogada;
let agenteFila: PessoaLogada;
let colega: PessoaLogada;
let filaTeste = "";
let clienteId = "";
let servicoId = "";
const visao = new Map<string, string>();

async function pessoaAgente(perfilId: string, equipes: string[] = []) {
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente ${randomUUID().slice(0, 4)}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfilId,
      situacaoAcesso: "ATIVA",
      equipes: { create: equipes.map((equipeId) => ({ equipeId })) },
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  const perfil = async (nome: string) => (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome } })).id;
  for (const v of await banco.visaoChamados.findMany({ where: { chaveFabrica: { not: null } } })) visao.set(v.chaveFabrica!, v.id);
  adm = await pessoaAgente(await perfil("Administradores"));
  n1 = await pessoaAgente(await perfil("Suporte – N1"), [(await banco.equipe.findUniqueOrThrow({ where: { nome: "Suporte – N1" } })).id]);

  // Fila própria do teste, acompanhada só por um perfil próprio: os conjuntos esperados ficam isolados.
  // Pelo serviço: a fila nova entra nos perfis que acompanham todas (N2, Supervisor), como em produção.
  filaTeste = await criarEquipe(adm, `Fila teste ${randomUUID().slice(0, 6)}`, "");
  const perfilTeste = await banco.perfilAcesso.create({
    data: {
      nome: `Perfil visões ${randomUUID().slice(0, 6)}`,
      tipo: "AGENTE",
      permissoes: { create: ["chamados.ver_todos", "chamados.editar"].map((chave) => ({ chave })) },
      filas: { create: { equipeId: filaTeste } },
    },
  });
  agenteFila = await pessoaAgente(perfilTeste.id, [filaTeste]);
  colega = await pessoaAgente(perfilTeste.id, [filaTeste]);

  const org = await banco.organizacao.findFirstOrThrow({ where: { tipo: "EMPRESA", excluidoEm: null } });
  clienteId = (
    await banco.pessoa.create({
      data: {
        nome: "Cliente Visões",
        email: `cv-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: await perfil("Clientes"),
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: org.id } },
      },
    })
  ).id;
  servicoId = (await banco.servico.create({ data: { nome: `Serviço visões ${randomUUID().slice(0, 6)}` } })).id;
});
afterAll(() => banco.$disconnect());

async function abrir(assunto = "Chamado da fila de teste") {
  const r = await abrirChamado(n1, { solicitanteId: clienteId, servicoId, assunto, descricao: "x", origem: "TELEFONE" });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}

const numeros = async (pessoa: PessoaLogada, chave: string, busca?: string) =>
  ((await listarChamadosDaVisao(pessoa, visao.get(chave)!, { busca }))?.itens ?? []).map((c) => c.numero).sort((a, b) => a - b);

describe("configuração das visões (critério 8)", () => {
  it("só visoes.gerenciar cria; filtro inválido é recusado", async () => {
    const dados = { nome: `Minha ${randomUUID().slice(0, 6)}`, filtros: { condicoes: [] }, colunas: ["numero"], ordenarPor: "numero", ordemDescendente: false };
    await expect(criarVisao(n1, dados)).rejects.toThrow(ErroPermissao);
    await expect(criarVisao(adm, { ...dados, filtros: { condicoes: [{ campo: "senha", valores: ["x"] }] } })).rejects.toThrow(ErroValidacao);
    await expect(criarVisao(adm, { ...dados, colunas: ["numero", "inexistente"] })).rejects.toThrow(ErroValidacao);
    const id = await criarVisao(adm, dados);
    await expect(restaurarPadrao(adm, id)).rejects.toThrow(/de fábrica/);
    await excluirVisao(adm, id);
    await expect(excluirVisao(adm, visao.get("novos")!)).rejects.toThrow(/não é excluída/);
  });
});

describe("visões de fábrica trazem exatamente o esperado (critério 9)", () => {
  // D-079: Novos = sem agente na fila atual; as demais (Cliente aguardando resposta, Concluídos, Todos) só com os do agente.
  it("Novos por fila; Cliente aguardando resposta, Concluídos e Todos só do agente", async () => {
    const soFila = await abrir(); // → fila de teste, sem responsável
    await encaminhar(n1, soFila.id, { equipeId: filaTeste });
    const paraAgente = await abrir(); // → agente da fila: cliente aguardando resposta
    await responder(n1, paraAgente.id, "Encaminhando.");
    await encaminhar(n1, paraAgente.id, { equipeId: filaTeste, responsavelId: agenteFila.id });
    const respondido = await abrir(); // agente já respondeu: sai de Novos e de Aguardando
    await encaminhar(n1, respondido.id, { equipeId: filaTeste, responsavelId: agenteFila.id });
    await responder(agenteFila, respondido.id, "Já vejo.");
    const resolvido = await abrir();
    await encaminhar(n1, resolvido.id, { equipeId: filaTeste, responsavelId: agenteFila.id });
    await responder(agenteFila, resolvido.id, "Resolvido.", "RESOLVER");
    const doColega = await abrir();
    await encaminhar(n1, doColega.id, { equipeId: filaTeste, responsavelId: colega.id });
    await responder(colega, doColega.id, "Comigo.");

    expect(await numeros(agenteFila, "novos")).toEqual([soFila.numero]);
    expect(await numeros(colega, "novos")).toEqual(await numeros(agenteFila, "novos")); // a fila vê os mesmos novos
    expect(await numeros(agenteFila, "aguardando-agente")).toEqual([paraAgente.numero]);
    expect(await numeros(agenteFila, "concluidos")).toEqual([resolvido.numero]);
    expect(await numeros(agenteFila, "todos")).toEqual([paraAgente.numero, respondido.numero, resolvido.numero]);
    expect(await numeros(colega, "todos")).toEqual([doColega.numero]); // não vê os do colega

    // O N1 não é da fila de teste: os Novos dela não aparecem para ele, e o Todos dele só tem os dele.
    expect(await numeros(n1, "novos")).not.toContain(soFila.numero);
    expect(await numeros(n1, "todos")).not.toContain(soFila.numero);

    // Contadores do menu batem com a lista.
    const contagens = await contarVisoes(agenteFila);
    expect(contagens.get(visao.get("novos")!)).toBe(1);
    expect(contagens.get(visao.get("todos")!)).toBe(3);
    // Menu lateral (D-079): Tickets mostra o total do Todos; visão desativada não conta.
    expect(await contarVisaoDeFabrica(agenteFila, "todos")).toEqual({ id: visao.get("todos"), total: 3 });
    expect(await contarVisaoDeFabrica(agenteFila, "atribuidos")).toBeNull();
  });

  it("cancelado sai de Novos; busca por número e sem acento; ordenação pedida vale só na consulta", async () => {
    const a = await abrir("Conciliação de saldo com ÁCENTO");
    await encaminhar(n1, a.id, { equipeId: filaTeste });
    await assumir(n1, a.id); // D-079: o status só muda com agente
    await alterarStatus(n1, a.id, "CANCELADO", { motivo: "Duplicado do outro." });
    expect(await numeros(agenteFila, "novos")).not.toContain(a.numero);
    // Quem assumiu (o N1) acha no Todos dele, pelo número e sem acento.
    expect(await numeros(n1, "todos", `#${a.numero}`)).toEqual([a.numero]);
    expect(await numeros(n1, "todos", "conciliacao de saldo com acento")).toEqual([a.numero]);
    expect(await numeros(agenteFila, "todos", `#${a.numero}`)).toEqual([]); // de outro agente: só abrindo pelo número

    const crescente = await listarChamadosDaVisao(agenteFila, visao.get("todos")!, { ordenarPor: "numero", desc: false });
    const lista = crescente!.itens.map((c) => c.numero);
    expect(lista).toEqual([...lista].sort((x, y) => x - y));
    const invalida = await listarChamadosDaVisao(agenteFila, visao.get("todos")!, { ordenarPor: "id; DROP TABLE chamado" });
    expect(invalida!.coluna).toBe("atualizadoEm"); // ignora a pedida e usa a da visão
  });
});
