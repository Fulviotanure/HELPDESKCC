import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Tokens de cor (D-019, D-071): lê `globals.css` e confere, nos dois temas, o contraste dos pares usados na interface
 * (WCAG 2.1), a ausência de roxo no tema escuro (cansava a vista) e se a tabela de `04_identidade_visual.md` bate com o CSS.
 */
type Cor = { r: number; g: number; b: number; a: number };
type Tema = "claro" | "escuro";

const CSS = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
const DOC = readFileSync(new URL("../../../documentacao/04_identidade_visual.md", import.meta.url), "utf8");

/** Divide `light-dark(a, b)` na vírgula de fora; valor sem `light-dark` vale para os dois temas. */
function dividir(valor: string): [string, string] {
  const v = valor.trim();
  if (!v.startsWith("light-dark(")) return [v, v];
  const interno = v.slice("light-dark(".length, v.lastIndexOf(")"));
  let nivel = 0;
  for (let i = 0; i < interno.length; i++) {
    if (interno[i] === "(") nivel++;
    else if (interno[i] === ")") nivel--;
    else if (interno[i] === "," && nivel === 0) return [interno.slice(0, i).trim(), interno.slice(i + 1).trim()];
  }
  throw new Error(`light-dark inválido: ${valor}`);
}

function lerTokens(): Map<string, [string, string]> {
  const inicio = CSS.indexOf(":root {");
  const fim = CSS.indexOf("\n}\n", inicio);
  const bloco = CSS.slice(inicio, fim);
  const tokens = new Map<string, [string, string]>();
  for (const m of bloco.matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)) tokens.set(m[1], dividir(m[2]));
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

function token(nome: string, tema: Tema): Cor {
  const par = TOKENS.get(nome);
  if (!par) throw new Error(`token --${nome} não existe em globals.css`);
  return cor(par[tema === "claro" ? 0 : 1]);
}

/** Cor translúcida vira opaca sobre o fundo (como o navegador pinta o selo). */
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

function matiz({ r, g, b }: Cor): { h: number; s: number; l: number } {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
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

describe.each<Tema>(["claro", "escuro"])("identidade visual – contraste no tema %s", (tema) => {
  it.each(PARES)("%s", (_rotulo, texto, fundo, minimo) => {
    const base = token("superficie", tema);
    const f = sobre(token(fundo, tema), base);
    const t = sobre(token(texto, tema), f);
    expect(razao(t, f), `${texto} sobre ${fundo} (${tema})`).toBeGreaterThanOrEqual(minimo);
  });
});

describe("identidade visual – tema escuro (D-071)", () => {
  it("não usa roxo em nenhum token: o roxo cansava a vista no uso prolongado", () => {
    const roxos: string[] = [];
    for (const nome of TOKENS.keys()) {
      if (nome.startsWith("sombra")) continue; // sombra não é cor
      const c = token(nome, "escuro");
      if (c.a < 0.05) continue;
      const { h, s, l } = matiz(c);
      if (h >= 250 && h <= 320 && s >= 0.12 && l >= 0.06 && l <= 0.94) roxos.push(`--${nome} (${h.toFixed(0)}°, saturação ${(s * 100).toFixed(0)}%)`);
    }
    expect(roxos).toEqual([]);
  });

  it("texto principal sem brilho excessivo: entre 7:1 e 16:1 sobre o fundo (nem branco puro sobre preto)", () => {
    const r = razao(token("texto", "escuro"), token("fundo", "escuro"));
    expect(r).toBeGreaterThanOrEqual(7);
    expect(r).toBeLessThanOrEqual(16);
  });

  it("fundo e superfícies em degraus crescentes de claridade, sem preto puro", () => {
    const ordem = ["superficie-marca", "fundo", "superficie", "superficie-elevada"].map((n) => luminancia(token(n, "escuro")));
    expect(ordem).toEqual([...ordem].sort((a, b) => a - b));
    expect(luminancia(token("superficie-marca", "escuro"))).toBeGreaterThan(0.004);
  });
});

describe("identidade visual – marca e documentação", () => {
  it("a marca continua igual no tema claro: índigo e verde", () => {
    expect(token("primaria", "claro")).toMatchObject({ r: 0x2b, g: 0x11, b: 0x7c });
    expect(token("superficie-marca", "claro")).toMatchObject({ r: 0x2b, g: 0x11, b: 0x7c });
    expect(token("destaque", "claro")).toMatchObject({ r: 0x28, g: 0xdb, b: 0x89 });
    expect(token("destaque", "escuro")).toMatchObject({ r: 0x28, g: 0xdb, b: 0x89 });
  });

  it("a tabela de tokens da documentação bate com o globals.css (linhas de um token e duas cores)", () => {
    const divergentes: string[] = [];
    let conferidas = 0;
    for (const m of DOC.matchAll(/^\| `--([a-z0-9-]+)` \| `(#[0-9A-Fa-f]{6})` \| `(#[0-9A-Fa-f]{6})` \|/gm)) {
      conferidas++;
      const par = TOKENS.get(m[1]);
      if (!par) {
        divergentes.push(`--${m[1]} não existe no CSS`);
        continue;
      }
      const [claro, escuro] = par;
      if (claro.toLowerCase() !== m[2].toLowerCase()) divergentes.push(`--${m[1]} claro: doc ${m[2]}, css ${claro}`);
      if (escuro.toLowerCase() !== m[3].toLowerCase()) divergentes.push(`--${m[1]} escuro: doc ${m[3]}, css ${escuro}`);
    }
    expect(conferidas).toBeGreaterThan(15);
    expect(divergentes).toEqual([]);
  });
});
