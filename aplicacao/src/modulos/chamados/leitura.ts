import "server-only";
import type { TipoCampoAdicional } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { type AutorDaAcao, garantirPermissao } from "@/modulos/permissoes/regras";
import { folhasEscolhiveis, montarArvore } from "./arvore";

/**
 * Leitura do chamado para o agente (tela do ticket). Qualquer agente com chamados.ver_todos abre qualquer chamado,
 * de qualquer fila (D-038). O cliente nunca passa por aqui: a leitura dele é cliente.ts.
 */

/** O mínimo para a trilha empresa › pessoa › ticket (D-111), nas telas da empresa e das pessoas do ticket abertas de dentro dele. */
export async function obterTrilhaDoChamado(autor: AutorDaAcao, numeroBruto: string) {
  garantirPermissao(autor, "chamados.ver_todos");
  if (!/^\d{1,9}$/.test(numeroBruto)) return null;
  return banco.chamado.findUnique({
    where: { numero: Number(numeroBruto) },
    select: {
      numero: true,
      assunto: true,
      urgencia: true,
      organizacao: { select: { id: true, nomeFantasia: true } },
      solicitante: { select: { id: true, nome: true } },
      solicitantesAdicionais: { select: { pessoa: { select: { id: true, nome: true } } } },
    },
  });
}

export async function obterChamadoParaAgente(autor: AutorDaAcao, numeroBruto: string) {
  garantirPermissao(autor, "chamados.ver_todos");
  if (!/^\d{1,9}$/.test(numeroBruto)) return null;
  return banco.chamado.findUnique({
    where: { numero: Number(numeroBruto) },
    include: {
      solicitante: {
        select: { id: true, nome: true, email: true, tipo: true, telefones: { select: { numero: true, tipo: true } }, classificacao: { select: { nome: true } }, foto: { select: { atualizadaEm: true } } },
      },
      // bancoDados e bancoDados2 só saem aqui, na leitura do agente (D-055): o portal do cliente nunca os recebe.
      organizacao: { select: { id: true, nomeFantasia: true, bancoDados: true, bancoDados2: true, classificacao: { select: { nome: true } } } },
      equipe: { select: { id: true, nome: true } },
      responsavel: { select: { id: true, nome: true } },
      servico: { select: { id: true, nome: true, orientacao: true } },
      criadoPor: { select: { nome: true } },
      // Solicitantes além do principal (D-058). Tags e observadores não saem para a tela do ticket (D-059/D-060).
      solicitantesAdicionais: {
        orderBy: { criadoEm: "asc" },
        select: { pessoa: { select: { id: true, nome: true, email: true } } },
      },
      valores: { select: { campoId: true, valor: true, campo: { select: { nome: true, visivelCliente: true } } } },
      // Ticket pai e filhos (D-112).
      pai: { select: { id: true, numero: true, assunto: true, status: true } },
      filhos: { orderBy: { numero: "asc" }, select: { id: true, numero: true, assunto: true, status: true } },
      interacoes: {
        orderBy: { criadoEm: "asc" },
        select: {
          id: true,
          tipo: true,
          texto: true,
          html: true,
          evento: true,
          antes: true,
          depois: true,
          criadoEm: true,
          editadoEm: true,
          origem: true,
          autorId: true,
          autor: { select: { id: true, nome: true, tipo: true, foto: { select: { atualizadaEm: true } } } },
          copiadaDe: { select: { numero: true } },
          _count: { select: { versoes: true } },
        },
      },
    },
  });
}

export type ChamadoDoAgente = NonNullable<Awaited<ReturnType<typeof obterChamadoParaAgente>>>;

export interface CampoDoServico {
  id: string;
  nome: string;
  tipo: TipoCampoAdicional;
  opcoes: string[];
  obrigatorio: boolean;
  visivelCliente: boolean;
}

/**
 * Catálogo para os formulários: serviços escolhíveis (folhas ativas, com o caminho e a orientação) e, para cada um,
 * os campos adicionais (dele e dos ancestrais).
 */
export async function catalogoParaFormulario() {
  const [servicos, ligacoes] = await Promise.all([
    banco.servico.findMany({ select: { id: true, nome: true, paiId: true, ordem: true, ativo: true, orientacao: true } }),
    banco.servicoCampo.findMany({ where: { campo: { ativo: true } }, include: { campo: true }, orderBy: { ordem: "asc" } }),
  ]);
  const porId = new Map(servicos.map((s) => [s.id, s]));
  const camposPorServico: Record<string, CampoDoServico[]> = {};
  for (const folha of folhasEscolhiveis(servicos)) {
    const linhagem: string[] = [];
    for (let s = porId.get(folha.id); s; s = s.paiId ? porId.get(s.paiId) : undefined) linhagem.push(s.id);
    const mapa = new Map<string, CampoDoServico>();
    for (const l of ligacoes.filter((x) => linhagem.includes(x.servicoId))) {
      const atual = mapa.get(l.campoId);
      mapa.set(l.campoId, {
        id: l.campo.id,
        nome: l.campo.nome,
        tipo: l.campo.tipo,
        opcoes: l.campo.opcoes,
        visivelCliente: l.campo.visivelCliente,
        obrigatorio: Boolean(atual?.obrigatorio || l.obrigatorio),
      });
    }
    camposPorServico[folha.id] = [...mapa.values()];
  }
  return {
    servicos: folhasEscolhiveis(servicos).map((s) => ({ id: s.id, caminho: s.caminho, orientacao: s.orientacao })),
    todos: montarArvore(servicos).map((s) => ({ id: s.id, caminho: s.caminho })),
    // D-128: orientação de cada grupo (serviço com filhos), pelo caminho, para a janela de escolha do serviço.
    orientacaoDosGrupos: Object.fromEntries(montarArvore(servicos).filter((s) => s.temFilhos && s.ativo).map((s) => [s.caminho, s.orientacao])),
    camposPorServico,
  };
}

export type CatalogoFormulario = Awaited<ReturnType<typeof catalogoParaFormulario>>;
