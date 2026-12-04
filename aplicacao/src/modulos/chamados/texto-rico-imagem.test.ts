// D-124: imagem dentro da conversa. A limpeza aceita só a imagem da própria conversa, com a largura válida.
import { describe, expect, it } from "vitest";
import { conferirImagem, idDaImagem, larguraValida } from "./imagens-regras";
import { htmlParaTexto, limparHtml, prepararMensagem } from "./texto-rico";

const ID = "0b9f1c2e-3d4a-4b5c-8d6e-7f8091a2b3c4";
const SRC = `/atendimento/imagens/${ID}`;

describe("limparHtml: imagens da conversa (D-124)", () => {
  it("mantém endereço, largura válida e texto alternativo", () => {
    expect(limparHtml(`<p>veja</p><img src="${SRC}" width="320" alt="tela do erro">`)).toBe(`<p>veja</p><img src="${SRC}" width="320" alt="tela do erro" />`);
  });

  it("descarta altura, estilo, classe, eventos e qualquer outro atributo", () => {
    const limpo = limparHtml(`<img src="${SRC}" width="300" height="200" style="width:9999px;position:fixed" class="x" onerror="alert(1)" title="t" data-x="1" srcset="https://mal/x.png 2x">`);
    expect(limpo).toBe(`<img src="${SRC}" width="300" />`);
  });

  it("largura inválida some (a imagem fica, no tamanho natural limitado pela tela)", () => {
    for (const w of ["15", "2401", "0", "-10", "300px", "50%", "1e3", "300.5", " ", "abc", "99999"]) {
      expect(limparHtml(`<img src="${SRC}" width="${w}">`), w).toBe(`<img src="${SRC}" />`);
    }
    expect(limparHtml(`<img src="${SRC}" width="16">`)).toContain('width="16"');
    expect(limparHtml(`<img src="${SRC}" width="2400">`)).toContain('width="2400"');
  });

  it("endereço que não é imagem da conversa: a imagem some inteira", () => {
    for (const src of [
      "https://exemplo.com/x.png",
      "//mal.exemplo/x.png",
      "data:image/png;base64,iVBORw0KGgo=",
      "javascript:alert(1)",
      `/atendimento/imagens/${ID}/../../perfil`,
      `/atendimento/imagens/${ID}?x=1`,
      "/atendimento/imagens/nao-e-uuid",
      `/portal/imagens/${ID}`,
      `https://outro.exemplo/atendimento/imagens/${ID}`,
    ]) {
      expect(limparHtml(`<p>a</p><img src="${src}" width="100">`), src).toBe("<p>a</p>");
    }
  });

  it("limpar duas vezes dá o mesmo resultado; maiúsculas no id viram minúsculas", () => {
    const uma = limparHtml(`<p><img src="${SRC.toUpperCase().replace("/ATENDIMENTO/IMAGENS/", "/atendimento/imagens/")}" width="200"></p>`);
    expect(uma).toBe(`<p><img src="${SRC}" width="200" /></p>`);
    expect(limparHtml(uma)).toBe(uma);
  });

  it("texto alternativo longo é cortado em 200 caracteres e continua escapado", () => {
    const limpo = limparHtml(`<img src="${SRC}" alt="${"a".repeat(300)}">`);
    expect(limpo).toBe(`<img src="${SRC}" alt="${"a".repeat(200)}" />`);
    expect(limparHtml(`<img src="${SRC}" alt='"><script>x</script>'>`)).toBe(`<img src="${SRC}" alt="&quot;&gt;&lt;script&gt;x&lt;/script&gt;" />`);
  });

  it("parágrafos vazios no fim (o editor deixa um depois da imagem) somem", () => {
    expect(limparHtml(`<img src="${SRC}" width="340" height="170"><p></p>`)).toBe(`<img src="${SRC}" width="340" />`);
    expect(limparHtml(`<p>a</p><p></p><p><br></p><p> </p>`)).toBe("<p>a</p>");
    expect(limparHtml(`<p></p><p>a</p>`)).toBe("<p></p><p>a</p>");
  });

  it("no portal o endereço passa para a rota do portal, com a mesma largura", () => {
    expect(limparHtml(`<img src="${SRC}" width="250">`, "portal")).toBe(`<img src="/portal/imagens/${ID}" width="250" />`);
    expect(limparHtml(`<img src="https://mal/x.png">`, "portal")).toBe("");
  });

  it("mensagem só com imagem é aceita; o texto puro diz [imagem]", () => {
    expect(prepararMensagem({ html: `<p><img src="${SRC}" width="200"></p>` })).toEqual({ texto: "[imagem]", html: `<p><img src="${SRC}" width="200" /></p>` });
    expect(htmlParaTexto(`<p>antes</p><img src="${SRC}"><p>depois</p>`)).toBe("antes\n[imagem]depois");
    expect(prepararMensagem({ html: '<p><img src="https://mal/x.png"></p>' })).toBeNull();
  });
});

describe("regras da imagem (D-124)", () => {
  it("id só de endereço exato da conversa", () => {
    expect(idDaImagem(SRC)).toBe(ID);
    expect(idDaImagem(` ${SRC} `)).toBe(ID);
    expect(idDaImagem(`${SRC}/x`)).toBeNull();
    expect(idDaImagem(undefined)).toBeNull();
  });

  it("largura: inteiro de 16 a 2400", () => {
    expect(larguraValida("640")).toBe(640);
    expect(larguraValida("0640")).toBe(640);
    expect(larguraValida("15")).toBeNull();
    expect(larguraValida("2401")).toBeNull();
    expect(larguraValida(undefined)).toBeNull();
  });

  const png = (largura: number, altura: number) => {
    const b = new Uint8Array(33);
    b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    new DataView(b.buffer).setUint32(16, largura);
    new DataView(b.buffer).setUint32(20, altura);
    return b;
  };

  it("confere tipo pelos bytes, lados até 2400 px e tamanho até 5 MB", () => {
    expect(conferirImagem(png(2400, 1200))).toEqual({ tipo: "image/png", largura: 2400, altura: 1200 });
    expect(conferirImagem(png(2401, 10))).toEqual({ erro: "A imagem passa de 2400 px de lado. Escolha uma menor." });
    expect(conferirImagem(png(0, 10))).toEqual({ erro: "Não foi possível ler essa imagem." });
    expect(conferirImagem(new Uint8Array(0))).toEqual({ erro: "Escolha uma imagem." });
    expect(conferirImagem(new TextEncoder().encode("<svg onload=alert(1)></svg>"))).toEqual({ erro: "Use uma imagem JPEG, PNG ou WebP." });
    const grande = new Uint8Array(5 * 1024 * 1024 + 1);
    grande.set(png(10, 10));
    expect(conferirImagem(grande)).toEqual({ erro: "A imagem passa de 5 MB. Escolha uma menor." });
  });
});
