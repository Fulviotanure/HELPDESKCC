// Foto de perfil (D-069): regras no servidor e no banco.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { enderecoDaFoto, lerFoto, removerFoto, salvarFoto } from "./foto";
import { FOTO_MAX_BYTES } from "./foto-regras";
import { inicializarFabrica } from "./inicializacao";

const preenchido = (inicio: number[], total = 200) => Uint8Array.from([...inicio, ...new Array(total - inicio.length).fill(7)]);
const JPEG = preenchido([0xff, 0xd8, 0xff, 0xe0]);
const PNG = preenchido([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

let pessoaId = "";
let outraId = "";
let perfilId = "";

async function novaPessoa() {
  const p = await banco.pessoa.create({
    data: {
      nome: `Foto teste ${randomUUID().slice(0, 6)}`,
      email: `foto-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfilId,
      situacaoAcesso: "ATIVA",
    },
  });
  return p.id;
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  perfilId = (await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id;
  pessoaId = await novaPessoa();
  outraId = await novaPessoa();
});
afterAll(() => banco.$disconnect());

describe("foto de perfil", () => {
  it("sem foto: nada a ler e nenhum endereço", async () => {
    expect(await lerFoto(pessoaId)).toBeNull();
    expect(await enderecoDaFoto(pessoaId)).toBeNull();
  });

  it("salva, lê e troca; o tipo vem dos bytes e o endereço leva a versão", async () => {
    await salvarFoto(pessoaId, JPEG);
    const primeira = await lerFoto(pessoaId);
    expect(primeira?.tipo).toBe("image/jpeg");
    expect([...primeira!.dados]).toEqual([...JPEG]);
    const endereco1 = await enderecoDaFoto(pessoaId);
    expect(endereco1).toMatch(new RegExp(`^/atendimento/perfil/foto/${pessoaId}\\?v=\\d+$`));

    await new Promise((r) => setTimeout(r, 15));
    await salvarFoto(pessoaId, PNG);
    expect((await lerFoto(pessoaId))?.tipo).toBe("image/png");
    expect(await enderecoDaFoto(pessoaId)).not.toBe(endereco1); // trocou a foto, trocou o endereço
    expect(await banco.fotoPessoa.count({ where: { pessoaId } })).toBe(1);
  });

  it("a foto de uma pessoa não aparece para outra", async () => {
    await salvarFoto(pessoaId, JPEG);
    expect(await lerFoto(outraId)).toBeNull();
  });

  it("recusa GIF, SVG, texto, vazio e acima de 300 KB, sem gravar nada", async () => {
    const alvo = await novaPessoa();
    const ruins: [Uint8Array, RegExp][] = [
      [preenchido([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), /JPEG, PNG ou WebP/],
      [new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), /JPEG, PNG ou WebP/],
      [new Uint8Array(0), /Escolha uma imagem/],
      [preenchido([0xff, 0xd8, 0xff, 0xe0], FOTO_MAX_BYTES + 1), /300 KB/],
    ];
    for (const [bytes, mensagem] of ruins) {
      await expect(salvarFoto(alvo, bytes)).rejects.toThrow(ErroValidacao);
      await expect(salvarFoto(alvo, bytes)).rejects.toThrow(mensagem);
    }
    expect(await lerFoto(alvo)).toBeNull();
  });

  it("remover apaga; remover sem foto não dá erro", async () => {
    const alvo = await novaPessoa();
    await salvarFoto(alvo, PNG);
    await removerFoto(alvo);
    expect(await lerFoto(alvo)).toBeNull();
    await expect(removerFoto(alvo)).resolves.toBeUndefined();
  });

  it("o banco também recusa tipo fora da lista e foto grande ou vazia, mesmo gravando direto", async () => {
    const alvo = await novaPessoa();
    const grava = (tipo: string, dados: Uint8Array<ArrayBuffer>) => banco.fotoPessoa.create({ data: { pessoaId: alvo, tipo, dados } });
    await expect(grava("image/svg+xml", new Uint8Array(JPEG))).rejects.toThrow();
    await expect(grava("image/gif", new Uint8Array(JPEG))).rejects.toThrow();
    await expect(grava("image/jpeg", new Uint8Array(0))).rejects.toThrow();
    await expect(grava("image/jpeg", new Uint8Array(FOTO_MAX_BYTES + 1).fill(1))).rejects.toThrow();
    expect(await lerFoto(alvo)).toBeNull();
  });
});

describe("quem pode ter a foto lida por endereço (auditoria da fase 5, B1)", () => {
  it("pessoa excluída, bloqueada ou que não é agente não tem a foto entregue", async () => {
    const bloqueada = await novaPessoa();
    const cliente = await novaPessoa();
    const excluida = await novaPessoa();
    for (const id of [bloqueada, cliente, excluida]) await salvarFoto(id, JPEG);
    expect(await lerFoto(bloqueada)).not.toBeNull();

    await banco.pessoa.update({ where: { id: bloqueada }, data: { situacaoAcesso: "BLOQUEADA" } });
    await banco.pessoa.update({ where: { id: cliente }, data: { tipo: "CLIENTE" } });
    await banco.pessoa.update({ where: { id: excluida }, data: { excluidoEm: new Date() } });
    for (const id of [bloqueada, cliente, excluida]) expect(await lerFoto(id)).toBeNull();
    expect(await lerFoto(pessoaId)).not.toBeNull(); // quem continua agente ativo segue com a foto
  });

  it("excluir a pessoa apaga a foto dela", async () => {
    const { excluirPessoa } = await import("@/modulos/pessoas/servico");
    const { carregarPessoaLogada } = await import("./sessao");
    const admin = await banco.pessoa.create({
      data: {
        nome: `Admin foto ${randomUUID().slice(0, 6)}`,
        email: `adm-${randomUUID()}@conciliadorcontabil.com.br`,
        tipo: "AGENTE",
        perfilAcessoId: (await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Administradores" } })).id,
        situacaoAcesso: "ATIVA",
      },
    });
    const alvo = await novaPessoa();
    await salvarFoto(alvo, PNG);
    expect(await banco.fotoPessoa.count({ where: { pessoaId: alvo } })).toBe(1);
    await excluirPessoa((await carregarPessoaLogada(admin.id))!, alvo);
    expect(await banco.fotoPessoa.count({ where: { pessoaId: alvo } })).toBe(0);
  });
});
