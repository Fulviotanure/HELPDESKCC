"use client";
import { useEffect } from "react";
import { garantirDonoDoArmazenamento } from "@/lib/armazenamento-local";

/** Na entrada do atendimento: o que outra pessoa deixou guardado neste navegador é apagado (auditoria, M2). */
export function DonoDoArmazenamento({ pessoaId }: { pessoaId: string }) {
  useEffect(() => {
    garantirDonoDoArmazenamento(pessoaId);
  }, [pessoaId]);
  return null;
}
