"use client";
import { useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icone } from "@/componentes/Icones";
import { agruparServicos, filtrarServicos, type ItemServico, type ServicoEscolhivel } from "./arvore-servicos";

/**
 * Escolha do serviço numa janela (D-128): o campo mostra o caminho escolhido e, ao clicar, abre a janela com a busca no
 * topo e os grupos do catálogo, cada um com setinha para expandir e recolher; cada serviço mostra a orientação embaixo,
 * para ler com calma. Clicar num serviço escolhe e fecha. `vazio` acrescenta a opção sem serviço ("A definir").
 * Com `name`, o valor vai num campo oculto; `enviarAoEscolher` envia o formulário em que está (salva ao mudar, D-100).
 */
export function SeletorServico({
  servicos,
  orientacaoDosGrupos,
  valor,
  aoEscolher,
  name,
  rotulo,
  vazio,
  erro,
  disabled = false,
  enviarAoEscolher = false,
}: {
  servicos: readonly ServicoEscolhivel[];
  /** Orientação de cada grupo, pelo caminho do grupo (aparece embaixo do nome do grupo). */
  orientacaoDosGrupos?: Readonly<Record<string, string | null>>;
  valor: string;
  aoEscolher: (valor: string) => void;
  name?: string;
  rotulo: string;
  vazio?: string;
  erro?: string;
  disabled?: boolean;
  enviarAoEscolher?: boolean;
}) {
  const idErro = useId();
  const janela = useRef<HTMLDialogElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const [busca, setBusca] = useState("");
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const arvore = useMemo(() => agruparServicos(servicos, orientacaoDosGrupos), [servicos, orientacaoDosGrupos]);
  const visivel = filtrarServicos(arvore, busca);
  const buscando = busca.trim() !== "";
  const atual = servicos.find((s) => s.id === valor);

  const abrir = () => {
    if (disabled) return;
    setBusca("");
    // O grupo do serviço escolhido já vem aberto, com ele marcado.
    const grupo = arvore.grupos.find((g) => g.itens.some((i) => i.id === valor));
    setAbertos(new Set(grupo ? [grupo.nome] : []));
    janela.current?.showModal();
  };
  const escolher = (v: string) => {
    janela.current?.close();
    if (v === valor) return;
    flushSync(() => aoEscolher(v));
    if (enviarAoEscolher) caixa.current?.closest("form")?.requestSubmit();
  };
  const alternar = (nome: string) =>
    setAbertos((a) => {
      const novo = new Set(a);
      if (novo.has(nome)) novo.delete(nome);
      else novo.add(nome);
      return novo;
    });

  const item = (i: ItemServico, recuo: boolean) => (
    <li key={i.id}>
      <button
        type="button"
        onClick={() => escolher(i.id)}
        aria-current={i.id === valor || undefined}
        className={`block w-full rounded-campo py-2 pr-3 text-left hover:bg-hover-linha aria-[current]:bg-selecao ${recuo ? "pl-10" : "pl-3"}`}
      >
        <span className="block text-sm font-medium">{i.nome}</span>
        {i.orientacao && <span className="mt-0.5 block text-xs text-texto-secundario">{i.orientacao}</span>}
      </button>
    </li>
  );

  return (
    <div ref={caixa}>
      {name && <input type="hidden" name={name} value={valor} />}
      <span className="block text-sm font-semibold">{rotulo}</span>
      <button
        type="button"
        onClick={abrir}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-describedby={erro ? idErro : undefined}
        title={atual?.caminho}
        className={`mt-1 flex w-full items-center gap-2 rounded-campo border bg-superficie py-2 pl-3 pr-3 text-left text-sm disabled:opacity-60 ${erro ? "border-erro" : "border-borda-forte"}`}
      >
        <span className={`min-w-0 flex-1 truncate ${atual ? "" : "text-texto-secundario"}`}>{atual?.caminho ?? vazio ?? "Escolha o serviço"}</span>
        <span aria-hidden="true" className="text-xs text-texto-secundario">
          ▾
        </span>
      </button>
      {erro && (
        <p id={idErro} className="mt-1 text-xs text-erro">
          {erro}
        </p>
      )}

      <dialog
        ref={janela}
        aria-label={rotulo}
        onClick={(e) => e.target === e.currentTarget && janela.current?.close()}
        className="m-auto flex max-h-[min(40rem,calc(100dvh-2rem))] w-[min(36rem,calc(100vw-2rem))] flex-col rounded-cartao border border-borda bg-superficie p-0 text-texto shadow-cartao backdrop:bg-texto/40 [&:not([open])]:hidden"
      >
        <div className="flex items-center gap-2 border-b border-borda px-4 py-3">
          <h2 className="flex-1 text-base font-semibold">{rotulo}</h2>
          <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar" className="inline-flex size-8 items-center justify-center rounded-campo text-texto-secundario hover:bg-hover-linha hover:text-texto">
            <Icone nome="fechar" className="h-4 w-4" />
          </button>
        </div>
        <div className="border-b border-borda px-4 py-3">
          <input
            type="search"
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.currentTarget.value)}
            onKeyDown={(e) => {
              // Enter na busca escolhe o primeiro serviço achado.
              if (e.key !== "Enter") return;
              e.preventDefault();
              const primeiro = visivel.grupos[0]?.itens[0] ?? visivel.soltos[0];
              if (buscando && primeiro) escolher(primeiro.id);
            }}
            placeholder="Procurar serviço…"
            aria-label="Procurar serviço"
            className="block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm focus:outline-2 focus:outline-foco"
          />
        </div>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
          {vazio !== undefined && !buscando && (
            <li>
              <button
                type="button"
                onClick={() => escolher("")}
                aria-current={!valor || undefined}
                className="block w-full rounded-campo px-3 py-2 text-left text-sm text-texto-secundario hover:bg-hover-linha aria-[current]:bg-selecao aria-[current]:text-texto"
              >
                {vazio}
              </button>
            </li>
          )}
          {visivel.soltos.map((i) => (
            item(i, false)
          ))}
          {visivel.grupos.map((g) => {
            const aberto = buscando || abertos.has(g.nome);
            return (
              <li key={g.nome}>
                <button
                  type="button"
                  onClick={() => alternar(g.nome)}
                  aria-expanded={aberto}
                  disabled={buscando}
                  className="flex w-full items-start gap-2 rounded-campo px-3 py-2 text-left hover:bg-hover-linha disabled:hover:bg-transparent"
                >
                  <span aria-hidden="true" className={`mt-0.5 inline-block w-3 text-xs text-texto-secundario transition-transform ${aberto ? "rotate-90" : ""}`}>
                    ▸
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{g.nome}</span>
                    {g.orientacao && <span className="mt-0.5 block text-xs text-texto-secundario">{g.orientacao}</span>}
                  </span>
                </button>
                {aberto && (
                  <ul className="space-y-0.5">
                    {g.itens.map((i) => (
                      item(i, true)
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          {buscando && visivel.soltos.length === 0 && visivel.grupos.length === 0 && <li className="px-3 py-2 text-sm text-texto-secundario">Nenhum serviço encontrado.</li>}
        </ul>
      </dialog>
    </div>
  );
}
