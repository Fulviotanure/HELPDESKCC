import { describe, expect, it } from "vitest";
import { FOTO_MAX_BYTES, problemaDaFoto, tipoDaFoto } from "./foto-regras";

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
