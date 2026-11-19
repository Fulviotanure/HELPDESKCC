// Testador independente (Etapa 2, D-042): empresa dos agentes ao aprovar agente e no ticket interno; equipe
// reativada nos perfis que acompanham todas as filas (D-038). A marcação da empresa é restaurada no fim.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { aprovarAgente } from "@/modulos/acesso/aprovacoes";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { abrirChamado } from "@/modulos/chamados/servico";
import { alternarEquipeAtiva, criarEquipe } from "@/modulos/configuracoes/servico";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { definirEmpresaDosAgentes } from "./servico";

const perfis = new Map<string, string>();
let adm: PessoaLogada;
let marcadasAntes: string[] = [];
let servicoId = "";

const empresa = (nome = "Casa dos agentes") =>
  banco.organizacao.create({
    data: {
      tipo: "EMPRESA",
      nomeFantasia: `${nome} ${randomUUID().slice(0, 4)}`,
      razaoSocial: `${nome} Ltda`,
      cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
    },
  });

/** Agente que pediu acesso e aguarda aprovação (como sai do primeiro acesso). */
const agenteAguardando = () =>
  banco.pessoa.create({
    data: {
      nome: "Agente aguardando",
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      situacaoAcesso: "AGUARDANDO_APROVACAO",
      perfilSolicitadoId: perfis.get("Suporte – N1")!,
    },
  });

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  marcadasAntes = (await banco.organizacao.findMany({ where: { empresaDosAgentes: true }, select: { id: true } })).map((o) => o.id);
  const p = await banco.pessoa.create({
    data: { nome: "Adm", email: `adm-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfis.get("Administradores")!, situacaoAcesso: "ATIVA" },
  });
  adm = (await carregarPessoaLogada(p.id))!;
  servicoId = (await banco.servico.create({ data: { nome: `Serviço empresa agentes ${randomUUID().slice(0, 6)}` } })).id;
});
afterAll(async () => {
  await banco.organizacao.updateMany({ where: { empresaDosAgentes: true, id: { notIn: marcadasAntes } }, data: { empresaDosAgentes: false } });
  if (marcadasAntes.length) await banco.organizacao.updateMany({ where: { id: { in: marcadasAntes } }, data: { empresaDosAgentes: true } });
  await banco.$disconnect();
});

describe("empresa dos agentes ao aprovar agente (D-042)", () => {
  it("agente aprovado é vinculado à empresa marcada (sem ser gestor) e o ticket interno dele usa essa empresa", async () => {
    const casa = await empresa();
    await definirEmpresaDosAgentes(adm, casa.id);
    const pendente = await agenteAguardando();
    await aprovarAgente(adm, pendente.id, perfis.get("Suporte – N1")!);
    const vinculos = await banco.vinculoOrganizacao.findMany({ where: { pessoaId: pendente.id } });
    expect(vinculos.map((v) => ({ org: v.organizacaoId, gestor: v.gestor }))).toEqual([{ org: casa.id, gestor: false }]);

    const base = { solicitanteId: pendente.id, servicoId, assunto: "Pedido interno do agente", descricao: "x" };
    const interno = await abrirChamado(adm, { ...base, origem: "INTERNO" });
    if (!("id" in interno)) throw new Error(JSON.stringify(interno.erros));
    const c = await banco.chamado.findUniqueOrThrow({ where: { id: interno.id } });
    expect(c.organizacaoId).toBe(casa.id);
    expect(c.interno).toBe(true);

    const publico = await abrirChamado(adm, { ...base, origem: "TELEFONE" });
    expect("erros" in publico && publico.erros.solicitanteId).toMatch(/interno/);
  });

  it("agente com dois vínculos: ticket interno sem empresa escolhida fica sem empresa; escolhida, vale a escolha", async () => {
    const casa = await empresa();
    await definirEmpresaDosAgentes(adm, casa.id);
    const outra = await empresa("Outra");
    const pendente = await agenteAguardando();
    await aprovarAgente(adm, pendente.id, perfis.get("Suporte – N1")!);
    await banco.vinculoOrganizacao.create({ data: { pessoaId: pendente.id, organizacaoId: outra.id } });
    const base = { solicitanteId: pendente.id, servicoId, assunto: "Pedido interno do agente", descricao: "x", origem: "INTERNO" };
    const r = await abrirChamado(adm, base);
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: r.id } })).organizacaoId).toBeNull();
    const r2 = await abrirChamado(adm, { ...base, organizacaoId: outra.id });
    if (!("id" in r2)) throw new Error(JSON.stringify(r2.erros));
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: r2.id } })).organizacaoId).toBe(outra.id);
  });

  it("sem empresa marcada, a aprovação funciona e não cria vínculo", async () => {
    await banco.organizacao.updateMany({ where: { empresaDosAgentes: true }, data: { empresaDosAgentes: false } });
    const pendente = await agenteAguardando();
    await aprovarAgente(adm, pendente.id, perfis.get("Suporte – N1")!);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pendente.id } })).situacaoAcesso).toBe("ATIVA");
    expect(await banco.vinculoOrganizacao.count({ where: { pessoaId: pendente.id } })).toBe(0);
  });
});

describe("equipe reativada (D-038)", () => {
  it("volta aos perfis que acompanham todas as filas ativas; perfil parcial não ganha", async () => {
    const ativas = await banco.equipe.findMany({ where: { ativa: true }, select: { id: true } });
    const todas = await banco.perfilAcesso.create({
      data: { nome: `Vê todas ${randomUUID().slice(0, 6)}`, tipo: "AGENTE", filas: { create: ativas.map((e) => ({ equipeId: e.id })) } },
    });
    const parcial = await banco.perfilAcesso.create({
      data: { nome: `Vê uma ${randomUUID().slice(0, 6)}`, tipo: "AGENTE", filas: { create: [{ equipeId: ativas[0].id }] } },
    });
    const temFila = async (perfilId: string, equipeId: string) => (await banco.perfilFila.count({ where: { perfilAcessoId: perfilId, equipeId } })) === 1;

    const t = await criarEquipe(adm, `Reativada ${randomUUID().slice(0, 6)}`, "");
    expect(await temFila(todas.id, t)).toBe(true);
    expect(await temFila(parcial.id, t)).toBe(false);

    // Desativada, a fila sai do perfil (simula o administrador desmarcando); outra fila nova continua entrando.
    await alternarEquipeAtiva(adm, t);
    await banco.perfilFila.deleteMany({ where: { perfilAcessoId: todas.id, equipeId: t } });
    const u = await criarEquipe(adm, `Nova ${randomUUID().slice(0, 6)}`, "");
    expect(await temFila(todas.id, u)).toBe(true); // a inativa não conta para "vê todas"

    await alternarEquipeAtiva(adm, t);
    expect(await temFila(todas.id, t)).toBe(true);
    expect(await temFila(parcial.id, t)).toBe(false);
  });
});
