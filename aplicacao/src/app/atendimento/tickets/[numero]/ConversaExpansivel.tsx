"use client";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icone } from "@/componentes/Icones";

/**
 * Coluna da conversa do ticket com o botão de expandir (D-100): expandida, ocupa a tela inteira (por cima das abas e da
 * coluna de dados) para ler melhor a conversa; o mesmo botão ou Esc volta ao normal. A escolha não fica guardada: cada ticket
 * abre no tamanho normal.
 * D-101: expandir toca o som de public/sons (minimizar é em silêncio). D-102: o quadro da conversa cresce do lugar dele até a
 * tela inteira em 1 s, e os vizinhos marcados com data-empurrar (abas, trilha, coluna de dados) são empurrados para fora pelo
 * lado em que estão; minimizar faz o caminho inverso. Com "reduzir movimento" no sistema, sem animação. Durante a animação o
 * botão espera.
 */
const SOM = "/sons/expansao-de-dominio.mp3";
const DURACAO_MS = 1000;
const CURVA = "cubic-bezier(0.65, 0, 0.35, 1)";
const FOLGA = 24; // px além da borda da tela, para a sombra também sair

type Quadro = { top: number; right: number; bottom: number; left: number };

/** Zoom efetivo do elemento (a tela do ticket usa zoom 0.9, D-126): as medidas da tela viram px do CSS dividindo por ele. */
function zoomDe(el: Element): number {
  return (el as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
}

/** Tira classes que brigariam com o modo expandido (posição e cantos). */
function semClasses(classes: string, tirar: string[]): string {
  return classes.split(/\s+/).filter((c) => !tirar.includes(c)).join(" ");
}

/** Posição do quadro na tela (com os cantos do cartão); `null` = tela inteira. O conteúdo se acomoda dentro a cada momento. */
function posicao(q: Quadro | null, z = 1): Keyframe {
  if (!q) return { top: "0px", right: "0px", bottom: "0px", left: "0px", borderRadius: "0px" };
  return { top: `${q.top / z}px`, right: `${(innerWidth - q.right) / z}px`, bottom: `${(innerHeight - q.bottom) / z}px`, left: `${q.left / z}px`, borderRadius: "12px" };
}

/** Para onde empurrar o vizinho: pelo lado em que ele está em relação ao quadro da conversa, até sair da tela. */
function empurrao(el: Element, q: Quadro): string {
  const r = el.getBoundingClientRect();
  const z = zoomDe(el);
  if (r.right <= q.left + 1) return `translateX(${-(r.right + FOLGA) / z}px)`;
  if (r.left >= q.right - 1) return `translateX(${(innerWidth - r.left + FOLGA) / z}px)`;
  if (r.bottom <= q.top + 1) return `translateY(${-(r.bottom + FOLGA) / z}px)`;
  return `translateY(${(innerHeight - r.top + FOLGA) / z}px)`;
}

function vizinhos(): Element[] {
  return [...document.querySelectorAll("[data-empurrar]")].filter((el) => el.getBoundingClientRect().width > 0);
}

export function ConversaExpansivel({ className, children }: { className: string; children: ReactNode }) {
  const [expandida, setExpandida] = useState(false);
  const [animando, setAnimando] = useState(false);
  const secao = useRef<HTMLElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const quadro = useRef<Quadro | null>(null);

  // Carrega o som de antemão: assim ele toca sem atraso no primeiro clique.
  useEffect(() => {
    const a = new Audio(SOM);
    a.preload = "auto";
    audio.current = a;
    return () => {
      a.pause();
      audio.current = null;
    };
  }, []);

  const tocar = () => {
    const a = audio.current;
    if (!a) return;
    a.currentTime = 0;
    void a.play().catch(() => {}); // sem som (bloqueado ou indisponível) a tela funciona igual
  };

  const alternar = useCallback(() => {
    if (animando) return;
    const el = secao.current;
    if (!el) return;
    const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const opcoes: KeyframeAnimationOptions = { duration: DURACAO_MS, easing: CURVA, fill: "forwards" };

    if (!expandida) {
      tocar(); // só ao expandir (pedido do usuário)
      const { top, right, bottom, left } = el.getBoundingClientRect();
      const q = { top, right, bottom, left };
      quadro.current = q;
      // Os vizinhos são medidos antes: a conversa sai do fluxo ao expandir.
      const saidas = vizinhos().map((v) => [v, empurrao(v, q)] as const);
      flushSync(() => setExpandida(true));
      if (semMovimento) return;
      setAnimando(true);
      const anims = saidas.map(([v, para]) => v.animate([{ transform: "none" }, { transform: para }], opcoes));
      const cresce = el.animate([posicao(q, zoomDe(el)), posicao(null)], opcoes);
      cresce.onfinish = () => {
        // A conversa já cobre a tela: os vizinhos voltam ao lugar por baixo dela, prontos para a volta.
        for (const a of anims) a.cancel();
        cresce.cancel();
        setAnimando(false);
      };
      return;
    }

    audio.current?.pause(); // minimizar é em silêncio: corta o som da expansão, se ainda estiver tocando
    const q = quadro.current;
    if (semMovimento || !q) {
      setExpandida(false);
      return;
    }
    setAnimando(true);
    const anims = vizinhos().map((v) => v.animate([{ transform: empurrao(v, q) }, { transform: "none" }], opcoes));
    const encolhe = el.animate([posicao(null), posicao(q, zoomDe(el))], opcoes);
    encolhe.onfinish = () => {
      flushSync(() => setExpandida(false));
      for (const a of anims) a.cancel();
      encolhe.cancel(); // tira a posição animada: a coluna volta ao fluxo da página
      setAnimando(false);
    };
  }, [animando, expandida]);

  useEffect(() => {
    if (!expandida) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") alternar();
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [expandida, alternar]);

  return (
    <section
      ref={secao}
      aria-label="Conversa"
      data-expandida={expandida || undefined}
      className={expandida ? `${semClasses(className, ["relative", "rounded-cartao"])} fixed inset-0 z-50` : className}
    >
      <button
        type="button"
        onClick={alternar}
        aria-pressed={expandida}
        aria-busy={animando || undefined}
        title={expandida ? "Voltar ao tamanho normal (Esc)" : "Expandir a conversa para a tela inteira"}
        className="absolute right-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-campo border border-borda bg-superficie text-texto-secundario hover:bg-hover-linha hover:text-texto"
      >
        <Icone nome={expandida ? "restaurar" : "maximizar"} className="h-5 w-5" />
        <span className="sr-only">{expandida ? "Voltar ao tamanho normal" : "Expandir a conversa"}</span>
      </button>
      {children}
    </section>
  );
}
