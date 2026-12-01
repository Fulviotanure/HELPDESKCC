"use client";
import { useActionState, useState } from "react";
import { type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import { NOTA_BAIXA_MAX } from "@/modulos/chamados/regras";

type AcaoComDados = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const area =
  "block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm text-texto placeholder:text-texto-desabilitado focus:outline-2 focus:outline-foco";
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
export function DecisaoSolucao({ aprovar, recusar }: { aprovar: AcaoComDados; recusar: AcaoComDados }) {
  const [modo, setModo] = useState<"escolha" | "aprovar" | "recusar">("escolha");
  const [estadoAprovar, enviarAprovar, aprovando] = useActionState(aprovar, {});
  const [estadoRecusar, enviarRecusar, enviandoRecusa] = useActionState(recusar, {});
  const [nota, setNota] = useState<number | null>(estadoAprovar.valores?.nota ? Number(estadoAprovar.valores.nota) : null);
  const ocupado = aprovando || enviandoRecusa;
  const notaBaixa = nota !== null && nota <= NOTA_BAIXA_MAX;

  return (
    <section className="space-y-3 rounded-cartao border border-sucesso bg-superficie p-4">
      <h2 className="text-base font-semibold">A equipe marcou este chamado como resolvido</h2>
      <p className="text-sm text-texto-secundario">Confira a solução. Se estiver tudo certo, aprove para encerrar; se não, conte o que ainda falta.</p>
      <MensagemEstado estado={estadoAprovar} />
      <MensagemEstado estado={estadoRecusar} />
      {modo === "escolha" && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={ocupado} onClick={() => setModo("aprovar")} className={`${botao} bg-sucesso text-primaria-texto hover:opacity-90`}>
            Aprovar solução e encerrar
          </button>
          <button type="button" disabled={ocupado} onClick={() => setModo("recusar")} className={`${botao} border border-borda hover:bg-selecao`}>
            Não resolvido
          </button>
        </div>
      )}
      {modo === "aprovar" && (
        <form action={enviarAprovar} className="space-y-3">
          <fieldset>
            <legend className="text-sm font-medium">De 0 a 10, que nota você dá ao atendimento do Conciliador?</legend>
            <div className="mt-2 flex flex-wrap gap-1">
              {Array.from({ length: 11 }, (_, n) => (
                <label key={n} className="cursor-pointer">
                  <input type="radio" name="nota" value={n} required checked={nota === n} onChange={() => setNota(n)} className="peer sr-only" />
                  <span className="flex h-9 w-9 items-center justify-center rounded-campo border border-borda-forte text-sm peer-checked:border-primaria peer-checked:bg-primaria peer-checked:text-primaria-texto peer-focus-visible:outline-2 peer-focus-visible:outline-foco hover:bg-selecao">
                    {n}
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-1 flex max-w-[30rem] justify-between text-xs text-texto-secundario">
              <span>Nada satisfeito</span>
              <span>Muito satisfeito</span>
            </div>
          </fieldset>
          <label className="block text-sm font-medium">
            Comentário de fechamento {notaBaixa ? "(obrigatório para notas até 6)" : "(opcional)"}
            <textarea
              name="comentario"
              rows={3}
              required={notaBaixa}
              maxLength={20000}
              defaultValue={estadoAprovar.valores?.comentario}
              placeholder={notaBaixa ? "Conte o que poderia ter sido melhor…" : "Quer deixar algum comentário?"}
              className={`${area} mt-1`}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={ocupado || nota === null} className={`${botao} bg-sucesso text-primaria-texto hover:opacity-90`}>
              {aprovando ? "Encerrando…" : "Avaliar e encerrar"}
            </button>
            <button type="button" disabled={ocupado} onClick={() => setModo("escolha")} className={`${botao} border border-borda hover:bg-selecao`}>
              Voltar
            </button>
          </div>
        </form>
      )}
      {modo === "recusar" && (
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
            <button type="button" disabled={ocupado} onClick={() => setModo("escolha")} className={`${botao} border border-borda hover:bg-selecao`}>
              Voltar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
