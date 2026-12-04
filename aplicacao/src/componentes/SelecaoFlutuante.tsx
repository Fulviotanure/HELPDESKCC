"use client";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

export interface OpcaoFlutuante {
  valor: string;
  rotulo: string;
  /** Texto menor à direita (ex.: e-mail, fila do agente). */
  detalhe?: string;
  /** Texto extra que a busca também considera (ex.: CNPJ só com dígitos). */
  busca?: string;
  /** Título da seção em que a opção aparece (ex.: "Filas", "Agentes"), na ordem em que as seções surgem. */
  grupo?: string;
  /**
   * Valor da opção "mãe" (ex.: a fila de um agente). A opção aparece recuada logo abaixo da mãe, e a busca que acha a filha
   * mantém a mãe visível, para não perder o contexto.
   */
  pai?: string;
}

const normal = (t: string) => t.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");

function Lupa() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-texto-secundario">
      <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="m13 13 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Padrão de seleção do sistema (D-120, D-121): o próprio campo é a busca. Fechado, mostra a opção escolhida; ao clicar ou
 * digitar, a lista flutua sobre a tela, filtrada pelo que se digita. Setas andam pela lista, Enter escolhe, Esc fecha sem
 * mudar. Nunca lista fixa na página nem caixa de busca separada. Com `name`, o valor vai num campo oculto do formulário.
 */
export function SelecaoFlutuante({
  opcoes,
  valor,
  aoEscolher,
  name,
  rotulo,
  rotuloAtual,
  placeholder = "Digite para procurar…",
  vazio = "Nada encontrado.",
  erro,
  disabled = false,
  maximo = 200,
  ocultarRotulo = false,
  className = "",
}: {
  opcoes: OpcaoFlutuante[];
  valor: string;
  aoEscolher: (valor: string) => void;
  name?: string;
  rotulo: string;
  /** Texto do valor atual quando ele não está entre as opções. */
  rotuloAtual?: string;
  placeholder?: string;
  vazio?: string;
  erro?: string;
  disabled?: boolean;
  /** Quantas opções mostrar de cada vez (a busca refina). */
  maximo?: number;
  /** Rótulo só para leitores de tela (campos em linha, como filtros). */
  ocultarRotulo?: boolean;
  /** Classes extras da caixa (ex.: largura). */
  className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [destaque, setDestaque] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const idLista = useId();
  const idCampo = useId();

  const fechar = () => {
    setAberto(false);
    setBusca("");
  };

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) fechar();
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  const termo = normal(busca.trim());
  const acha = (o: OpcaoFlutuante) => normal(`${o.rotulo} ${o.detalhe ?? ""} ${o.busca ?? ""} ${o.grupo ?? ""}`).includes(termo);
  const maesAchadas = new Set(termo ? opcoes.filter((o) => o.pai && acha(o)).map((o) => o.pai) : []);
  const visiveis = opcoes.filter((o) => !termo || acha(o) || maesAchadas.has(o.valor)).slice(0, maximo);
  const ehMae = new Set(opcoes.map((o) => o.pai).filter(Boolean));
  const atual = opcoes.find((o) => o.valor === valor);
  const textoAtual = atual ? (atual.detalhe ? `${atual.rotulo} · ${atual.detalhe}` : atual.rotulo) : (rotuloAtual ?? "");

  const escolher = (v: string) => {
    fechar();
    campo.current?.blur();
    if (v !== valor) aoEscolher(v);
  };
  const abrir = () => {
    if (disabled) return;
    setAberto(true);
    setDestaque(Math.max(0, visiveis.findIndex((o) => o.valor === valor)));
  };

  // Seções na ordem em que aparecem; opções sem grupo ficam numa seção sem título.
  const grupos: { titulo?: string; itens: { o: OpcaoFlutuante; i: number }[] }[] = [];
  visiveis.forEach((o, i) => {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === o.grupo) ultimo.itens.push({ o, i });
    else grupos.push({ titulo: o.grupo, itens: [{ o, i }] });
  });

  return (
    <div ref={raiz} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={valor} />}
      <label htmlFor={idCampo} className={ocultarRotulo ? "sr-only" : "block text-sm font-semibold"}>
        {rotulo}
      </label>
      <div className={`relative ${ocultarRotulo ? "" : "mt-1"}`}>
        <Lupa />
        <input
          ref={campo}
          id={idCampo}
          role="combobox"
          aria-expanded={aberto}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={aberto && visiveis[destaque] ? `${idLista}-${destaque}` : undefined}
          aria-invalid={erro ? true : undefined}
          autoComplete="off"
          disabled={disabled}
          value={aberto ? busca : textoAtual}
          placeholder={aberto ? textoAtual || placeholder : placeholder}
          onFocus={abrir}
          onClick={abrir}
          onChange={(e) => {
            setBusca(e.currentTarget.value);
            setDestaque(0);
            setAberto(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (!aberto) abrir();
              else setDestaque((d) => Math.min(d + 1, visiveis.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setDestaque((d) => Math.max(d - 1, 0));
            } else if (e.key === "Enter") {
              if (!aberto) return;
              e.preventDefault();
              if (visiveis[destaque]) escolher(visiveis[destaque].valor);
            } else if (e.key === "Escape" || e.key === "Tab") {
              fechar();
            }
          }}
          className={`block w-full truncate rounded-campo border bg-superficie py-2 pl-9 pr-8 text-sm disabled:opacity-60 ${erro ? "border-erro" : "border-borda-forte"}`}
        />
        <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-texto-secundario">
          ▾
        </span>
      </div>
      {aberto && (
        <div id={idLista} role="listbox" aria-label={rotulo} className="absolute left-0 right-0 z-40 mt-1 max-h-80 overflow-y-auto rounded-cartao border border-borda bg-superficie p-1.5 shadow-cartao">
          {grupos.map((g, gi) => (
            <div key={`${g.titulo ?? ""}-${gi}`} role="group" aria-label={g.titulo}>
              {g.titulo && <p className={`px-3 pb-1 pt-1.5 text-xs font-bold uppercase tracking-[0.06em] text-texto-secundario ${gi > 0 ? "mt-1 border-t border-borda pt-2" : ""}`}>{g.titulo}</p>}
              {g.itens.map(({ o, i }) => (
                <div
                  key={o.valor}
                  id={`${idLista}-${i}`}
                  role="option"
                  aria-selected={o.valor === valor}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setDestaque(i)}
                  onClick={() => escolher(o.valor)}
                  className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-campo py-1.5 pr-3 text-sm ${o.pai ? "pl-8" : "pl-3"} ${ehMae.has(o.valor) && i > 0 ? "mt-1" : ""} ${i === destaque ? "bg-selecao" : ""} ${o.valor === valor || ehMae.has(o.valor) ? "font-semibold" : ""}`}
                >
                  <span className="min-w-0 truncate">{o.rotulo}</span>
                  {o.detalhe && !o.pai && <span className="shrink-0 text-xs font-normal text-texto-secundario">{o.detalhe}</span>}
                </div>
              ))}
            </div>
          ))}
          {visiveis.length === 0 && <p className="px-3 py-2 text-sm text-texto-secundario">{vazio}</p>}
        </div>
      )}
      {erro && <p className="mt-1 text-xs text-erro">{erro}</p>}
    </div>
  );
}

type PropsFlutuante = Parameters<typeof SelecaoFlutuante>[0];

/**
 * A mesma seleção para formulários comuns: guarda o valor sozinha (a partir de `valorInicial`) ou segue `valor` quando
 * controlada. `vazio` acrescenta, no topo, a opção sem valor. `enviarAoEscolher` envia o formulário em que está (filtros
 * GET que mudam sozinhos, campos que salvam ao escolher — D-100).
 */
export function SelecaoCampo({
  valorInicial = "",
  valor,
  aoEscolher,
  vazio,
  opcoes,
  enviarAoEscolher = false,
  ...resto
}: Omit<PropsFlutuante, "valor" | "aoEscolher" | "vazio"> & {
  valorInicial?: string;
  valor?: string;
  aoEscolher?: (valor: string) => void;
  /** Rótulo da opção sem valor (ex.: "—", "Todas"). */
  vazio?: string;
  enviarAoEscolher?: boolean;
}) {
  const [proprio, setProprio] = useState(valorInicial);
  const caixa = useRef<HTMLDivElement>(null);
  const atual = valor ?? proprio;
  const lista = vazio !== undefined ? [{ valor: "", rotulo: vazio }, ...opcoes] : opcoes;
  return (
    <div ref={caixa} className="contents">
      <SelecaoFlutuante
        {...resto}
        opcoes={lista}
        valor={atual}
        aoEscolher={(v) => {
          flushSync(() => {
            setProprio(v);
            aoEscolher?.(v);
          });
          if (enviarAoEscolher) caixa.current?.closest("form")?.requestSubmit();
        }}
      />
    </div>
  );
}
