/**
 * Texto formatado das mensagens (D-052, especificação 04, seção 5.3). O editor do navegador manda HTML; aqui ele é
 * limpo contra uma lista fechada de marcações (sem script, estilo nem evento) antes de gravar, e de novo ao exibir.
 * Imagem só a da própria conversa (D-124): endereço /atendimento/imagens/<id>, largura em px e texto alternativo. Junto vai a versão em texto puro (`texto`), que continua sendo a usada em buscas, e-mails e telas antigas.
 */
import sanitizeHtml from "sanitize-html";
import { enderecoDaImagemNoPortal, idDaImagem, larguraValida } from "./imagens-regras";
import { LIMITES, normalizarTexto } from "./regras";

/** Só o que a barra de ferramentas produz (negrito, itálico, sublinhado, listas, citação, link, código, imagem). */
const TAGS = ["p", "br", "strong", "em", "u", "s", "ul", "ol", "li", "blockquote", "a", "code", "pre", "img"];
const ALT_MAX = 200;

/**
 * D-124: imagem só com endereço de imagem da conversa; qualquer outro (externo, data:, javascript:) some. Ficam só a
 * largura válida (16 a 2400, sem unidade) e o texto alternativo; altura, estilo, classe e o resto são descartados.
 */
function imagem(attribs: sanitizeHtml.Attributes): sanitizeHtml.Tag {
  const id = idDaImagem(attribs.src);
  if (!id) return { tagName: "span", attribs: {} };
  const largura = larguraValida(attribs.width);
  const alt = (attribs.alt ?? "").trim().slice(0, ALT_MAX);
  return {
    tagName: "img",
    attribs: { src: `/atendimento/imagens/${id}`, ...(largura ? { width: String(largura) } : {}), ...(alt ? { alt } : {}) },
  };
}
export const HTML_MAX = 100_000;

const OPCOES: sanitizeHtml.IOptions = {
  allowedTags: TAGS,
  allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "width", "alt"] },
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
    img: (_tag, attribs) => imagem(attribs),
  },
};

/** Portal: o endereço da imagem passa para a rota do portal, que confere se o cliente pode vê-la (D-124). */
const OPCOES_PORTAL: sanitizeHtml.IOptions = {
  ...OPCOES,
  transformTags: {
    ...OPCOES.transformTags,
    img: (_tag, attribs) => {
      const t = imagem(attribs);
      const id = idDaImagem(t.attribs.src);
      return id ? { ...t, attribs: { ...t.attribs, src: enderecoDaImagemNoPortal(id) } } : t;
    },
  },
};

export function limparHtml(html: string, area: "atendimento" | "portal" = "atendimento"): string {
  // O editor sempre deixa um parágrafo vazio depois de uma imagem (D-124): os vazios do fim não viram espaço na conversa.
  return sanitizeHtml(html, area === "portal" ? OPCOES_PORTAL : OPCOES)
    .trim()
    .replace(/(<p>(\s|<br \/>)*<\/p>)+$/, "");
}

const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#x27;": "'", "&nbsp;": " " };

/** Versão em texto puro: blocos viram quebras de linha, itens de lista ganham "- ". */
export function htmlParaTexto(html: string): string {
  const comQuebras = html
    .replace(/<img\b[^>]*>/gi, "[imagem]")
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
