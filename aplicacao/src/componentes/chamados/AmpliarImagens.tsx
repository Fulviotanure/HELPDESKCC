"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icone } from "@/componentes/Icones";

/**
 * Imagem da conversa amplia ao clicar (D-125): abre por cima da tela no tamanho real, sem passar da janela. Fecha com
 * Esc, com o botão ou clicando em qualquer lugar. Envolve o corpo da mensagem (HTML já limpo no servidor); as imagens
 * ganham foco pelo teclado (Enter ou espaço abre).
 */
export function AmpliarImagens({ children }: { children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  const janela = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    for (const img of area.current?.querySelectorAll("img") ?? []) {
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", img.alt ? `Ampliar imagem: ${img.alt}` : "Ampliar imagem");
    }
  }, [children]);

  useEffect(() => {
    if (aberta) janela.current?.showModal();
  }, [aberta]);

  const abrir = (alvo: EventTarget) => {
    if (!(alvo instanceof HTMLImageElement)) return false;
    setAberta({ src: alvo.currentSrc || alvo.src, alt: alvo.alt });
    return true;
  };

  return (
    <div
      ref={area}
      className="imagens-ampliaveis"
      onClick={(e) => abrir(e.target)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && abrir(e.target)) e.preventDefault();
      }}
    >
      {children}
      {aberta && (
        <dialog
          ref={janela}
          onClose={() => setAberta(null)}
          onClick={() => janela.current?.close()}
          aria-label="Imagem ampliada"
          className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-texto/80"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem da conversa, servida pela rota autenticada */}
          <img src={aberta.src} alt={aberta.alt} className="block max-h-[90vh] max-w-[95vw] rounded-campo bg-superficie object-contain shadow-cartao" />
          <button
            type="button"
            autoFocus
            onClick={() => janela.current?.close()}
            aria-label="Fechar imagem"
            title="Fechar (Esc)"
            className="absolute -right-3 -top-3 rounded-full bg-superficie p-1.5 text-texto shadow-cartao hover:bg-selecao"
          >
            <Icone nome="fechar" className="h-4 w-4" />
          </button>
        </dialog>
      )}
    </div>
  );
}
