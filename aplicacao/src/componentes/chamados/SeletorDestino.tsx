import type { SelectHTMLAttributes } from "react";

export interface OpcaoFila {
  id: string;
  nome: string;
  agentes: { id: string; nome: string }[];
}

/** Valor do seletor: "fila:<equipeId>" ou "pessoa:<equipeId>:<pessoaId>". */
export function lerDestino(valor: string): { equipeId: string; responsavelId: string | null } | null {
  const [tipo, equipeId, pessoaId] = valor.split(":");
  if (tipo === "fila" && equipeId) return { equipeId, responsavelId: null };
  if (tipo === "pessoa" && equipeId && pessoaId) return { equipeId, responsavelId: pessoaId };
  return null;
}

/**
 * Seletor de destino (D-038): para cada fila, a opção "toda a fila" (vai para Novos dela) e os agentes membros
 * (vai para o atendimento da pessoa). Quem está em duas filas aparece nas duas.
 */
export function SeletorDestino({ filas, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { filas: OpcaoFila[] }) {
  return (
    <select {...props}>
      <option value="" disabled>
        Escolha a fila ou a pessoa…
      </option>
      {filas.map((f) => (
        <optgroup key={f.id} label={f.nome}>
          <option value={`fila:${f.id}`}>{f.nome} — toda a fila (Novos)</option>
          {f.agentes.map((a) => (
            <option key={`${f.id}-${a.id}`} value={`pessoa:${f.id}:${a.id}`}>
              {a.nome}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
