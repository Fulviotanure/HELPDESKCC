/**
 * Texto formatado das mensagens (D-052, especificação 04, seção 5.3). O editor do navegador manda HTML; aqui ele é
 * limpo contra uma lista fechada de marcações (sem script, estilo, evento nem imagem) antes de gravar, e de novo ao
 * exibir. Junto vai a versão em texto puro (`texto`), que continua sendo a usada em buscas, e-mails e telas antigas.
 */
import sanitizeHtml from "sanitize-html";
import { LIMITES, normalizarTexto } from "./regras";

/** Só o que a barra de ferramentas produz (negrito, itálico, sublinhado, listas, citação, link, código). */
const TAGS = ["p", "br", "strong", "em", "u", "s", "ul", "ol", "li", "blockquote", "a", "code", "pre"];
export const HTML_MAX = 100_000;

const OPCOES: sanitizeHtml.IOptions = {
  allowedTags: TAGS,
  allowedAttributes: { a: ["href", "target", "rel"] },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    b: "strong",
    i: "em",
    h1: "p",
    h2: "p",
    h3: "p",
    div: "p",
    // Todo link abre em outra aba e não passa a página de origem. Endereço de outro tipo (javascript:, data:...)
    // vira "span", que não está na lista: some a marcação e fica o texto.
    a: (_tag, attribs): sanitizeHtml.Tag =>
      /^(https?:|mailto:)/i.test((attribs.href ?? "").trim())
        ? { tagName: "a", attribs: { href: attribs.href.trim(), target: "_blank", rel: "noopener noreferrer nofollow" } }
        : { tagName: "span", attribs: {} },
  },
};

export function limparHtml(html: string): string {
  return sanitizeHtml(html, OPCOES).trim();
}

const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#x27;": "'", "&nbsp;": " " };

/** Versão em texto puro: blocos viram quebras de linha, itens de lista ganham "- ". */
export function htmlParaTexto(html: string): string {
  const comQuebras = html
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|blockquote|pre)>/gi, "\n");
  const semTags = sanitizeHtml(comQuebras, { allowedTags: [], allowedAttributes: {} });
  return semTags
    .replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (e) => ENTIDADES[e] ?? e)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Mensagem como chega da tela: texto puro (formulários antigos, portal, testes) ou HTML do editor. */
export type ConteudoMensagem = string | { html: string };

/**
 * Valida e prepara para gravar: `texto` (sempre) e `html` (só quando veio do editor). Vazio ou longo demais → null,
 * e quem chama mostra a mensagem de erro própria.
 */
export function prepararMensagem(conteudo: ConteudoMensagem): { texto: string; html: string | null } | null {
  if (typeof conteudo === "string") {
    const texto = normalizarTexto(conteudo ?? "");
    return texto ? { texto, html: null } : null;
  }
  const bruto = typeof conteudo?.html === "string" ? conteudo.html : "";
  if (!bruto || bruto.length > HTML_MAX) return null;
  const html = limparHtml(bruto);
  const texto = normalizarTexto(htmlParaTexto(html));
  if (!texto || texto.length > LIMITES.mensagemMax) return null;
  return { texto, html };
}
