"use client";
import { type ReactNode, useActionState, useState, useTransition } from "react";
import { CamposAdicionais } from "@/componentes/chamados/CamposAdicionais";
import type { OpcaoFila } from "@/componentes/chamados/SeletorDestino";
import { BotaoPerigo, Campo, type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import type { CampoDoServico } from "@/modulos/chamados/leitura";
import { ROTULO_URGENCIA } from "@/modulos/chamados/regras";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const caixa = "block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";
const botao = "rounded-campo bg-primaria px-3 py-1.5 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60";

/**
 * Bloco Atendimento (D-057): fila, agente e botão "Atribuir para mim". Cada mudança vale na hora e passa pelas regras do
 * servidor (encaminhar, assumir): trocar a fila tira o agente; a lista de agentes é só a da fila escolhida.
 */
export function FormAtendimento({
  acaoEncaminhar,
  acaoAssumir,
  versao,
  filas,
  filaId,
  filaNome,
  responsavelId,
  responsavelNome,
  meuId,
}: {
  acaoEncaminhar: Acao;
  acaoAssumir: () => Promise<EstadoFormulario>;
  versao: number;
  filas: OpcaoFila[];
  filaId: string;
  filaNome: string;
  responsavelId: string | null;
  responsavelNome: string | null;
  meuId: string;
}) {
  const [estado, enviar] = useActionState(acaoEncaminhar, {});
  const [estadoAssumir, assumir, assumindo] = useActionState(async () => acaoAssumir(), {});
  const [pendente, iniciar] = useTransition();

  const enviarDestino = (destino: string) => {
    const dados = new FormData();
    dados.set("destino", destino);
    dados.set("versao", String(versao));
    iniciar(() => enviar(dados));
  };

  const filaAtual = filas.find((f) => f.id === filaId);
  const agentes = filaAtual?.agentes ?? [];
  const responsavelNaLista = !responsavelId || agentes.some((a) => a.id === responsavelId);
  const meu = responsavelId === meuId;
  // Remonta os campos quando a página atualiza (nova versão) ou quando o servidor recusou a mudança.
  const chave = `${versao}-${estado.erro ?? ""}`;

  return (
    <div className="space-y-3" key={chave}>
      <MensagemEstado estado={estado} />
      <MensagemEstado estado={estadoAssumir} />
      <label className="block text-sm font-medium">
        Fila
        <select defaultValue={filaId} disabled={pendente} onChange={(e) => enviarDestino(`fila:${e.currentTarget.value}`)} className={`${caixa} mt-1`}>
          {!filaAtual && <option value={filaId}>{filaNome}</option>}
          {filas.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nome}
            </option>
          ))}
        </select>
      </label>
      <div>
        <label className="block text-sm font-medium">
          Agente
          <select
            defaultValue={responsavelId ? `pessoa:${filaId}:${responsavelId}` : `fila:${filaId}`}
            disabled={pendente}
            onChange={(e) => enviarDestino(e.currentTarget.value)}
            className={`${caixa} mt-1`}
          >
            <option value={`fila:${filaId}`}>Sem agente</option>
            {!responsavelNaLista && responsavelId && <option value={`pessoa:${filaId}:${responsavelId}`}>{responsavelNome} (fora da fila)</option>}
            {agentes.map((a) => (
              <option key={a.id} value={`pessoa:${filaId}:${a.id}`}>
                {a.nome}
              </option>
            ))}
          </select>
        </label>
        {meu ? (
          <p className="mt-2 rounded-campo border border-st-resolvido-fg bg-st-resolvido-bg px-3 py-2 text-center text-sm font-semibold text-st-resolvido-fg">Atribuído a você</p>
        ) : (
          <form action={assumir}>
            <button type="submit" disabled={assumindo || pendente} className={`${botao} mt-2 w-full py-2`}>
              {assumindo ? "Atribuindo…" : "Atribuir para mim"}
            </button>
          </form>
        )}
        <p className="mt-2 text-xs text-texto-secundario">
          {responsavelId ? "Só aparecem os agentes da fila escolhida. Ao trocar a fila, o agente é removido." : "Sem agente. Escolha alguém da fila ou atribua a você."}
        </p>
      </div>
    </div>
  );
}

/**
 * Dados do ticket dentro do bloco Atendimento (D-058): serviço, urgência, assunto, justificativa e campos adicionais.
 * Tags e observadores saíram da tela (D-059/D-060); os solicitantes têm o bloco próprio (FormSolicitantes).
 */
export function FormDados({
  acao,
  versao,
  atual,
  servicos,
  camposPorServico,
}: {
  acao: Acao;
  versao: number;
  atual: { servicoId: string | null; urgencia: string; assunto: string; justificativa: string; valores: Record<string, string> };
  servicos: { id: string; caminho: string; orientacao: string | null }[];
  camposPorServico: Record<string, CampoDoServico[]>;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [servicoId, setServicoId] = useState(atual.servicoId ?? "");
  const e = estado.erros ?? {};
  const v = (campo: string, padrao: string) => estado.valores?.[campo] ?? padrao;
  // Serviço atual inativo/fora do catálogo continua aparecendo para não sumir da tela.
  const opcoes = servicos.some((s) => s.id === atual.servicoId) || !atual.servicoId ? servicos : [{ id: atual.servicoId, caminho: "(serviço atual, desativado)", orientacao: null }, ...servicos];
  const urgenciaAtual = v("urgencia", atual.urgencia);

  return (
    <form action={enviar} className="space-y-3">
      <MensagemEstado estado={estado} />
      <input type="hidden" name="versao" value={versao} />
      <label className="block text-sm font-medium">
        Serviço *
        <select name="servicoId" value={servicoId} onChange={(ev) => setServicoId(ev.currentTarget.value)} className={`${caixa} mt-1`} aria-invalid={e.servicoId ? true : undefined}>
          <option value="">— escolha —</option>
          {opcoes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.caminho}
            </option>
          ))}
        </select>
        {e.servicoId && <span className="mt-1 block text-xs text-erro">{e.servicoId}</span>}
      </label>
      <fieldset className="text-sm">
        <legend className="font-medium">Urgência</legend>
        <div className="mt-1 inline-flex overflow-hidden rounded-campo border border-borda-forte">
          {Object.entries(ROTULO_URGENCIA).map(([valor, rotulo]) => (
            <label
              key={valor}
              className={`cursor-pointer px-4 py-2 font-semibold hover:bg-hover-linha has-focus-visible:outline-2 has-focus-visible:outline-foco ${
                valor === "URGENTE" ? "has-checked:bg-erro has-checked:text-erro-texto" : "has-checked:bg-selecao has-checked:text-texto"
              } not-first:border-l not-first:border-borda-forte`}
            >
              <input type="radio" name="urgencia" value={valor} defaultChecked={urgenciaAtual === valor} className="sr-only" />
              {rotulo}
            </label>
          ))}
        </div>
        {e.urgencia && <span className="mt-1 block text-xs text-erro">{e.urgencia}</span>}
      </fieldset>
      <Campo rotulo="Assunto *" id="assunto" defaultValue={v("assunto", atual.assunto)} minLength={10} maxLength={150} required erro={e.assunto} />
      <label className="block text-sm font-medium">
        Justificativa (o cliente vê)
        <textarea name="justificativa" rows={2} maxLength={5000} defaultValue={v("justificativa", atual.justificativa)} className={`${caixa} mt-1`} />
      </label>
      <CamposAdicionais campos={camposPorServico[servicoId] ?? []} valores={atual.valores} erros={e} />
      {e.campos && <p className="text-xs text-erro">{e.campos}</p>}
      <button type="submit" disabled={pendente} className={botao}>
        Salvar dados
      </button>
    </form>
  );
}

/**
 * Cancelar o ticket (D-057): o status não tem mais bloco próprio; as mudanças comuns saem pela caixa de resposta
 * ("Ao enviar"). O cancelamento, que exige motivo, fica aqui, recolhido, para não se perder.
 */
export function FormCancelar({ acao, versao }: { acao: Acao; versao: number }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <details className="mt-4 rounded-campo border border-borda-forte p-3 text-sm">
      <summary className="cursor-pointer font-semibold text-erro">Cancelar ticket…</summary>
      <form action={enviar} className="mt-3 space-y-2">
        <MensagemEstado estado={estado} />
        <input type="hidden" name="versao" value={versao} />
        <input type="hidden" name="status" value="CANCELADO" />
        <input name="motivo" required minLength={5} maxLength={2000} placeholder="Motivo do cancelamento" aria-label="Motivo do cancelamento" className={caixa} />
        <BotaoPerigo type="submit" disabled={pendente}>
          Cancelar ticket
        </BotaoPerigo>
      </form>
    </details>
  );
}

type PessoaDaLista = { id: string; nome: string; email: string | null };

/**
 * Outros solicitantes do ticket (D-058, D-060): quem é acrescentado vê o ticket no portal, responde e aprova ou recusa a
 * solução, como o solicitante principal. Cada mudança vale na hora, passa pelas regras do servidor e vira evento no
 * histórico. A lista de quem pode entrar vem do servidor (cliente da empresa do ticket).
 */
export function FormSolicitantes({
  acaoAdicionar,
  acaoRemover,
  versao,
  adicionais,
  candidatos,
}: {
  acaoAdicionar: Acao;
  acaoRemover: Acao;
  versao: number;
  adicionais: PessoaDaLista[];
  candidatos: PessoaDaLista[];
}) {
  const [estadoAdd, adicionar, adicionando] = useActionState(acaoAdicionar, {});
  const [estadoRem, remover, removendo] = useActionState(acaoRemover, {});
  const ocupado = adicionando || removendo;

  return (
    <div className="mt-3 space-y-3 border-t border-borda pt-3">
      <h3 className="text-sm font-semibold">Outros solicitantes</h3>
      <MensagemEstado estado={estadoAdd} />
      <MensagemEstado estado={estadoRem} />
      {adicionais.length > 0 ? (
        <ul className="space-y-2">
          {adicionais.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.nome}</span>
                {p.email && <span className="block truncate text-xs text-texto-secundario">{p.email}</span>}
              </span>
              <form action={remover}>
                <input type="hidden" name="versao" value={versao} />
                <input type="hidden" name="pessoaId" value={p.id} />
                <button
                  type="submit"
                  disabled={ocupado}
                  aria-label={`Tirar ${p.nome} dos solicitantes`}
                  className="shrink-0 rounded-campo border border-erro px-2 py-1 text-xs font-semibold text-erro hover:bg-selecao disabled:opacity-60"
                >
                  Remover
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-texto-secundario">Nenhum além do solicitante principal.</p>
      )}
      {candidatos.length > 0 ? (
        <form action={adicionar} key={versao} className="flex gap-2">
          <input type="hidden" name="versao" value={versao} />
          <select name="pessoaId" required defaultValue="" aria-label="Adicionar solicitante" className={`${caixa} min-w-0 flex-1`}>
            <option value="" disabled>
              Adicionar solicitante…
            </option>
            {candidatos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.email ? `${p.nome} (${p.email})` : p.nome}
              </option>
            ))}
          </select>
          <button type="submit" disabled={ocupado} className={`${botao} shrink-0`}>
            Adicionar
          </button>
        </form>
      ) : (
        <p className="text-xs text-texto-secundario">Não há outras pessoas desta empresa para acrescentar.</p>
      )}
      <p className="text-xs text-texto-secundario">Todos os solicitantes veem o ticket, respondem e aprovam ou recusam a solução.</p>
    </div>
  );
}

/**
 * Retorno agendado ao cliente (D-054, D-070): data e hora (de Brasília) em que o agente quer voltar a falar com ele. O
 * aviso vai para o agente do ticket (sino), e o ticket entra na fila Agendamentos dele. Só o agente limpa, ou o ticket
 * é resolvido, fechado ou cancelado.
 */
export function FormAgendamento({
  acao,
  versao,
  atual,
  minimo,
  semAgente,
}: {
  acao: Acao;
  versao: number;
  /** Valor do campo ("aaaa-mm-ddThh:mm", Brasília) e o texto pronto do agendamento atual. */
  atual: { campo: string | null; texto: ReactNode };
  minimo: string;
  semAgente: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <div className="space-y-2" key={versao}>
      <MensagemEstado estado={estado} />
      <form action={enviar} className="space-y-2">
        <input type="hidden" name="versao" value={versao} />
        <label className="block text-sm font-medium">
          Retorno agendado
          <input
            type="datetime-local"
            name="quando"
            required
            min={minimo}
            defaultValue={atual.campo ?? ""}
            disabled={semAgente}
            className={`${caixa} mt-1`}
          />
        </label>
        {semAgente ? (
          <p className="text-xs text-texto-secundario">Escolha o agente do ticket para poder agendar o retorno.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={pendente} className={botao}>
              {atual.campo ? "Trocar horário" : "Agendar"}
            </button>
            {atual.campo && <span className="text-sm">{atual.texto}</span>}
          </div>
        )}
      </form>
      {atual.campo && (
        <form action={enviar}>
          <input type="hidden" name="versao" value={versao} />
          <input type="hidden" name="quando" value="" />
          <button type="submit" disabled={pendente} className="text-sm font-semibold text-link hover:underline disabled:opacity-60">
            Retirar o agendamento
          </button>
        </form>
      )}
      <p className="text-xs text-texto-secundario">O aviso vai para o agente do ticket, no sino. Horário de Brasília.</p>
    </div>
  );
}
