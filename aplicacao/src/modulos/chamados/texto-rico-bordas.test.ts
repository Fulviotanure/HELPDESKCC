// Testador independente (24/11/2026): bordas da limpeza de HTML das mensagens (D-052, especificação 04, seção 5.3).
import { describe, expect, it } from "vitest";
import { htmlParaTexto, limparHtml, prepararMensagem } from "./texto-rico";

describe("limparHtml: tentativas de burlar a lista fechada", () => {
  it("links com esquema disfarçado (maiúsculas, espaços, entidades, protocolo relativo) perdem o link", () => {
    for (const href of ["JaVaScRiPt:alert(1)", "  javascript:alert(1)", "java&#x09;script:alert(1)", "&#106;avascript:alert(1)", "//mal.exemplo/x", "vbscript:x", "data:image/svg+xml,<svg/onload=alert(1)>"]) {
      const limpo = limparHtml(`<a href="${href}">clique</a>`);
      expect(limpo, href).not.toMatch(/<a\b/i);
      expect(limpo, href).toContain("clique");
    }
  });

  it("mailto é aceito e ganha nova aba; target e rel enviados pelo navegador são trocados", () => {
    expect(limparHtml('<a href="mailto:suporte@exemplo.com" target="_self" rel="opener">e-mail</a>')).toBe(
      '<a href="mailto:suporte@exemplo.com" target="_blank" rel="noopener noreferrer nofollow">e-mail</a>',
    );
  });

  it("atributos perigosos em marcações permitidas somem", () => {
    expect(limparHtml('<p style="background:url(javascript:x)" class="x" id="y">a</p>')).toBe("<p>a</p>");
    expect(limparHtml('<blockquote cite="javascript:x" onmouseover="x()">b</blockquote>')).toBe("<blockquote>b</blockquote>");
    expect(limparHtml('<a href="https://exemplo.com" style="position:fixed" data-x="1">c</a>')).toBe(
      '<a href="https://exemplo.com" target="_blank" rel="noopener noreferrer nofollow">c</a>',
    );
  });

  it("marcações fora da lista: svg, math, form, object, embed, base, meta e link somem", () => {
    const sujo =
      '<svg><script>alert(1)</script></svg><math><mi>x</mi></math><form action="https://mal"><input value="senha"></form><object data="x"></object><embed src="x"><base href="https://mal"><meta http-equiv="refresh" content="0;url=https://mal"><link rel="stylesheet" href="x"><p>ok</p>';
    const limpo = limparHtml(sujo);
    expect(limpo).not.toMatch(/<(svg|script|math|form|input|object|embed|base|meta|link)\b/i);
    expect(limpo).toContain("<p>ok</p>");
  });

  it("limpar duas vezes dá o mesmo resultado (gravação + exibição)", () => {
    const sujo = '<p><b>a</b><i>b</i><a href="https://exemplo.com">c</a><img src=x onerror=alert(1)></p><h1>t</h1>';
    const uma = limparHtml(sujo);
    expect(limparHtml(uma)).toBe(uma);
    expect(uma).toBe('<p><strong>a</strong><em>b</em><a href="https://exemplo.com" target="_blank" rel="noopener noreferrer nofollow">c</a></p><p>t</p>');
  });

  it("texto que parece marcação continua texto (escapado no HTML, literal no texto puro)", () => {
    const r = prepararMensagem({ html: "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>" });
    expect(r?.html).toBe("<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
    expect(r?.texto).toBe("<script>alert(1)</script>");
    expect(htmlParaTexto("<p>&amp;lt;b&amp;gt;</p>")).toBe("&lt;b&gt;");
  });
});
