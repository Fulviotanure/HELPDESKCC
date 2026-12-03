import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Tokens de cor (D-019, D-083): lê `globals.css` e confere o contraste dos pares usados na interface (WCAG 2.1) e se a tabela de
 * `04_identidade_visual.md` bate com o CSS. Só existe o tema claro: um valor por token.
 */
type Cor = { r: number; g: number; b: number; a: number };

const CSS = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
const DOC = readFileSync(new URL("../../../documentacao/04_identidade_visual.md", import.meta.url), "utf8");

function lerTokens(): Map<string, string> {
  const inicio = CSS.indexOf(":root {");
  const fim = CSS.indexOf("\n}\n", inicio);
  const bloco = CSS.slice(inicio, fim);
  const tokens = new Map<string, string>();
  for (const m of bloco.matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)) tokens.set(m[1], m[2].trim());
  return tokens;
}
const TOKENS = lerTokens();

function cor(valor: string): Cor {
  const v = valor.trim().toLowerCase();
  if (v === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /^#([0-9a-f]{6})$/.exec(v);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgb = /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+))?\s*\)$/.exec(v);
  if (rgb) return { r: +rgb[1], g: +rgb[2], b: +rgb[3], a: rgb[4] === undefined ? 1 : +rgb[4] };
  throw new Error(`cor não reconhecida: ${valor}`);
}

function token(nome: string): Cor {
  const valor = TOKENS.get(nome);
  if (valor === undefined) throw new Error(`token --${nome} não existe em globals.css`);
  return cor(valor);
}

/** Cor translúcida vira opaca sobre o fundo (como o navegador pinta). */
function sobre(frente: Cor, fundo: Cor): Cor {
  const a = frente.a;
  return { r: frente.r * a + fundo.r * (1 - a), g: frente.g * a + fundo.g * (1 - a), b: frente.b * a + fundo.b * (1 - a), a: 1 };
}

function luminancia({ r, g, b }: Cor): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function razao(a: Cor, b: Cor): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/** [rótulo, texto, fundo, mínimo]. Texto normal pede 4,5:1; borda e ícone de interface pedem 3:1. Translúcido: sobre `superficie`. */
const PARES: Array<[string, string, string, number]> = [
  ["texto / fundo", "texto", "fundo", 4.5],
  ["texto / superficie", "texto", "superficie", 4.5],
  ["texto / superficie-elevada", "texto", "superficie-elevada", 4.5],
  ["texto-secundario / superficie", "texto-secundario", "superficie", 4.5],
  ["texto-secundario / fundo", "texto-secundario", "fundo", 4.5],
  ["texto-secundario / superficie-elevada", "texto-secundario", "superficie-elevada", 4.5],
  ["primaria-texto / primaria", "primaria-texto", "primaria", 4.5],
  ["primaria-texto / primaria-hover", "primaria-texto", "primaria-hover", 4.5],
  ["primaria / superficie (botão)", "primaria", "superficie", 3],
  ["destaque-texto / destaque", "destaque-texto", "destaque", 4.5],
  ["destaque-texto / destaque-hover", "destaque-texto", "destaque-hover", 4.5],
  ["link / superficie", "link", "superficie", 4.5],
  ["link / selecao", "link", "selecao", 4.5],
  ["texto / selecao", "texto", "selecao", 4.5],
  ["texto-secundario / selecao", "texto-secundario", "selecao", 4.5],
  ["texto / bolha-agente", "texto", "bolha-agente", 4.5],
  ["link / bolha-agente", "link", "bolha-agente", 4.5],
  ["texto / hover-linha", "texto", "hover-linha", 4.5],
  ["texto-secundario / hover-linha", "texto-secundario", "hover-linha", 4.5],
  ["borda-forte / superficie", "borda-forte", "superficie", 3],
  ["borda-forte / fundo", "borda-forte", "fundo", 3],
  ["foco / superficie", "foco", "superficie", 3],
  ["foco / fundo", "foco", "fundo", 3],
  ["sucesso / superficie", "sucesso", "superficie", 4.5],
  ["aviso / superficie", "aviso", "superficie", 4.5],
  ["erro / superficie", "erro", "superficie", 4.5],
  ["info / superficie", "info", "superficie", 4.5],
  ["erro-texto / erro", "erro-texto", "erro", 4.5],
  ["erro / urgente-fundo", "erro", "urgente-fundo", 4.5],
  ["texto / urgente-fundo", "texto", "urgente-fundo", 4.5],
  ["texto-secundario / urgente-fundo", "texto-secundario", "urgente-fundo", 4.5],
  ["texto-secundario / urgente-hover", "texto-secundario", "urgente-hover", 4.5],
  ["nota-texto / nota-fundo", "nota-texto", "nota-fundo", 4.5],
  ["st-novo-fg / st-novo-bg", "st-novo-fg", "st-novo-bg", 4.5],
  ["st-atendimento-fg / st-atendimento-bg", "st-atendimento-fg", "st-atendimento-bg", 4.5],
  ["st-cliente-fg / st-cliente-bg", "st-cliente-fg", "st-cliente-bg", 4.5],
  ["st-resolvido-fg / st-resolvido-bg", "st-resolvido-fg", "st-resolvido-bg", 4.5],
  ["st-fechado-fg / st-fechado-bg", "st-fechado-fg", "st-fechado-bg", 4.5],
  ["barra-texto / superficie-marca", "barra-texto", "superficie-marca", 4.5],
  ["barra-suave / superficie-marca", "barra-suave", "superficie-marca", 4.5],
  ["primaria-texto / superficie-marca", "primaria-texto", "superficie-marca", 4.5],
];

describe("identidade visual – contraste (só tema claro, D-083)", () => {
  it.each(PARES)("%s", (_rotulo, texto, fundo, minimo) => {
    const base = token("superficie");
    const f = sobre(token(fundo), base);
    const t = sobre(token(texto), f);
    expect(razao(t, f), `${texto} sobre ${fundo}`).toBeGreaterThanOrEqual(minimo);
  });
});

describe("identidade visual – tema único e documentação", () => {
  it("não sobrou modo escuro no CSS: nada de light-dark, color-scheme escuro nem data-tema", () => {
    expect(CSS).not.toMatch(/light-dark\(/);
    expect(CSS).not.toMatch(/color-scheme:\s*(light dark|dark)/);
    expect(CSS).not.toMatch(/data-tema/);
    expect(CSS).not.toMatch(/prefers-color-scheme/);
    expect(CSS).toMatch(/color-scheme:\s*light;/);
  });

  it("a marca é índigo e verde", () => {
    expect(token("primaria")).toMatchObject({ r: 0x2b, g: 0x11, b: 0x7c });
    expect(token("superficie-marca")).toMatchObject({ r: 0x2b, g: 0x11, b: 0x7c });
    expect(token("destaque")).toMatchObject({ r: 0x28, g: 0xdb, b: 0x89 });
  });

  it("a tabela de tokens da documentação bate com o globals.css (linhas de um token e uma cor)", () => {
    const divergentes: string[] = [];
    let conferidas = 0;
    for (const m of DOC.matchAll(/^\| `--([a-z0-9-]+)` \| `(#[0-9A-Fa-f]{6})` \|/gm)) {
      conferidas++;
      const valor = TOKENS.get(m[1]);
      if (valor === undefined) divergentes.push(`--${m[1]} não existe no CSS`);
      else if (valor.toLowerCase() !== m[2].toLowerCase()) divergentes.push(`--${m[1]}: doc ${m[2]}, css ${valor}`);
    }
    expect(conferidas).toBeGreaterThan(15);
    expect(divergentes).toEqual([]);
  });
});
