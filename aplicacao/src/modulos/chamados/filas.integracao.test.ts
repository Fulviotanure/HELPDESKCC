// Etapa 2, passo 3: fila atual (D-038, critério 9a). Desde a D-079 as filas visíveis são as equipes de que a pessoa é membro
// (o "cargo"); Administradores veem todas.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada } from "@/modulos/acesso/sessao";
import { criarEquipe } from "@/modulos/configuracoes/servico";
import { atualizarPerfil, criarPerfil } from "@/modulos/permissoes/perfis";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { escolherFila, situacaoFila, TODAS_AS_FILAS } from "./filas";

const perfis = new Map<string, string>();
const filas = new Map<string, string>();

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  for (const e of await banco.equipe.findMany()) filas.set(e.nome, e.id);
});
afterAll(() => banco.$disconnect());

async function agente(perfil: string, equipes: string[] = []) {
  const p = await banco.pessoa.create({
    data: {
      nome: "Agente",
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfis.get(perfil)!,
      situacaoAcesso: "ATIVA",
      equipes: { create: equipes.map((nome) => ({ equipeId: filas.get(nome)! })) },
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

describe("fila atual (critério 9a)", () => {
  it("N1 só acompanha o N1: escolher CS ou 'todas' é recusado", async () => {
    const n1 = await agente("Suporte – N1", ["Suporte – N1"]);
    const s = await situacaoFila(n1);
    expect(s.visiveis.map((f) => f.nome)).toEqual(["Suporte – N1"]);
    expect(s.atual?.nome).toBe("Suporte – N1");
    expect(s.podeVerTodas).toBe(false);
    await expect(escolherFila(n1, filas.get("CS")!)).rejects.toThrow(ErroValidacao);
    await expect(escolherFila(n1, TODAS_AS_FILAS)).rejects.toThrow(ErroPermissao);
  });

  it("D-079: quem é do N1 e do N2 vê e troca entre as duas; não vê o CS nem 'Todas as filas'", async () => {
    const pessoa = await agente("Suporte – N2", ["Suporte – N1", "Suporte – N2"]);
    const s = await situacaoFila(pessoa);
    expect(s.visiveis.map((f) => f.nome).sort()).toEqual(["Suporte – N1", "Suporte – N2"]);
    await escolherFila(pessoa, filas.get("Suporte – N2")!);
    expect((await situacaoFila(pessoa)).atual?.nome).toBe("Suporte – N2");
    await expect(escolherFila(pessoa, filas.get("CS")!)).rejects.toThrow(ErroValidacao);
    await expect(escolherFila(pessoa, TODAS_AS_FILAS)).rejects.toThrow(ErroPermissao);
  });

  it("D-079: a configuração de filas do perfil não dá fila a quem não é membro", async () => {
    const n2 = await agente("Suporte – N2"); // o perfil N2 acompanha todas, mas a pessoa não está em equipe nenhuma
    const s = await situacaoFila(n2);
    expect(s.visiveis).toEqual([]);
    expect(s.atual).toBeNull();
  });

  it("D-079: membro de todas as equipes ativas pode escolher 'Todas as filas'", async () => {
    const todas = (await banco.equipe.findMany({ where: { ativa: true }, select: { nome: true } })).map((e) => e.nome);
    const pessoa = await agente("Suporte – N1", todas);
    await escolherFila(pessoa, TODAS_AS_FILAS);
    expect((await situacaoFila(pessoa)).todas).toBe(true);
  });

  it("fila salva que deixou de ser visível (saiu da equipe) volta ao padrão", async () => {
    const pessoa = await agente("Suporte – N1", ["CS", "Suporte – N1"]);
    await escolherFila(pessoa, filas.get("CS")!);
    await banco.membroEquipe.deleteMany({ where: { pessoaId: pessoa.id, equipeId: filas.get("CS")! } });
    expect((await situacaoFila(pessoa)).atual?.nome).toBe("Suporte – N1");
  });

  it("equipe nova entra nos perfis que acompanham todas; N1 não ganha a fila", async () => {
    const adm = await agente("Administradores");
    const nova = await criarEquipe(adm, `Equipe nova ${randomUUID().slice(0, 6)}`, "");
    const filasDe = async (perfil: string) => (await banco.perfilFila.findMany({ where: { perfilAcessoId: perfis.get(perfil)! } })).map((f) => f.equipeId);
    expect(await filasDe("Suporte – N2")).toContain(nova);
    expect(await filasDe("Suporte – N1")).not.toContain(nova);
  });

  it("Administradores acompanham todas as filas sem configuração", async () => {
    const adm = await agente("Administradores");
    const s = await situacaoFila(adm);
    expect(s.podeVerTodas).toBe(true);
    expect(s.visiveis.length).toBe(await banco.equipe.count({ where: { ativa: true } }));
  });
});

describe("filas no perfil", () => {
  it("fila inexistente é recusada; editar sem enviar filas mantém as atuais; perfil de cliente não tem fila", async () => {
    const adm = await agente("Administradores");
    const base = { descricao: null, escopoChamadosCliente: null, padrao: false, chaves: [] as string[] };
    await expect(criarPerfil(adm, { ...base, nome: `X ${randomUUID().slice(0, 6)}`, tipo: "AGENTE", filas: [randomUUID()] })).rejects.toThrow(ErroValidacao);

    const nome = `Y ${randomUUID().slice(0, 6)}`;
    const id = await criarPerfil(adm, { ...base, nome, tipo: "AGENTE", filas: [filas.get("CS")!] });
    await atualizarPerfil(adm, id, { ...base, nome });
    expect(await banco.perfilFila.count({ where: { perfilAcessoId: id } })).toBe(1);

    const cliente = await criarPerfil(adm, { ...base, nome: `Z ${randomUUID().slice(0, 6)}`, tipo: "CLIENTE", escopoChamadosCliente: "PROPRIOS", filas: [filas.get("CS")!] });
    expect(await banco.perfilFila.count({ where: { perfilAcessoId: cliente } })).toBe(0);
  });
});
