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
