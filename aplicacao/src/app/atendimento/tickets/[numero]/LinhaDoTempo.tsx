import Link from "next/link";
import { ConteudoMensagem } from "@/componentes/chamados/ConteudoMensagem";
import { formatarDataHora } from "@/lib/datas";
import { iniciais } from "@/lib/iniciais";
import type { ChamadoDoAgente } from "@/modulos/chamados/leitura";
import { ROTULO_STATUS_HISTORICO, ROTULO_URGENCIA_HISTORICO, rotuloDoCanal } from "@/modulos/chamados/regras";
import { acaoEditarNota } from "../acoes";
import { EditarNota } from "./EditarNota";

type Interacao = ChamadoDoAgente["interacoes"][number];
type Dados = Record<string, unknown> | null;

const rotulo = (mapa: Record<string, string>, v: unknown) => (typeof v === "string" ? (mapa[v] ?? v) : "—");
const nome = (v: unknown) => (typeof v === "string" && v ? v : null);
const ticket = (v: Dados) => (typeof v?.numero === "number" ? `#${v.numero}${nome(v.assunto) ? ` (${v.assunto})` : ""}` : "outro ticket");
const quando = (v: unknown) => (typeof v === "string" ? formatarDataHora(new Date(v)) : "—");

/** Texto do evento automático (imutável) na linha do tempo. */
export function descreverEvento(evento: string | null, antes: Dados, depois: Dados): string {
  switch (evento) {
    case "CHAMADO_ABERTO":
      return `abriu o ticket na fila ${nome(depois?.equipe) ?? "—"}`;
    case "STATUS_ALTERADO":
      return `mudou o status de "${rotulo(ROTULO_STATUS_HISTORICO, antes?.status)}" para "${rotulo(ROTULO_STATUS_HISTORICO, depois?.status)}"${nome(depois?.motivo) ? ` — motivo: ${depois?.motivo}` : ""}`;
    case "RESPONSAVEL_ALTERADO":
      return nome(depois?.responsavel)
        ? `atribuiu a ${depois?.responsavel}${nome(antes?.responsavel) ? ` (antes: ${antes?.responsavel})` : ""}`
        : `tirou o responsável${nome(antes?.responsavel) ? ` (${antes?.responsavel})` : ""}`;
    case "EQUIPE_ALTERADA":
      return `encaminhou da fila ${nome(antes?.equipe) ?? "—"} para ${nome(depois?.equipe) ?? "—"}`;
    case "SERVICO_ALTERADO":
      return `mudou o serviço de ${nome(antes?.servico) ?? "a definir"} para ${nome(depois?.servico) ?? "a definir"}`;
    case "URGENCIA_ALTERADA":
      return `mudou a urgência de ${rotulo(ROTULO_URGENCIA_HISTORICO, antes?.urgencia)} para ${rotulo(ROTULO_URGENCIA_HISTORICO, depois?.urgencia)}`;
    case "ASSUNTO_ALTERADO":
      return `mudou o assunto (antes: "${nome(antes?.assunto) ?? "—"}")`;
    case "SOLICITANTE_ADICIONADO":
      return `adicionou ${nome(depois?.solicitante) ?? "uma pessoa"} como solicitante`;
    case "AGENDAMENTO_DEFINIDO": {
      const novo = quando(depois?.agendadoPara);
      const antigo = quando(antes?.agendadoPara);
      return antigo ? `mudou o retorno agendado de ${antigo} para ${novo}` : `agendou o retorno ao cliente para ${novo}`;
    }
    case "AGENDAMENTO_REMOVIDO":
      return `tirou o retorno agendado (era ${quando(antes?.agendadoPara)})${nome(depois?.motivo) ? ` — ${depois?.motivo}` : ""}`;
    case "SOLICITANTE_REMOVIDO":
      return `tirou ${nome(antes?.solicitante) ?? "uma pessoa"} dos solicitantes`;
    case "PAI_DEFINIDO":
      return `ligou este ticket como filho do ${ticket(depois)}`;
    case "PAI_REMOVIDO":
      return `desligou este ticket do pai ${ticket(antes)}`;
    case "FILHO_ADICIONADO":
      return `ligou o ${ticket(depois)} como filho deste ticket`;
    case "FILHO_REMOVIDO":
      return `desligou o filho ${ticket(antes)}`;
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

/** Canal da mensagem (D-064), discreto: o cliente pode responder pelo sistema ou por e-mail. */
function Canal({ origem }: { origem: Interacao["origem"] }) {
  return <span className="text-xs text-texto-secundario">· via {rotuloDoCanal(origem)}</span>;
}

/** Círculo com as iniciais ao lado da mensagem (D-068). */
function Avatar({ nome }: { nome: string }) {
  return (
    <span aria-hidden="true" className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-selecao text-[11px] font-bold text-link">
      {iniciais(nome)}
    </span>
  );
}

/** Cabeçalho do balão: quem, em que papel, e quando (e por qual canal) à direita. */
function CabecalhoBalao({ nome, papel, i, origem, criadoEm, classePapel = "text-texto-secundario" }: {
  nome: string;
  papel: string;
  i?: Interacao;
  origem: Interacao["origem"];
  criadoEm: Date;
  classePapel?: string;
}) {
  return (
    <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
      <strong className="font-semibold">{nome}</strong>
      <span className={`text-xs ${classePapel}`}>{papel}</span>
      <span className="ml-auto flex items-baseline gap-x-1">
        {i ? (
          <Quando i={i} />
        ) : (
          <time dateTime={criadoEm.toISOString()} className="text-xs tabular-nums text-texto-secundario">
            {formatarDataHora(criadoEm)}
          </time>
        )}
        <Canal origem={origem} />
        {i?.copiadaDe && (
          <Link href={`/atendimento/tickets/${i.copiadaDe.numero}`} className="text-xs text-texto-secundario underline hover:text-primaria">
            · copiada do #{i.copiadaDe.numero}
          </Link>
        )}
      </span>
    </div>
  );
}

// D-126: o balão ocupa a largura toda da conversa (o lado do avatar mostra quem fala), para ler melhor texto e imagem grandes.
const BALAO = "min-w-0 flex-1 rounded-cartao border px-3.5 py-3";

/**
 * Linha do tempo do agente, em ordem de chat (a mais recente embaixo, junto da caixa de resposta), no formato do
 * desenho de Design (D-068): balões com as iniciais; mensagem do cliente à esquerda, resposta da equipe e ação interna
 * (amarela, com cadeado) à direita, e as mudanças como uma pílula tracejada no meio. Cada item tem data-tipo para o filtro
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
    <ol className="space-y-3.5" aria-label="Linha do tempo">
      <li data-tipo="publica" className="flex items-start gap-2.5">
        <Avatar nome={chamado.solicitante.nome} />
        <div className={`${BALAO} rounded-tl-[4px] border-borda bg-superficie`}>
          {/* D-126: quando, por quem e por qual canal o ticket foi aberto ficam na coluna de dados ("Aberto em" / "Aberto por"). */}
          <div className="mb-1 flex flex-wrap items-center gap-x-2">
            <strong className="font-semibold">{chamado.solicitante.nome}</strong>
            <span className="text-xs text-texto-secundario">descrição do pedido</span>
          </div>
          <ConteudoMensagem texto={chamado.descricao} />
        </div>
      </li>
      {chamado.interacoes.map((i) => {
        if (i.tipo === "EVENTO") {
          return (
            <li key={i.id} data-tipo="evento" className="flex justify-center">
              <div className="flex max-w-full flex-wrap items-baseline justify-center gap-x-2 rounded-full border border-dashed border-borda-forte px-3.5 py-1 text-[13px] text-texto-secundario">
                <span>
                  <strong className="font-semibold text-texto">{i.autor?.nome ?? "Sistema"}</strong> {descreverEvento(i.evento, i.antes as Dados, i.depois as Dados)}
                </span>
                <Quando i={i} />
              </div>
            </li>
          );
        }
        const nome = i.autor?.nome ?? "";
        if (i.tipo === "NOTA_INTERNA") {
          const podeMexer = podeEditar && (i.autorId === pessoaId || podeEditarDeOutros);
          return (
            <li key={i.id} data-tipo="interna" className="flex flex-row-reverse items-start gap-2.5">
              <Avatar nome={nome} />
              <div className={`${BALAO} rounded-tr-[4px] border-nota-borda bg-nota-fundo`}>
                <CabecalhoBalao
                  nome={nome}
                  papel="ação interna · o cliente não vê"
                  classePapel="font-semibold text-nota-texto"
                  i={i}
                  origem={i.origem}
                  criadoEm={i.criadoEm}
                />
                <ConteudoMensagem texto={i.texto} html={i.html} />
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  {i._count.versoes > 0 && <span className="text-xs text-nota-texto">{i._count.versoes} edição(ões) guardada(s)</span>}
                  {podeMexer && <EditarNota acao={acaoEditarNota.bind(null, i.id)} texto={i.texto ?? ""} />}
                </div>
              </div>
            </li>
          );
        }
        const daEquipe = i.autor?.tipo === "AGENTE";
        return (
          <li key={i.id} data-tipo="publica" className={`flex items-start gap-2.5 ${daEquipe ? "flex-row-reverse" : ""}`}>
            <Avatar nome={nome} />
            <div className={`${BALAO} ${daEquipe ? "rounded-tr-[4px] border-transparent bg-bolha-agente" : "rounded-tl-[4px] border-borda bg-superficie"}`}>
              <CabecalhoBalao nome={nome} papel={daEquipe ? "resposta pública" : "mensagem do cliente"} i={i} origem={i.origem} criadoEm={i.criadoEm} />
              <ConteudoMensagem texto={i.texto} html={i.html} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
