"use client";
import { useEffect, useRef, useState } from "react";
import { Icone } from "@/componentes/Icones";

/**
 * Botão só com o ícone de copiar (D-055): copia o texto para a área de transferência e mostra o "feito" por um
 * instante, em cor e em ícone (a cor nunca vai sozinha) e em texto para leitor de tela.
 */
export function BotaoCopiar({ texto, rotulo }: { texto: string; rotulo: string }) {
  const [estado, setEstado] = useState<"parado" | "copiado" | "falhou">("parado");
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (temporizador.current && clearTimeout(temporizador.current)), []);

  const copiar = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(texto);
      ok = true;
    } catch {
      ok = false;
    }
    setEstado(ok ? "copiado" : "falhou");
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setEstado("parado"), 1800);
  };

  const cor =
    estado === "copiado" ? "border-sucesso text-sucesso" : estado === "falhou" ? "border-erro text-erro" : "border-borda-forte text-link";
  return (
    <>
      <button
        type="button"
        onClick={copiar}
        aria-label={rotulo}
        title="Copiar"
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-campo border bg-superficie hover:bg-hover-linha ${cor}`}
      >
        <Icone nome={estado === "copiado" ? "confirmar" : "copiar"} className="h-4 w-4" />
      </button>
      <span role="status" className="sr-only">
        {estado === "copiado" ? "Copiado." : estado === "falhou" ? "Não foi possível copiar." : ""}
      </span>
    </>
  );
}
