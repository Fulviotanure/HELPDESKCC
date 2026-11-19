import "server-only";
import { banco } from "@/lib/banco";
import { montarArvore } from "@/modulos/chamados/arvore";
import type { OpcoesEditor } from "./EditorVisao";

/** Listas para o editor de filtros (só quem tem visoes.gerenciar chega aqui: a página confere antes). */
export async function carregarOpcoesEditor(): Promise<OpcoesEditor> {
  const [equipes, agentes, servicos, organizacoes, clientes] = await Promise.all([
    banco.equipe.findMany({ where: { ativa: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    banco.pessoa.findMany({ where: { tipo: "AGENTE", excluidoEm: null }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    banco.servico.findMany({ select: { id: true, nome: true, paiId: true, ordem: true, ativo: true } }),
    banco.organizacao.findMany({ where: { excluidoEm: null, tipo: "EMPRESA" }, orderBy: { nomeFantasia: "asc" }, take: 500, select: { id: true, nomeFantasia: true } }),
    banco.pessoa.findMany({ where: { tipo: "CLIENTE", excluidoEm: null }, orderBy: { nome: "asc" }, take: 500, select: { id: true, nome: true } }),
  ]);
  return {
    equipes: equipes.map((e) => ({ valor: e.id, rotulo: e.nome })),
    agentes: agentes.map((a) => ({ valor: a.id, rotulo: a.nome })),
    servicos: montarArvore(servicos).map((s) => ({ valor: s.id, rotulo: s.caminho })),
    organizacoes: organizacoes.map((o) => ({ valor: o.id, rotulo: o.nomeFantasia })),
    clientes: clientes.map((c) => ({ valor: c.id, rotulo: c.nome })),
  };
}
