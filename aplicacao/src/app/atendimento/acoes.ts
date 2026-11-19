"use server";
import { refresh } from "next/cache";
import { exigirArea } from "@/modulos/acesso/sessao";
import { escolherFila } from "@/modulos/chamados/filas";

/** Seletor de fila do menu lateral (D-038). O servidor confere que a fila é visível para o perfil. */
export async function acaoEscolherFila(valor: string): Promise<void> {
  const pessoa = await exigirArea("atendimento");
  await escolherFila(pessoa, valor);
  refresh();
}
