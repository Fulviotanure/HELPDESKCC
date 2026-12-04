"use client";
import { useMemo } from "react";
import { type OpcaoFlutuante, SelecaoFlutuante } from "@/componentes/SelecaoFlutuante";
import type { OpcaoFila } from "./SeletorDestino";

/**
 * Fila e agente numa seleção só (D-118, D-122), no padrão do sistema (D-121: a busca é o próprio campo). Cada fila vem com
 * os agentes dela recuados logo abaixo. Escolher a fila manda o ticket para os Novos daquela fila, sem agente; escolher um
 * nome abaixo de uma fila manda o ticket para aquela pessoa naquela fila. Valor no formato de `lerDestino`.
 */
export function SeletorFilaAgente({
  filas,
  valor,
  aoEscolher,
  name,
  rotuloAtual,
  disabled = false,
  rotulo = "Fila e agente",
  ocultarRotulo = false,
  className,
}: {
  filas: OpcaoFila[];
  valor: string;
  aoEscolher?: (valor: string) => void;
  name?: string;
  /** Texto do valor atual quando ele não está na lista (ex.: agente fora da fila). */
  rotuloAtual?: string;
  disabled?: boolean;
  rotulo?: string;
  ocultarRotulo?: boolean;
  className?: string;
}) {
  const opcoes = useMemo<OpcaoFlutuante[]>(
    () =>
      filas.flatMap((f) => [
        { valor: `fila:${f.id}`, rotulo: f.nome }, // só o nome da fila (pedido do usuário, D-128)
        ...[...f.agentes]
          .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"))
          .map((a) => ({ valor: `pessoa:${f.id}:${a.id}`, rotulo: a.nome, detalhe: f.nome, busca: f.nome, pai: `fila:${f.id}` })),
      ]),
    [filas],
  );
  return (
    <SelecaoFlutuante
      rotulo={rotulo}
      name={name}
      opcoes={opcoes}
      valor={valor}
      aoEscolher={(v) => aoEscolher?.(v)}
      rotuloAtual={rotuloAtual}
      disabled={disabled}
      ocultarRotulo={ocultarRotulo}
      className={className}
      placeholder="Procurar fila ou agente"
      maximo={500}
    />
  );
}
