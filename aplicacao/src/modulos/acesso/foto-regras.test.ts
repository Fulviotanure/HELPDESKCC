import { describe, expect, it } from "vitest";
import { dimensoesDaFoto, enderecoDaFotoDe, FOTO_MAX_BYTES, FOTO_MAX_LADO, problemaDaFoto, tipoDaFoto } from "./foto-regras";

const preenchido = (inicio: number[], total = 64) => Uint8Array.from([...inicio, ...new Array(Math.max(0, total - inicio.length)).fill(0)]);

const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50];
const GIF = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];

describe("tipo da foto pelos bytes (D-069)", () => {
  it("reconhece JPEG, PNG e WebP", () => {
    expect(tipoDaFoto(preenchido(JPEG))).toBe("image/jpeg");
    expect(tipoDaFoto(preenchido(PNG))).toBe("image/png");
    expect(tipoDaFoto(preenchido(WEBP))).toBe("image/webp");
  });

  it("recusa GIF, SVG, texto, vazio e arquivo curto demais", () => {
    expect(tipoDaFoto(preenchido(GIF))).toBeNull();
    expect(tipoDaFoto(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(tipoDaFoto(new TextEncoder().encode("não sou imagem, só texto comprido"))).toBeNull();
    expect(tipoDaFoto(new Uint8Array(0))).toBeNull();
    expect(tipoDaFoto(Uint8Array.from(JPEG))).toBeNull();
  });

  it("RIFF que não é WebP (ex.: WAV) não passa", () => {
    const wav = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45];
    expect(tipoDaFoto(preenchido(wav))).toBeNull();
  });
});

describe("problema da foto", () => {
  it("serve até 300 KB e diz o motivo quando não serve", () => {
    expect(problemaDaFoto(preenchido(JPEG, 1000))).toBeNull();
    expect(problemaDaFoto(preenchido(JPEG, FOTO_MAX_BYTES))).toBeNull();
    expect(problemaDaFoto(preenchido(JPEG, FOTO_MAX_BYTES + 1))).toMatch(/300 KB/);
    expect(problemaDaFoto(new Uint8Array(0))).toMatch(/Escolha uma imagem/);
    expect(problemaDaFoto(preenchido(GIF))).toMatch(/JPEG, PNG ou WebP/);
  });
});

// Cabeçalhos mínimos, só com o que declara o tamanho (auditoria da fase 5, B2).
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const png = (l: number, a: number) => Uint8Array.from([...PNG, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, ...u32(l), ...u32(a), 8, 6, 0, 0, 0]);
const jpeg = (l: number, a: number) =>
  Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...new Array(14).fill(0), 0xff, 0xc0, 0x00, 0x11, 0x08, a >> 8, a & 255, l >> 8, l & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
const riff = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const webpLossy = (l: number, a: number) => Uint8Array.from([...riff, 0x56, 0x50, 0x38, 0x20, 0, 0, 0, 0, 0, 0, 0, 0x9d, 0x01, 0x2a, l & 255, l >> 8, a & 255, a >> 8, 0, 0]);
const webpLossless = (l: number, a: number) => {
  const w = l - 1;
  const h = a - 1;
  return Uint8Array.from([...riff, 0x56, 0x50, 0x38, 0x4c, 0, 0, 0, 0, 0x2f, w & 255, ((w >> 8) & 0x3f) | ((h & 3) << 6), (h >> 2) & 255, (h >> 10) & 0x0f, 0, 0, 0, 0, 0]);
};
const webpExtendido = (l: number, a: number) =>
  Uint8Array.from([...riff, 0x56, 0x50, 0x38, 0x58, 10, 0, 0, 0, 0, 0, 0, 0, (l - 1) & 255, ((l - 1) >> 8) & 255, ((l - 1) >> 16) & 255, (a - 1) & 255, ((a - 1) >> 8) & 255, ((a - 1) >> 16) & 255, 0, 0]);

describe("tamanho declarado da foto (B2)", () => {
  it("lê largura e altura de PNG, JPEG e WebP (lossy, lossless e extendido)", () => {
    expect(dimensoesDaFoto(png(256, 200))).toEqual({ largura: 256, altura: 200 });
    expect(dimensoesDaFoto(jpeg(256, 200))).toEqual({ largura: 256, altura: 200 });
    expect(dimensoesDaFoto(webpLossy(256, 200))).toEqual({ largura: 256, altura: 200 });
    expect(dimensoesDaFoto(webpLossless(256, 200))).toEqual({ largura: 256, altura: 200 });
    expect(dimensoesDaFoto(webpExtendido(256, 200))).toEqual({ largura: 256, altura: 200 });
    expect(dimensoesDaFoto(webpLossless(16384, 16384))).toEqual({ largura: 16384, altura: 16384 });
  });

  it("cabeçalho ilegível ou truncado não dá dimensão (e a foto não é recusada por isso)", () => {
    expect(dimensoesDaFoto(preenchido(JPEG))).toBeNull();
    expect(dimensoesDaFoto(preenchido(PNG))).toBeNull();
    expect(dimensoesDaFoto(preenchido(WEBP))).toBeNull();
    expect(problemaDaFoto(preenchido(JPEG))).toBeNull();
  });

  it("serve até FOTO_MAX_LADO e recusa acima, em qualquer formato", () => {
    for (const fazer of [png, jpeg, webpLossy, webpLossless, webpExtendido]) {
      expect(problemaDaFoto(fazer(FOTO_MAX_LADO, FOTO_MAX_LADO))).toBeNull();
      expect(problemaDaFoto(fazer(FOTO_MAX_LADO + 1, 10))).toMatch(/1024 px/);
      expect(problemaDaFoto(fazer(10, FOTO_MAX_LADO + 1))).toMatch(/1024 px/);
    }
    expect(problemaDaFoto(jpeg(30000, 30000))).toMatch(/1024 px/);
  });
});

describe("enderecoDaFotoDe (D-130: foto na conversa)", () => {
  const quando = new Date("2026-12-04T12:00:00Z");
  it("agente com foto: endereço com a versão; sem foto, cliente ou ninguém: null (iniciais)", () => {
    expect(enderecoDaFotoDe({ id: "p1", tipo: "AGENTE", foto: { atualizadaEm: quando } })).toBe(`/atendimento/perfil/foto/p1?v=${quando.getTime()}`);
    expect(enderecoDaFotoDe({ id: "p1", tipo: "AGENTE", foto: null })).toBeNull();
    expect(enderecoDaFotoDe({ id: "p2", tipo: "CLIENTE", foto: { atualizadaEm: quando } })).toBeNull();
    expect(enderecoDaFotoDe(null)).toBeNull();
  });
});
