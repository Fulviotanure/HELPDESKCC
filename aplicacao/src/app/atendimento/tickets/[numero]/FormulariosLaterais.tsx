"use client";
import { type ReactNode, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Icone } from "@/componentes/Icones";
import { CamposAdicionais } from "@/componentes/chamados/CamposAdicionais";
import type { OpcaoFila } from "@/componentes/chamados/SeletorDestino";
import { SeletorFilaAgente } from "@/componentes/chamados/SeletorFilaAgente";
import { SeletorServico } from "@/componentes/chamados/SeletorServico";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import { SelecaoCampo } from "@/componentes/SelecaoFlutuante";
import type { CampoDoServico } from "@/modulos/chamados/leitura";
import { ROTULO_URGENCIA } from "@/modulos/chamados/regras";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const caixa = "block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";
const botao = "rounded-campo bg-primaria px-3 py-1.5 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60";

/**
 * Bloco Atendimento (D-057): fila, agente e botão "Atribuir para mim". Cada mudança vale na hora e passa pelas regras do
 * servidor (encaminhar, assumir). D-118: fila e agente numa seleção só, com busca; só a fila = sem agente.
 * D-108: se o ticket já é de outro agente, atribuir a si mesmo (botão ou escolhendo o próprio nome) pede confirmação.
 */
function confirmarTomarDeOutro(nome: string | null): boolean {
  return window.confirm(`${nome ?? "Outro agente"} já está atribuído a este ticket. Tem certeza de que quer se atribuir a ele?`);
}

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

  const meu = responsavelId === meuId;
  const deOutro = Boolean(responsavelId) && !meu;
  const agenteAtual = responsavelId ? `pessoa:${filaId}:${responsavelId}` : `fila:${filaId}`;
  // Remonta os campos quando a página atualiza (nova versão) ou quando o servidor recusou a mudança.
  const chave = `${versao}-${estado.erro ?? ""}`;

  return (
    <div className="space-y-3" key={chave}>
      <MensagemEstado estado={estado} />
      <MensagemEstado estado={estadoAssumir} />
      <div>
        <SeletorFilaAgente
          filas={filas}
          valor={agenteAtual}
          rotuloAtual={responsavelId ? `${responsavelNome ?? "Agente"} · ${filaNome} (fora da fila)` : filaNome}
          disabled={pendente}
          aoEscolher={(valor) => {
            if (deOutro && valor.endsWith(`:${meuId}`) && !confirmarTomarDeOutro(responsavelNome)) return; // desistiu
            enviarDestino(valor);
          }}
        />
        {meu ? (
          <p className="mt-2 rounded-campo border border-st-resolvido-fg bg-st-resolvido-bg px-3 py-2 text-center text-sm font-semibold text-st-resolvido-fg">Atribuído a você</p>
        ) : (
          <form
            action={assumir}
            onSubmit={(e) => {
              if (deOutro && !confirmarTomarDeOutro(responsavelNome)) e.preventDefault();
            }}
          >
            <button type="submit" disabled={assumindo || pendente} className={`${botao} mt-2 w-full py-2`}>
              {assumindo ? "Atribuindo…" : "Atribuir para mim"}
            </button>
          </form>
        )}
        <p className="mt-2 text-xs text-texto-secundario">
          Escolher um agente leva o ticket para a fila dele; escolher só a fila deixa o ticket sem agente.
        </p>
      </div>
    </div>
  );
}

/**
 * Dados do ticket dentro do bloco Atendimento (D-058): serviço, urgência e campos adicionais (a justificativa saiu da tela, D-116; o
 * assunto é editado pelo lápis ao lado do título, D-126).
 * Tags e observadores saíram da tela (D-059/D-060); os solicitantes têm o bloco próprio (FormSolicitantes).
 * D-100: sem botão de salvar. Lista, urgência e caixa de marcar salvam ao mudar; texto e data, ao sair do campo (se o valor
 * mudou), para não gravar a cada letra ou dígito. Enquanto salva, os campos ficam travados (evita conflito de versão).
 */
function salvaAoMudar(el: EventTarget): boolean {
  return el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox"));
}
function mudouAoSair(el: EventTarget): boolean {
  if (el instanceof HTMLTextAreaElement) return el.value !== el.defaultValue;
  // Campo sem nome (a busca da seleção flutuante) não é dado do formulário: a seleção envia sozinha ao escolher.
  return el instanceof HTMLInputElement && !!el.name && !salvaAoMudar(el) && el.type !== "hidden" && el.value !== el.defaultValue;
}

export function FormDados({
  acao,
  versao,
  atual,
  servicos,
  orientacaoDosGrupos,
  camposPorServico,
}: {
  acao: Acao;
  versao: number;
  atual: { servicoId: string | null; urgencia: string; valores: Record<string, string> };
  servicos: { id: string; caminho: string; orientacao: string | null }[];
  orientacaoDosGrupos?: Record<string, string | null>;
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
    <form
      action={enviar}
      className="space-y-3"
      onChange={(ev) => salvaAoMudar(ev.target) && ev.currentTarget.requestSubmit()}
      onBlur={(ev) => mudouAoSair(ev.target) && ev.currentTarget.requestSubmit()}
    >
      <MensagemEstado estado={estado} />
      <input type="hidden" name="versao" value={versao} />
      <fieldset disabled={pendente} className="min-w-0 space-y-3">
      {/* D-128: escolha do serviço numa janela, com os grupos e a orientação de cada serviço. */}
      <SeletorServico
        rotulo="Serviço"
        name="servicoId"
        valor={servicoId}
        aoEscolher={setServicoId}
        enviarAoEscolher
        vazio="A definir"
        servicos={opcoes}
        orientacaoDosGrupos={orientacaoDosGrupos}
        erro={e.servicoId}
      />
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
      <CamposAdicionais campos={camposPorServico[servicoId] ?? []} valores={atual.valores} erros={e} salvarAoEscolher />
      {e.campos && <p className="text-xs text-erro">{e.campos}</p>}
      </fieldset>
      <p className="text-xs text-texto-secundario" aria-live="polite">
        {pendente ? "Salvando…" : "As mudanças são salvas sozinhas."}
      </p>
    </form>
  );
}

/**
 * Público ou interno (D-129), no topo do bloco do Solicitante. Público (o comum): os solicitantes veem o ticket no portal.
 * Interno: o cliente não vê. Salva ao escolher; o servidor recusa deixar público o ticket que tem agente como solicitante.
 */
export function FormVisibilidade({ acao, versao, interno }: { acao: Acao; versao: number; interno: boolean }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const opcoes = [
    ["publico", "Público"],
    ["interno", "Interno"],
  ] as const;
  return (
    // Remonta quando a página atualiza ou o servidor recusa, para voltar à opção gravada.
    <form key={`${versao}-${estado.erro ?? ""}`} action={enviar} onChange={(ev) => ev.currentTarget.requestSubmit()} className="mb-3">
      <input type="hidden" name="versao" value={versao} />
      <fieldset disabled={pendente} className="text-sm">
        <legend className="sr-only">Visibilidade do ticket</legend>
        <div className="grid grid-cols-2 overflow-hidden rounded-campo border border-borda-forte">
          {opcoes.map(([valor, rotulo]) => (
            <label
              key={valor}
              className="cursor-pointer px-3 py-1.5 text-center font-semibold hover:bg-hover-linha has-checked:bg-selecao has-checked:text-texto has-focus-visible:outline-2 has-focus-visible:outline-foco not-first:border-l not-first:border-borda-forte"
            >
              <input type="radio" name="visibilidade" value={valor} defaultChecked={(valor === "interno") === interno} className="sr-only" />
              {rotulo}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-1 text-xs text-texto-secundario" aria-live="polite">
        {pendente ? "Salvando…" : interno ? "Interno: o cliente não vê este ticket." : "Público: os solicitantes veem o ticket no portal."}
      </p>
      {estado.erro && <MensagemEstado estado={estado} />}
    </form>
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
  const [estadoRem, remover, removendo] = useActionState(acaoRemover, {});
  const [aberta, setAberta] = useState(false);

  return (
    <div className="mt-3 space-y-2 border-t border-borda pt-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Outros solicitantes</h3>
        <button
          type="button"
          onClick={() => setAberta(true)}
          title="Adicionar solicitante"
          aria-label="Adicionar solicitante"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-borda-forte text-texto-secundario hover:bg-selecao hover:text-texto"
        >
          <Icone nome="mais" className="h-4 w-4" />
        </button>
      </div>
      <MensagemEstado estado={estadoRem} />
      {adicionais.length > 0 && (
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
                  disabled={removendo}
                  aria-label={`Tirar ${p.nome} dos solicitantes`}
                  className="shrink-0 rounded-campo border border-erro px-2 py-1 text-xs font-semibold text-erro hover:bg-selecao disabled:opacity-60"
                >
                  Remover
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {aberta && <JanelaSolicitante acao={acaoAdicionar} versao={versao} candidatos={candidatos} aoFechar={() => setAberta(false)} />}
    </div>
  );
}

/**
 * Janela do "+" de Outros solicitantes (D-114): escolhe uma pessoa da empresa para acrescentar ou, se não houver,
 * avisa que a empresa não tem outro cliente cadastrado. Fecha sozinha quando o servidor confirma.
 */
function JanelaSolicitante({ acao, versao, candidatos, aoFechar }: { acao: Acao; versao: number; candidatos: PessoaDaLista[]; aoFechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [estado, adicionar, adicionando] = useActionState(acao, {});

  useEffect(() => {
    janela.current?.showModal();
  }, []);
  useEffect(() => {
    if (estado.ok) janela.current?.close();
  }, [estado]);

  return (
    <dialog
      ref={janela}
      onClose={aoFechar}
      aria-labelledby="titulo-novo-solicitante"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-cartao border border-borda bg-superficie overflow-visible p-0 text-texto shadow-cartao backdrop:bg-texto/40"
    >
      <div className="border-b border-borda px-5 py-4">
        <h2 id="titulo-novo-solicitante" className="text-base font-semibold">
          Adicionar solicitante
        </h2>
        <p className="mt-0.5 text-xs text-texto-secundario">Todos os solicitantes veem o ticket, respondem e aprovam ou recusam a solução.</p>
      </div>
      {candidatos.length > 0 ? (
        <form action={adicionar} className="space-y-4 px-5 py-4">
          <input type="hidden" name="versao" value={versao} />
          <MensagemEstado estado={estado} />
          <SelecaoCampo
            rotulo="Pessoa da empresa"
            name="pessoaId"
            placeholder="Escolha…"
            opcoes={candidatos.map((p) => ({ valor: p.id, rotulo: p.nome, detalhe: p.email ?? undefined }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => janela.current?.close()} className="rounded-campo border border-borda-forte px-3 py-1.5 text-sm font-semibold hover:bg-selecao">
              Cancelar
            </button>
            <button type="submit" disabled={adicionando} className={botao}>
              {adicionando ? "Adicionando…" : "Adicionar"}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 px-5 py-4">
          <p className="text-sm">Esta empresa não tem outro cliente cadastrado para acrescentar ao ticket.</p>
          <div className="flex justify-end">
            <button type="button" onClick={() => janela.current?.close()} className={botao}>
              Entendi
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/**
 * Retorno agendado ao cliente (D-054, D-070): data e hora (de Brasília) em que o agente quer voltar a falar com ele. O
 * aviso vai para o agente do ticket (sino), e o ticket entra na fila Agendamentos dele. Só o agente limpa, ou o ticket
 * é resolvido ou fechado.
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
