"use client";
import { useActionState, useState, useTransition } from "react";
import { BotaoPrimario, BotaoSecundario, type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import { ROTULO_ORIGEM, ROTULO_STATUS, ROTULO_URGENCIA } from "@/modulos/chamados/regras";
import { CHAVES_COLUNAS, type ChaveColuna, COLUNAS, type Condicao, EU, FILA_ATUAL, MINHAS_EQUIPES, SEM_RESPONSAVEL } from "@/modulos/chamados/visoes/definicoes";

type Opcao = { valor: string; rotulo: string };

export interface OpcoesEditor {
  equipes: Opcao[];
  agentes: Opcao[];
  servicos: Opcao[];
  organizacoes: Opcao[];
  clientes: Opcao[];
}

const CAMPOS: Record<Condicao["campo"], string> = {
  status: "Status",
  urgencia: "Urgência",
  origem: "Origem",
  equipe: "Fila",
  responsavel: "Agente",
  servico: "Serviço (inclui os filhos)",
  organizacao: "Empresa",
  solicitante: "Solicitante",
  tags: "Tags",
  interno: "Ticket interno",
  aguardandoAgente: "Aguardando resposta do agente",
  novoNaFila: "Novo na fila",
  agendado: "Com retorno agendado",
  criadoEm: "Criado em",
  atualizadoEm: "Atualizado em",
};

const opcoesDe = (r: Record<string, string>): Opcao[] => Object.entries(r).map(([valor, rotulo]) => ({ valor, rotulo }));

function novaCondicao(campo: Condicao["campo"]): Condicao {
  if (campo === "interno" || campo === "aguardandoAgente" || campo === "novoNaFila" || campo === "agendado") return { campo, valor: true };
  if (campo === "criadoEm" || campo === "atualizadoEm") return { campo, ultimosDias: 7 };
  return { campo, valores: [] } as Condicao;
}

const caixa = "rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

function Marcacoes({ opcoes, valores, aoMudar }: { opcoes: Opcao[]; valores: string[]; aoMudar: (v: string[]) => void }) {
  const marcados = new Set(valores);
  return (
    <div className="grid max-h-48 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
      {opcoes.map((o) => (
        <label key={o.valor} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-primaria"
            checked={marcados.has(o.valor)}
            onChange={(e) => aoMudar(e.currentTarget.checked ? [...valores, o.valor] : valores.filter((v) => v !== o.valor))}
          />
          {o.rotulo}
        </label>
      ))}
    </div>
  );
}

function ValorCondicao({ c, opcoes, aoMudar }: { c: Condicao; opcoes: OpcoesEditor; aoMudar: (c: Condicao) => void }) {
  switch (c.campo) {
    case "status":
    case "urgencia":
    case "origem":
    case "equipe":
    case "responsavel":
    case "servico":
    case "organizacao":
    case "solicitante": {
      const lista: Record<typeof c.campo, Opcao[]> = {
        status: opcoesDe(ROTULO_STATUS),
        urgencia: opcoesDe(ROTULO_URGENCIA),
        origem: opcoesDe(ROTULO_ORIGEM),
        equipe: [{ valor: FILA_ATUAL, rotulo: "Fila atual de quem vê" }, { valor: MINHAS_EQUIPES, rotulo: "Equipes de quem vê" }, ...opcoes.equipes],
        responsavel: [{ valor: EU, rotulo: "Quem está vendo (eu)" }, { valor: SEM_RESPONSAVEL, rotulo: "Não assumido" }, ...opcoes.agentes],
        servico: opcoes.servicos,
        organizacao: opcoes.organizacoes,
        solicitante: opcoes.clientes,
      };
      return <Marcacoes opcoes={lista[c.campo]} valores={c.valores} aoMudar={(valores) => aoMudar({ ...c, valores } as Condicao)} />;
    }
    case "tags":
      return (
        <input
          className={`${caixa} w-full max-w-md`}
          placeholder="tags separadas por vírgula"
          defaultValue={c.valores.join(", ")}
          onChange={(e) => aoMudar({ ...c, valores: e.currentTarget.value.split(",").map((t) => t.trim()).filter(Boolean) })}
        />
      );
    case "interno":
    case "aguardandoAgente":
    case "novoNaFila":
    case "agendado":
      return (
        <select className={caixa} value={c.valor ? "sim" : "nao"} onChange={(e) => aoMudar({ ...c, valor: e.currentTarget.value === "sim" })}>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </select>
      );
    case "criadoEm":
    case "atualizadoEm": {
      const modo = c.ultimosDias !== undefined ? "dias" : "intervalo";
      return (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select
            className={caixa}
            value={modo}
            onChange={(e) => aoMudar(e.currentTarget.value === "dias" ? { campo: c.campo, ultimosDias: 7 } : { campo: c.campo, de: new Date().toISOString().slice(0, 10) })}
          >
            <option value="dias">Nos últimos</option>
            <option value="intervalo">Entre datas</option>
          </select>
          {modo === "dias" ? (
            <>
              <input type="number" min={1} max={3650} className={`${caixa} w-24`} value={c.ultimosDias} onChange={(e) => aoMudar({ campo: c.campo, ultimosDias: Number(e.currentTarget.value) })} />
              dias
            </>
          ) : (
            <>
              de <input type="date" className={caixa} value={c.de ?? ""} onChange={(e) => aoMudar({ ...c, de: e.currentTarget.value || undefined })} />
              até <input type="date" className={caixa} value={c.ate ?? ""} onChange={(e) => aoMudar({ ...c, ate: e.currentTarget.value || undefined })} />
            </>
          )}
        </div>
      );
    }
  }
}

/**
 * Editor de visão (D-037): filtros (condições ligadas por E; valores de uma condição por OU), colunas escolhidas e
 * ordenadas (arrastar ou ↑/↓), ordenação padrão e prévia de quantos tickets a visão traz. O servidor valida tudo.
 */
export function EditorVisao({
  acao,
  acaoPrevia,
  visao,
  opcoes,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  acaoPrevia: (filtrosJson: string) => Promise<{ total?: number; erro?: string }>;
  visao: { nome: string; condicoes: Condicao[]; colunas: ChaveColuna[]; ordenarPor: ChaveColuna; ordemDescendente: boolean } | null;
  opcoes: OpcoesEditor;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [condicoes, setCondicoes] = useState<Condicao[]>(visao?.condicoes ?? []);
  const [colunas, setColunas] = useState<ChaveColuna[]>(visao?.colunas ?? ["numero", "assunto", "status", "responsavel", "atualizadoEm"]);
  const [ordenarPor, setOrdenarPor] = useState<ChaveColuna>(visao?.ordenarPor ?? "atualizadoEm");
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [calculando, iniciar] = useTransition();
  const filtrosJson = JSON.stringify({ condicoes });

  const mover = (de: number, para: number) => {
    if (para < 0 || para >= colunas.length || de === para) return;
    const nova = [...colunas];
    const [item] = nova.splice(de, 1);
    nova.splice(para, 0, item);
    setColunas(nova);
  };

  return (
    <form action={enviar} className="space-y-6">
      <MensagemEstado estado={estado} />
      <input type="hidden" name="filtros" value={filtrosJson} />
      <input type="hidden" name="colunas" value={JSON.stringify(colunas)} />

      <label className="block text-sm font-medium">
        Nome no menu
        <input name="nome" required maxLength={60} defaultValue={estado.valores?.nome ?? visao?.nome ?? ""} className={`${caixa} mt-1 block w-full max-w-sm`} />
      </label>

      <fieldset className="rounded-cartao border border-borda p-4">
        <legend className="px-1 text-sm font-semibold">Filtros</legend>
        <p className="mb-3 text-xs text-texto-secundario">O ticket precisa atender a todas as condições; dentro de uma condição, basta um dos valores marcados.</p>
        <ol className="space-y-3">
          {condicoes.map((c, i) => (
            <li key={i} className="rounded-campo border border-borda-forte p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">{CAMPOS[c.campo]}</span>
                <button type="button" className="text-sm font-semibold text-erro hover:underline" onClick={() => setCondicoes(condicoes.filter((_, j) => j !== i))}>
                  remover
                </button>
              </div>
              <ValorCondicao c={c} opcoes={opcoes} aoMudar={(nova) => setCondicoes(condicoes.map((x, j) => (j === i ? nova : x)))} />
            </li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            className={caixa}
            value=""
            aria-label="Adicionar condição"
            onChange={(e) => {
              const campo = e.currentTarget.value as Condicao["campo"];
              if (campo) setCondicoes([...condicoes, novaCondicao(campo)]);
            }}
          >
            <option value="">+ Adicionar condição…</option>
            {/* Tags saíram da tela (D-059): condições antigas por tag continuam funcionando, mas não se cria nova. */}
            {(Object.keys(CAMPOS) as Condicao["campo"][]).filter((k) => k !== "tags").map((k) => (
              <option key={k} value={k}>
                {CAMPOS[k]}
              </option>
            ))}
          </select>
          <BotaoSecundario
            type="button"
            className="w-auto"
            disabled={calculando}
            onClick={() =>
              iniciar(async () => {
                const r = await acaoPrevia(filtrosJson);
                setPrevia(r.erro ? r.erro : `${r.total} ${r.total === 1 ? "ticket" : "tickets"} agora (para você, com a sua fila atual).`);
              })
            }
          >
            Ver prévia
          </BotaoSecundario>
          {previa && <span className="text-sm text-texto-secundario" role="status">{previa}</span>}
        </div>
      </fieldset>

      <fieldset className="rounded-cartao border border-borda p-4">
        <legend className="px-1 text-sm font-semibold">Colunas e ordem</legend>
        <p className="mb-3 text-xs text-texto-secundario">Arraste para mudar a ordem (ou use ↑ ↓).</p>
        <ol className="space-y-1">
          {colunas.map((col, i) => (
            <li
              key={col}
              draggable
              onDragStart={() => setArrastando(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (arrastando !== null) mover(arrastando, i);
                setArrastando(null);
              }}
              className={`flex cursor-move items-center justify-between rounded-campo border border-borda-forte px-3 py-1.5 text-sm ${arrastando === i ? "bg-selecao" : "bg-superficie"}`}
            >
              <span>
                <span aria-hidden="true" className="mr-2 text-texto-secundario">⋮⋮</span>
                {i + 1}. {COLUNAS[col].rotulo}
              </span>
              <span className="flex gap-3">
                <button type="button" aria-label={`Subir ${COLUNAS[col].rotulo}`} onClick={() => mover(i, i - 1)} className="text-link">↑</button>
                <button type="button" aria-label={`Descer ${COLUNAS[col].rotulo}`} onClick={() => mover(i, i + 1)} className="text-link">↓</button>
                <button type="button" aria-label={`Tirar ${COLUNAS[col].rotulo}`} onClick={() => setColunas(colunas.filter((x) => x !== col))} className="text-erro">✕</button>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap gap-2">
          {CHAVES_COLUNAS.filter((c) => !colunas.includes(c)).map((c) => (
            <button key={c} type="button" onClick={() => setColunas([...colunas, c])} className="rounded-campo border border-borda-forte px-2 py-1 text-xs hover:bg-selecao">
              + {COLUNAS[c].rotulo}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-wrap items-end gap-4 rounded-cartao border border-borda p-4">
        <legend className="px-1 text-sm font-semibold">Ordenação padrão</legend>
        <label className="text-sm font-medium">
          Ordenar por
          <select name="ordenarPor" value={ordenarPor} onChange={(e) => setOrdenarPor(e.currentTarget.value as ChaveColuna)} className={`${caixa} mt-1 block`}>
            {CHAVES_COLUNAS.filter((c) => c !== "tags").map((c) => (
              <option key={c} value={c}>
                {COLUNAS[c].rotulo}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="ordemDescendente" defaultChecked={visao?.ordemDescendente ?? true} className="accent-primaria" />
          Do maior para o menor (mais recentes primeiro)
        </label>
      </fieldset>

      <BotaoPrimario type="submit" disabled={pendente} className="w-full md:w-auto">
        Salvar visão
      </BotaoPrimario>
    </form>
  );
}
