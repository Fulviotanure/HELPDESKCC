"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const LADO = 256;

/** Reduz e corta a imagem escolhida para um quadrado de 256 px (JPEG): a foto fica leve e centralizada. */
async function prepararImagem(arquivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo);
  const lado = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = LADO;
  canvas.height = LADO;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("sem canvas");
  ctx.drawImage(bitmap, (bitmap.width - lado) / 2, (bitmap.height - lado) / 2, lado, lado, 0, 0, LADO, LADO);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("sem imagem"))), "image/jpeg", 0.88));
}

/**
 * Trocar e remover a foto do perfil (D-069). O navegador reduz a imagem antes de enviar; o servidor confere de novo
 * o tipo e o tamanho pelos bytes (nada do que vem do navegador é aceito sem conferir).
 */
export function FormFoto({ acaoEnviar, acaoRemover, temFoto }: { acaoEnviar: Acao; acaoRemover: () => Promise<EstadoFormulario>; temFoto: boolean }) {
  const [estado, enviar] = useActionState(acaoEnviar, {});
  const [estadoRemocao, remover, removendo] = useActionState(async () => acaoRemover(), {});
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [enviando, iniciar] = useTransition();
  const campo = useRef<HTMLInputElement>(null);

  const aoEscolher = async (arquivo: File | undefined) => {
    setErroLocal(null);
    if (!arquivo) return;
    setPreparando(true);
    try {
      const imagem = await prepararImagem(arquivo);
      const dados = new FormData();
      dados.set("foto", new File([imagem], "foto.jpg", { type: "image/jpeg" }));
      iniciar(() => enviar(dados));
    } catch {
      setErroLocal("Não foi possível ler essa imagem. Tente outra (JPEG, PNG ou WebP).");
    } finally {
      setPreparando(false);
      if (campo.current) campo.current.value = "";
    }
  };

  const ocupado = enviando || removendo || preparando;
  return (
    <div className="space-y-3">
      <MensagemEstado estado={estado} />
      <MensagemEstado estado={estadoRemocao} />
      {erroLocal && (
        <p role="alert" className="rounded-campo border border-erro px-3 py-2 text-sm text-erro">
          {erroLocal}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <label
          className={`inline-flex min-h-10 cursor-pointer items-center rounded-campo bg-primaria px-4 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover has-focus-visible:outline-2 has-focus-visible:outline-foco ${
            ocupado ? "pointer-events-none opacity-60" : ""
          }`}
        >
          {preparando || enviando ? "Enviando…" : temFoto ? "Trocar foto" : "Escolher foto"}
          <input
            ref={campo}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={ocupado}
            onChange={(e) => void aoEscolher(e.currentTarget.files?.[0])}
          />
        </label>
        {temFoto && (
          <form action={remover}>
            <button
              type="submit"
              disabled={ocupado}
              className="min-h-10 rounded-campo border border-borda-forte bg-superficie px-4 text-sm font-semibold text-texto hover:bg-hover-linha disabled:opacity-60"
            >
              Remover foto
            </button>
          </form>
        )}
      </div>
      <p className="text-xs text-texto-secundario">JPEG, PNG ou WebP. A imagem é cortada em quadrado e reduzida antes de enviar.</p>
    </div>
  );
}
