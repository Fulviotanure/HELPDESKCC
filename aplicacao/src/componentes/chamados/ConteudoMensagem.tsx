import "server-only";
import { limparHtml } from "@/modulos/chamados/texto-rico";
import { AmpliarImagens } from "./AmpliarImagens";

/**
 * Corpo de uma mensagem: a versão formatada (limpa de novo aqui, além de na gravação) ou o texto puro com as quebras
 * de linha. Componente de servidor: o HTML nunca é montado no navegador a partir de dado não limpo (D-052). No portal,
 * as imagens da conversa saem pela rota do portal (D-124), que confere se o cliente pode vê-las. Clicar na imagem amplia (D-125).
 */
export function ConteudoMensagem({ texto, html, area = "atendimento" }: { texto: string | null; html?: string | null; area?: "atendimento" | "portal" }) {
  if (html) {
    const limpo = limparHtml(html, area);
    const corpo = <div className="conteudo-rico break-words text-sm" dangerouslySetInnerHTML={{ __html: limpo }} />;
    // D-125: com imagem, clicar amplia (componente do navegador só quando precisa).
    return limpo.includes("<img") ? <AmpliarImagens>{corpo}</AmpliarImagens> : corpo;
  }
  return <p className="whitespace-pre-wrap break-words text-sm">{texto}</p>;
}
