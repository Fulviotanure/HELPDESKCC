"use client";
import { useActionState, useState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const area = "block w-full rounded-campo border px-3 py-2 text-sm text-texto placeholder:text-texto-desabilitado focus:outline-2 focus:outline-foco";
const botao = "rounded-campo px-4 py-2 text-sm font-semibold disabled:opacity-60";

/**
 * Editor com duas abas (documentação central 6.2): Resposta pública (vai ao cliente; e-mail na Etapa 4) e Nota
 * interna (amarela, com cadeado; nunca chega ao cliente). Fechado/cancelado só aceita nota.
 */
export function EditorResposta({
  acaoResponder,
  acaoNota,
  versao,
  encerrado,
}: {
  acaoResponder: Acao;
  acaoNota: Acao;
  versao: number;
  encerrado: boolean;
}) {
  const [aba, setAba] = useState<"publica" | "nota">(encerrado ? "nota" : "publica");
  // Contador de envios com sucesso: troca a chave do formulário e limpa o texto.
  const [enviados, setEnviados] = useState(0);
  const limparSeOk = (acao: Acao): Acao => async (estado, dados) => {
    const r = await acao(estado, dados);
    if (r.ok) setEnviados((n) => n + 1);
    return r;
  };
  const [estadoResposta, responder, respondendo] = useActionState(limparSeOk(acaoResponder), {});
  const [estadoNota, anotar, anotando] = useActionState(limparSeOk(acaoNota), {});

  return (
    <section className="rounded-cartao border border-borda bg-superficie">
      <div role="tablist" className="flex border-b border-borda">
        <button
          type="button"
          role="tab"
          aria-selected={aba === "publica"}
          disabled={encerrado}
          onClick={() => setAba("publica")}
          className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold disabled:opacity-50 ${aba === "publica" ? "border-primaria" : "border-transparent text-texto-secundario"}`}
        >
          Resposta pública
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === "nota"}
          onClick={() => setAba("nota")}
          className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${aba === "nota" ? "border-nota-borda" : "border-transparent text-texto-secundario"}`}
        >
          <span aria-hidden="true">🔒 </span>Nota interna
        </button>
      </div>

      {aba === "publica" ? (
        <form action={responder} className="space-y-3 p-4" key={`r-${versao}-${enviados}`}>
          <MensagemEstado estado={estadoResposta} />
          <input type="hidden" name="versao" value={versao} />
          <label className="block text-sm font-medium">
            <span className="sr-only">Resposta ao cliente</span>
            <textarea name="texto" rows={5} required maxLength={20000} defaultValue={estadoResposta.valores?.texto} placeholder="Escreva a resposta ao cliente…" className={`${area} border-borda bg-superficie`} />
          </label>
          <p className="text-xs text-texto-secundario">Fica registrada na conversa do cliente. O envio por e-mail chega na Etapa 4.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="acao" value="RESPONDER" disabled={respondendo} className={`${botao} bg-primaria text-primaria-texto hover:bg-primaria-hover`}>
              Responder
            </button>
            <button type="submit" name="acao" value="AGUARDAR_CLIENTE" disabled={respondendo} className={`${botao} border border-borda hover:bg-selecao`}>
              Responder e aguardar cliente
            </button>
            <button type="submit" name="acao" value="RESOLVER" disabled={respondendo} className={`${botao} border border-sucesso text-sucesso hover:bg-selecao`}>
              Responder e resolver
            </button>
          </div>
        </form>
      ) : (
        <form action={anotar} className="space-y-3 bg-nota-fundo p-4" key={`n-${enviados}`}>
          <MensagemEstado estado={estadoNota} />
          <label className="block text-sm font-medium">
            <span className="sr-only">Nota interna</span>
            <textarea name="texto" rows={4} required maxLength={20000} defaultValue={estadoNota.valores?.texto} placeholder="Só a equipe vê esta nota." className={`${area} border-nota-borda bg-superficie`} />
          </label>
          <button type="submit" disabled={anotando} className={`${botao} border border-nota-borda hover:bg-selecao`}>
            Salvar nota interna
          </button>
        </form>
      )}
    </section>
  );
}
