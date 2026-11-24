"use client";
import { useActionState, useState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

type AcaoComDados = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
type AcaoSemDados = (estado: EstadoFormulario) => Promise<EstadoFormulario>;

const area =
  "block w-full rounded-campo border border-borda bg-superficie px-3 py-2 text-sm text-texto placeholder:text-texto-desabilitado focus:outline-2 focus:outline-foco";
const botao = "rounded-campo px-4 py-2 text-sm font-semibold disabled:opacity-60";

/** Nova mensagem do cliente na conversa. O botão fica desabilitado durante o envio. */
export function ResponderChamado({ acao }: { acao: AcaoComDados }) {
  const [enviados, setEnviados] = useState(0);
  const [estado, enviar, enviando] = useActionState<EstadoFormulario, FormData>(async (e, dados) => {
    const r = await acao(e, dados);
    if (r.ok) setEnviados((n) => n + 1);
    return r;
  }, {});
  return (
    <form action={enviar} key={enviados} className="space-y-3 rounded-cartao border border-borda bg-superficie p-4">
      <MensagemEstado estado={estado} />
      <label className="block text-sm font-medium">
        Sua mensagem
        <textarea
          name="texto"
          rows={4}
          required
          maxLength={20000}
          defaultValue={estado.valores?.texto}
          placeholder="Escreva aqui para a equipe de suporte…"
          className={`${area} mt-1`}
        />
      </label>
      <div className="flex justify-end">
        <button type="submit" disabled={enviando} className={`${botao} bg-primaria text-primaria-texto hover:bg-primaria-hover`}>
          {enviando ? "Enviando…" : "Enviar mensagem"}
        </button>
      </div>
    </form>
  );
}

/**
 * Em Resolvido, só para o solicitante: aprovar (encerra) ou "Não resolvido" (comentário obrigatório; reabre).
 * O servidor confere de novo papel e status.
 */
export function DecisaoSolucao({ aprovar, recusar }: { aprovar: AcaoSemDados; recusar: AcaoComDados }) {
  const [recusando, setRecusando] = useState(false);
  const [estadoAprovar, enviarAprovar, aprovando] = useActionState(aprovar, {});
  const [estadoRecusar, enviarRecusar, enviandoRecusa] = useActionState(recusar, {});
  const ocupado = aprovando || enviandoRecusa;

  return (
    <section className="space-y-3 rounded-cartao border border-sucesso bg-superficie p-4">
      <h2 className="text-base font-semibold">A equipe marcou este chamado como resolvido</h2>
      <p className="text-sm text-texto-secundario">Confira a solução. Se estiver tudo certo, aprove para encerrar; se não, conte o que ainda falta.</p>
      <MensagemEstado estado={estadoAprovar} />
      <MensagemEstado estado={estadoRecusar} />
      {!recusando ? (
        <div className="flex flex-wrap gap-2">
          <form action={enviarAprovar}>
            <button type="submit" disabled={ocupado} className={`${botao} bg-sucesso text-primaria-texto hover:opacity-90`}>
              {aprovando ? "Encerrando…" : "Aprovar solução e encerrar"}
            </button>
          </form>
          <button type="button" disabled={ocupado} onClick={() => setRecusando(true)} className={`${botao} border border-borda hover:bg-selecao`}>
            Não resolvido
          </button>
        </div>
      ) : (
        <form action={enviarRecusar} className="space-y-3">
          <label className="block text-sm font-medium">
            O que ainda não foi resolvido?
            <textarea
              name="comentario"
              rows={3}
              required
              maxLength={20000}
              defaultValue={estadoRecusar.valores?.comentario}
              className={`${area} mt-1`}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={ocupado} className={`${botao} bg-primaria text-primaria-texto hover:bg-primaria-hover`}>
              {enviandoRecusa ? "Enviando…" : "Enviar e reabrir"}
            </button>
            <button type="button" disabled={ocupado} onClick={() => setRecusando(false)} className={`${botao} border border-borda hover:bg-selecao`}>
              Voltar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
