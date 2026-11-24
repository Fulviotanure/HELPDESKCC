import { ConteudoMensagem } from "@/componentes/chamados/ConteudoMensagem";
import { formatarDataHora } from "@/lib/datas";
import type { ChamadoDoAgente } from "@/modulos/chamados/leitura";
import { ROTULO_STATUS, ROTULO_URGENCIA_HISTORICO } from "@/modulos/chamados/regras";
import { acaoEditarNota } from "../acoes";
import { EditarNota } from "./EditarNota";

type Interacao = ChamadoDoAgente["interacoes"][number];
type Dados = Record<string, unknown> | null;

const rotulo = (mapa: Record<string, string>, v: unknown) => (typeof v === "string" ? (mapa[v] ?? v) : "—");
const nome = (v: unknown) => (typeof v === "string" && v ? v : null);

/** Texto do evento automático (imutável) na linha do tempo. */
export function descreverEvento(evento: string | null, antes: Dados, depois: Dados): string {
  switch (evento) {
    case "CHAMADO_ABERTO":
      return `abriu o ticket na fila ${nome(depois?.equipe) ?? "—"}`;
    case "STATUS_ALTERADO":
      return `mudou o status de "${rotulo(ROTULO_STATUS, antes?.status)}" para "${rotulo(ROTULO_STATUS, depois?.status)}"${nome(depois?.motivo) ? ` — motivo: ${depois?.motivo}` : ""}`;
    case "RESPONSAVEL_ALTERADO":
      return nome(depois?.responsavel)
        ? `atribuiu a ${depois?.responsavel}${nome(antes?.responsavel) ? ` (antes: ${antes?.responsavel})` : ""}`
        : `tirou o responsável${nome(antes?.responsavel) ? ` (${antes?.responsavel})` : ""}`;
    case "EQUIPE_ALTERADA":
      return `encaminhou da fila ${nome(antes?.equipe) ?? "—"} para ${nome(depois?.equipe) ?? "—"}`;
    case "SERVICO_ALTERADO":
      return `mudou o serviço de ${nome(antes?.servico) ?? "—"} para ${nome(depois?.servico) ?? "—"}`;
    case "URGENCIA_ALTERADA":
      return `mudou a urgência de ${rotulo(ROTULO_URGENCIA_HISTORICO, antes?.urgencia)} para ${rotulo(ROTULO_URGENCIA_HISTORICO, depois?.urgencia)}`;
    case "ASSUNTO_ALTERADO":
      return `mudou o assunto (antes: "${nome(antes?.assunto) ?? "—"}")`;
    default:
      return "registrou um evento";
  }
}

function Quando({ i }: { i: Interacao }) {
  return (
    <time dateTime={i.criadoEm.toISOString()} className="text-xs text-texto-secundario">
      {formatarDataHora(i.criadoEm)}
      {i.editadoEm && ` · editada em ${formatarDataHora(i.editadoEm)}`}
    </time>
  );
}

/**
 * Linha do tempo do agente, em ordem de chat (a mais recente embaixo, junto da caixa de resposta): mensagens
 * públicas, ações internas (amarelas, com cadeado) e eventos automáticos. Cada item tem data-tipo para o filtro
 * "Visualizar". Só aqui, na área de atendimento, a nota aparece; a leitura do cliente é outra (cliente.ts).
 */
export function LinhaDoTempo({
  chamado,
  pessoaId,
  podeEditarDeOutros,
  podeEditar,
}: {
  chamado: ChamadoDoAgente;
  pessoaId: string;
  podeEditarDeOutros: boolean;
  podeEditar: boolean;
}) {
  return (
    <ol className="space-y-3" aria-label="Linha do tempo">
      <li data-tipo="publica" className="rounded-cartao border border-borda bg-superficie p-4">
        <p className="mb-1 text-sm">
          <strong>{chamado.solicitante.nome}</strong> <span className="text-texto-secundario">— descrição do pedido</span>
        </p>
        <ConteudoMensagem texto={chamado.descricao} />
        <time dateTime={chamado.criadoEm.toISOString()} className="text-xs text-texto-secundario">
          {formatarDataHora(chamado.criadoEm)}
          {chamado.criadoPor && chamado.criadoPor.nome !== chamado.solicitante.nome && ` · registrado por ${chamado.criadoPor.nome}`}
        </time>
      </li>
      {chamado.interacoes.map((i) => {
        if (i.tipo === "EVENTO") {
          return (
            <li key={i.id} data-tipo="evento" className="flex flex-wrap items-baseline gap-x-2 px-2 text-xs text-texto-secundario">
              <span>
                <strong className="text-texto">{i.autor?.nome ?? "Sistema"}</strong> {descreverEvento(i.evento, i.antes as Dados, i.depois as Dados)}
              </span>
              <Quando i={i} />
            </li>
          );
        }
        if (i.tipo === "NOTA_INTERNA") {
          const podeMexer = podeEditar && (i.autorId === pessoaId || podeEditarDeOutros);
          return (
            <li key={i.id} data-tipo="interna" className="rounded-cartao border border-nota-borda bg-nota-fundo p-4">
              <p className="mb-1 text-sm">
                <span aria-hidden="true">🔒 </span>
                <strong>{i.autor?.nome}</strong> <span className="text-texto-secundario">— ação interna (o cliente não vê)</span>
                {i._count.versoes > 0 && <span className="ml-1 text-xs text-texto-secundario">({i._count.versoes} edição(ões) guardada(s))</span>}
              </p>
              <ConteudoMensagem texto={i.texto} html={i.html} />
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <Quando i={i} />
                {podeMexer && <EditarNota acao={acaoEditarNota.bind(null, i.id)} texto={i.texto ?? ""} />}
              </div>
            </li>
          );
        }
        const daEquipe = i.autor?.tipo === "AGENTE";
        return (
          <li key={i.id} data-tipo="publica" className={`rounded-cartao border p-4 ${daEquipe ? "border-borda bg-selecao/40 md:ml-8" : "border-borda bg-superficie md:mr-8"}`}>
            <p className="mb-1 text-sm">
              <strong>{i.autor?.nome}</strong> <span className="text-texto-secundario">{daEquipe ? "— resposta pública" : "— mensagem do cliente"}</span>
            </p>
            <ConteudoMensagem texto={i.texto} html={i.html} />
            <Quando i={i} />
          </li>
        );
      })}
    </ol>
  );
}
