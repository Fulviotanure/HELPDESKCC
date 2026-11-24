// Página inicial do atendimento (D-051, especificação 04, seção 4.3): avisos e links úteis.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { ErroValidacao } from "@/lib/erros";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { avisosEmVigor, criarAviso, criarLink, excluirAviso, excluirLink, listarAvisos, listarLinks } from "./servico";

const perfis = new Map<string, string>();
let admin: PessoaLogada;
let n1: PessoaLogada;
let cliente: PessoaLogada;
const marca = randomUUID().slice(0, 8);

async function pessoa(perfil: string, tipo: "AGENTE" | "CLIENTE" = "AGENTE") {
  const p = await banco.pessoa.create({
    data: {
      nome: `Início ${perfil} ${marca}`,
      email: `ini-${randomUUID()}@${tipo === "AGENTE" ? "conciliadorcontabil.com.br" : "cliente.exemplo"}`,
      tipo,
      perfilAcessoId: perfis.get(perfil)!,
      situacaoAcesso: "ATIVA",
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

function dataEmDias(dias: number) {
  const d = new Date(Date.now() + dias * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  admin = await pessoa("Administradores");
  n1 = await pessoa("Suporte – N1");
  cliente = await pessoa("Clientes", "CLIENTE");
});

afterAll(async () => {
  await banco.aviso.deleteMany({ where: { titulo: { contains: marca } } });
  await banco.linkUtil.deleteMany({ where: { nome: { contains: marca } } });
  await banco.$disconnect();
});

describe("avisos (D-051)", () => {
  it("só quem tem avisos.gerenciar cadastra, lista todos e exclui", async () => {
    await expect(criarAviso(n1, { titulo: `Sem permissão ${marca}`, texto: "x" })).rejects.toBeInstanceOf(ErroPermissao);
    await expect(listarAvisos(n1)).rejects.toBeInstanceOf(ErroPermissao);
    const { id } = await criarAviso(admin, { titulo: `Plantão de sábado ${marca}`, texto: "Escala no grupo." });
    await expect(excluirAviso(n1, id)).rejects.toBeInstanceOf(ErroPermissao);
    expect((await listarAvisos(admin)).map((a) => a.id)).toContain(id);
    await excluirAviso(admin, id);
    await expect(excluirAviso(admin, id)).rejects.toThrow(/não encontrado/);
  });

  it("qualquer agente vê os em vigor; cliente não vê nada", async () => {
    const hoje = await criarAviso(admin, { titulo: `Vale hoje ${marca}`, texto: "Até o fim do dia.", validoAte: dataEmDias(0) });
    const semData = await criarAviso(admin, { titulo: `Sem validade ${marca}`, texto: "Sempre." });
    // Vencido: gravado direto no banco (a tela não aceita data passada).
    const vencido = await banco.aviso.create({ data: { titulo: `Vencido ${marca}`, texto: "x", validoAte: new Date(`${dataEmDias(-2)}T00:00:00Z`), criadoPorId: admin.id } });
    const ids = (await avisosEmVigor(n1)).map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining([hoje.id, semData.id]));
    expect(ids).not.toContain(vencido.id);
    await expect(avisosEmVigor(cliente)).rejects.toBeInstanceOf(ErroValidacao);
  });

  it("valida título, texto e validade (não antes de hoje, data real)", async () => {
    await expect(criarAviso(admin, { titulo: "ab", texto: "x" })).rejects.toThrow(/título/);
    await expect(criarAviso(admin, { titulo: `Ok ${marca}`, texto: "   " })).rejects.toThrow(/Escreva o aviso/);
    await expect(criarAviso(admin, { titulo: `Ok ${marca}`, texto: "x", validoAte: dataEmDias(-1) })).rejects.toThrow(/antes de hoje/);
    await expect(criarAviso(admin, { titulo: `Ok ${marca}`, texto: "x", validoAte: "2026-02-30" })).rejects.toThrow(/inválida/);
    await expect(excluirAviso(admin, "não-é-id")).rejects.toThrow(/não encontrado/);
  });
});

describe("links úteis (D-051)", () => {
  it("só http/https; sem permissão é recusado; ordem e nome organizam a lista", async () => {
    await expect(criarLink(n1, { nome: `Sem permissão ${marca}`, url: "https://exemplo.com" })).rejects.toBeInstanceOf(ErroPermissao);
    for (const url of ["javascript:alert(1)", "data:text/html,oi", "ftp://exemplo.com", "exemplo.com", ""]) {
      await expect(criarLink(admin, { nome: `Ruim ${marca}`, url })).rejects.toThrow(/https:\/\//);
    }
    await expect(criarLink(admin, { nome: `Ordem ${marca}`, url: "https://exemplo.com", ordem: -1 })).rejects.toThrow(/ordem/);
    const b = await criarLink(admin, { nome: `B ${marca}`, url: "https://exemplo.com/b", ordem: 2 });
    const a = await criarLink(admin, { nome: `A ${marca}`, url: "https://exemplo.com/a", descricao: "  Base   de conhecimento ", ordem: "1" });
    const meus = (await listarLinks(n1)).filter((l) => l.nome.includes(marca));
    expect(meus.map((l) => l.id)).toEqual([a.id, b.id]);
    expect(meus[0].descricao).toBe("Base de conhecimento");
    await expect(excluirLink(n1, a.id)).rejects.toBeInstanceOf(ErroPermissao);
    await excluirLink(admin, a.id);
    await expect(listarLinks(cliente)).rejects.toBeInstanceOf(ErroValidacao);
  });
});
