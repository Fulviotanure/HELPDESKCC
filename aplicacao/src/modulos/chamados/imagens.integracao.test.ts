// Imagem dentro da conversa (D-124): envio, banco e quem vê (agente, cliente do chamado, nota interna, outra empresa).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { lerImagemParaAgente, lerImagemParaCliente, salvarImagem } from "./imagens";
import { abrirChamado, registrarNotaInterna, responder } from "./servico";

const sufixo = () => randomUUID().slice(0, 6);
const perfis = new Map<string, string>();
let n1: PessoaLogada;

function png(largura: number, altura: number, total = 200) {
  const b = new Uint8Array(total).fill(7);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, largura);
  new DataView(b.buffer).setUint32(20, altura);
  return b;
}

async function empresaComChamado() {
  const org = await banco.organizacao.create({
    data: { tipo: "EMPRESA", nomeFantasia: `Empresa imagem ${sufixo()}`, razaoSocial: "Empresa Imagem Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
  });
  const cliente = await banco.pessoa.create({
    data: { nome: `Cliente imagem ${sufixo()}`, email: `ci-${randomUUID()}@cliente.exemplo`, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "ATIVA", vinculos: { create: { organizacaoId: org.id } } },
  });
  const r = await abrirChamado(n1, { solicitanteId: cliente.id, organizacaoId: org.id, assunto: "Chamado do teste de imagem", descricao: "Descrição fictícia." });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return { cliente: cliente.id, chamado: r };
}

let A: Awaited<ReturnType<typeof empresaComChamado>>;
let B: Awaited<ReturnType<typeof empresaComChamado>>;

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  const p = await banco.pessoa.create({
    data: { nome: `Agente imagem ${sufixo()}`, email: `ai-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfis.get("Suporte – N1")!, situacaoAcesso: "ATIVA" },
  });
  n1 = (await carregarPessoaLogada(p.id))!;
  A = await empresaComChamado();
  B = await empresaComChamado();
});
afterAll(() => banco.$disconnect());

const idDe = (src: string) => src.split("/").pop()!;

describe("imagem dentro da conversa (D-124)", () => {
  it("salva com tipo e lados lidos dos bytes e devolve o endereço da conversa", async () => {
    const r = await salvarImagem(n1, String(A.chamado.numero), png(800, 600));
    expect(r).toEqual({ src: expect.stringMatching(/^\/atendimento\/imagens\/[0-9a-f-]{36}$/), largura: 800, altura: 600 });
    const gravada = await banco.imagemMensagem.findUniqueOrThrow({ where: { id: idDe(r.src) } });
    expect(gravada).toMatchObject({ chamadoId: A.chamado.id, enviadaPorId: n1.id, tipo: "image/png", largura: 800, altura: 600 });
  });

  it("recusa ticket inexistente, tipo errado e lado acima de 2400 px", async () => {
    await expect(salvarImagem(n1, "999999999", png(10, 10))).rejects.toThrow(ErroValidacao);
    await expect(salvarImagem(n1, "abc", png(10, 10))).rejects.toThrow(ErroValidacao);
    await expect(salvarImagem(n1, String(A.chamado.numero), new TextEncoder().encode("<svg onload=alert(1)>          "))).rejects.toThrow("JPEG, PNG ou WebP");
    await expect(salvarImagem(n1, String(A.chamado.numero), png(2401, 10))).rejects.toThrow("2400 px");
  });

  it("o banco recusa sozinho imagem acima de 5 MB ou com tipo fora da lista", async () => {
    const base = { chamadoId: A.chamado.id, enviadaPorId: n1.id, largura: 10, altura: 10 };
    await expect(banco.imagemMensagem.create({ data: { ...base, tipo: "image/png", dados: Buffer.alloc(5 * 1024 * 1024 + 1, 1) } })).rejects.toThrow();
    await expect(banco.imagemMensagem.create({ data: { ...base, tipo: "image/svg+xml", dados: Buffer.from("x") } })).rejects.toThrow();
    await expect(banco.imagemMensagem.create({ data: { ...base, tipo: "image/png", dados: Buffer.from("x"), largura: 2401 } })).rejects.toThrow();
  });

  it("agente vê; cliente só depois que a imagem está numa resposta pública do chamado dele", async () => {
    const { src } = await salvarImagem(n1, String(A.chamado.numero), png(300, 200));
    const id = idDe(src);
    expect((await lerImagemParaAgente(n1, id))?.tipo).toBe("image/png");
    expect(await lerImagemParaCliente(A.cliente, id)).toBeNull(); // enviada, mas ainda não usada

    await responder(n1, A.chamado.id, { html: `<p>veja</p><img src="${src}" width="150" height="100" style="x">` });
    const gravada = await banco.interacao.findFirstOrThrow({ where: { chamadoId: A.chamado.id, tipo: "MENSAGEM_PUBLICA" }, orderBy: { criadoEm: "desc" } });
    expect(gravada.html).toBe(`<p>veja</p><img src="${src}" width="150" />`);
    expect(gravada.texto).toBe("veja\n[imagem]");

    expect((await lerImagemParaCliente(A.cliente, id))?.tipo).toBe("image/png");
    expect(await lerImagemParaCliente(B.cliente, id)).toBeNull(); // outra empresa
    expect(await lerImagemParaCliente(A.cliente, "nao-e-uuid")).toBeNull();
  });

  it("imagem só em nota interna nunca chega ao cliente", async () => {
    const { src } = await salvarImagem(n1, String(A.chamado.numero), png(300, 200));
    await registrarNotaInterna(n1, A.chamado.id, { html: `<p>interno</p><img src="${src}">` });
    expect((await lerImagemParaAgente(n1, idDe(src)))?.tipo).toBe("image/png");
    expect(await lerImagemParaCliente(A.cliente, idDe(src))).toBeNull();
  });

  it("imagem de outro ticket colada na resposta: o cliente vê só se estiver numa resposta pública de chamado dele", async () => {
    const { src } = await salvarImagem(n1, String(B.chamado.numero), png(300, 200));
    await responder(n1, A.chamado.id, { html: `<p>reaproveitada</p><img src="${src}">` });
    expect((await lerImagemParaCliente(A.cliente, idDe(src)))?.tipo).toBe("image/png");
    expect(await lerImagemParaCliente(B.cliente, idDe(src))).toBeNull();
  });
});
