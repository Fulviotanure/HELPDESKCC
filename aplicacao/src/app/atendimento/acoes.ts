"use server";
import { refresh } from "next/cache";
import { exigirArea } from "@/modulos/acesso/sessao";
import { escolherFila } from "@/modulos/chamados/filas";

/**
 * Seletor de cargo do menu da pessoa e de fila da lista (D-038, D-078): o valor é uma fila, e o servidor confere que ela é
 * visível para o perfil (D-088: a opção Ver como cliente saiu).
 */
export async function acaoEscolherFila(valor: string): Promise<void> {
  const pessoa = await exigirArea("atendimento");
  await escolherFila(pessoa, valor);
  refresh();
}
