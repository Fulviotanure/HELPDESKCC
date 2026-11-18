"use client";
import { type ReactNode, useState } from "react";

/** Abas simples: todo o conteúdo já vem do servidor; só alterna o que aparece. */
export function Abas({ abas }: { abas: { id: string; rotulo: string; conteudo: ReactNode }[] }) {
  const [atual, setAtual] = useState(abas[0]?.id);
  return (
    <div>
      <div role="tablist" className="flex flex-wrap gap-1 border-b border-borda">
        {abas.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={atual === a.id}
            onClick={() => setAtual(a.id)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${
              atual === a.id ? "border-primaria text-texto" : "border-transparent text-texto-secundario hover:text-texto"
            }`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      {abas.map((a) => (
        <div key={a.id} role="tabpanel" hidden={atual !== a.id} className="pt-6">
          {a.conteudo}
        </div>
      ))}
    </div>
  );
}
