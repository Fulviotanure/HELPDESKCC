import { describe, expect, it } from "vitest";
import { HTML_MAX, htmlParaTexto, limparHtml, prepararMensagem } from "./texto-rico";

describe("texto formatado (D-052)", () => {
  it("mantém a formatação da barra de ferramentas", () => {
    const html = "<p><strong>Oi</strong> <em>tudo</em> <u>bem</u>?</p><ul><li>um</li></ul><ol><li>dois</li></ol><blockquote><p>citação</p></blockquote>";
    expect(limparHtml(html)).toBe(html);
  });

  it("remove script, eventos, estilos, imagens e iframes", () => {
    const sujo = '<p onclick="x()" style="color:red">a<script>alert(1)</script><img src=x onerror=alert(1)><iframe src="//mal"></iframe></p><style>p{}</style>';
    expect(limparHtml(sujo)).toBe("<p>a</p>");
  });

  it("links: só http, https e mailto; sempre em nova aba sem repassar a origem", () => {
    expect(limparHtml('<a href="javascript:alert(1)">x</a>')).toBe("x");
    expect(limparHtml('<a href="data:text/html,oi">x</a>')).toBe("x");
    expect(limparHtml('<a href="https://exemplo.com" onclick="x">site</a>')).toBe('<a href="https://exemplo.com" target="_blank" rel="noopener noreferrer nofollow">site</a>');
  });

  it("texto puro: blocos viram linhas, listas ganham traço, entidades voltam a ser caracteres", () => {
    expect(htmlParaTexto("<p>Olá &amp; até</p><ul><li>um</li><li>dois</li></ul><p>a<br>b</p>")).toBe("Olá & até\n- um\n- dois\na\nb");
  });

  it("prepara a mensagem: texto puro passa como antes; HTML vazio ou só espaços é recusado", () => {
    expect(prepararMensagem("  oi  ")).toEqual({ texto: "oi", html: null });
    expect(prepararMensagem({ html: "<p><strong>oi</strong></p>" })).toEqual({ texto: "oi", html: "<p><strong>oi</strong></p>" });
    expect(prepararMensagem({ html: "<p></p><p> </p>" })).toBeNull();
    expect(prepararMensagem({ html: "<script>alert(1)</script>" })).toBeNull();
    expect(prepararMensagem({ html: `<p>${"a".repeat(HTML_MAX)}</p>` })).toBeNull();
    expect(prepararMensagem({ html: 123 } as never)).toBeNull();
  });
});
