"use client";
import { useTransition } from "react";
import { acaoEscolherFila } from "@/app/atendimento/acoes";
import { SelecaoFlutuante } from "@/componentes/SelecaoFlutuante";

/**
 * Fila acompanhada, no cabeçalho da lista (D-038, D-068). Escolher já vale: o servidor confere que a fila é visível para
 * o perfil e a página recarrega com a nova fila nas visões que dependem dela. Também aparece no menu da pessoa (canto superior
 * direito, D-076). Seleção flutuante com busca no campo (D-121).
 */
export function SeletorFilaLista({
  opcoes,
  atual,
  rotuloVisivel = false,
  rotulo = "Fila atual",
  className = "w-56",
}: {
  opcoes: { valor: string; rotulo: string }[];
  atual: string;
  rotuloVisivel?: boolean;
  rotulo?: string;
  /** Classes da caixa (largura). */
  className?: string;
}) {
  const [pendente, iniciar] = useTransition();
  return (
    <>
      {rotuloVisivel && (
        <p aria-hidden="true" className="mb-1 block text-xs font-semibold text-texto-secundario">
          {rotulo}
        </p>
      )}
      <SelecaoFlutuante
        rotulo={rotulo}
        ocultarRotulo
        className={className}
        opcoes={opcoes}
        valor={atual}
        disabled={pendente}
        placeholder="Procurar fila"
        aoEscolher={(valor) => {
          iniciar(async () => {
            await acaoEscolherFila(valor);
          });
        }}
      />
    </>
  );
}
