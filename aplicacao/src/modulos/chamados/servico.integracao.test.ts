// Etapa 2, passo 2: regras do chamado no servidor (critérios 2–7, 9b e 14 da especificação 02).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { StatusChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { FILA_DE_ENTRADA } from "@/modulos/permissoes/fabrica";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { chamadoParaCliente, linhaDoTempoDoCliente } from "./cliente";
import {
  abrirChamado,
  adicionarSolicitante,
  agendarRetorno,
  alterarDados,
  alterarStatus,
  alterarVisibilidade,
  assumir,
  editarNotaInterna,
  encaminhar,
  MENSAGEM_VERSAO,
  registrarMensagemDoCliente,
  registrarNotaInterna,
  responder,
} from "./servico";

const perfis = new Map<string, string>();
const filas = new Map<string, string>();
let n1: PessoaLogada;
let n1b: PessoaLogada;
let n2: PessoaLogada;
let supervisor: PessoaLogada;
let clienteId = "";
let outroClienteId = "";
let orgId = "";
let servicoFolhaId = "";
let servicoPaiId = "";
let campoObrigatorioId = "";
let campoInternoId = "";

async function agente(perfil: string, fila: string): Promise<PessoaLogada> {
  const p = await banco.pessoa.create({
    data: {
      nome: `${perfil} ${randomUUID().slice(0, 4)}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfis.get(perfil)!,
      situacaoAcesso: "ATIVA",
      equipes: { create: { equipeId: filas.get(fila)! } },
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

async function cliente(orgs: string[]) {
  return banco.pessoa.create({
    data: {
      nome: "Cliente",
      email: `cl-${randomUUID()}@cliente.exemplo`,
      tipo: "CLIENTE",
      perfilAcessoId: perfis.get("Clientes")!,
      situacaoAcesso: "ATIVA",
      vinculos: { create: orgs.map((organizacaoId) => ({ organizacaoId })) },
    },
  });
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  for (const e of await banco.equipe.findMany()) filas.set(e.nome, e.id);
  n1 = await agente("Suporte – N1", "Suporte – N1");
  n1b = await agente("Suporte – N1", "Suporte – N1");
  n2 = await agente("Suporte – N2", "Suporte – N2");
  supervisor = await agente("Supervisor", "Supervisão");
  orgId = (
    await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: "Org", razaoSocial: "Org Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
    })
  ).id;
  clienteId = (await cliente([orgId])).id;
  outroClienteId = (await cliente([orgId])).id;

  const marca = randomUUID().slice(0, 6);
  const pai = await banco.servico.create({ data: { nome: `Conciliação ${marca}` } });
  servicoPaiId = pai.id;
  servicoFolhaId = (await banco.servico.create({ data: { nome: `Divergência ${marca}`, paiId: pai.id } })).id;
  campoObrigatorioId = (
    await banco.campoAdicional.create({
      data: { nome: `Banco ${marca}`, tipo: "LISTA", opcoes: ["A", "B"], visivelCliente: true, servicos: { create: { servicoId: pai.id, obrigatorio: true } } },
    })
  ).id;
  campoInternoId = (
    await banco.campoAdicional.create({
      data: { nome: `DB ${marca}`, tipo: "TEXTO", visivelCliente: false, servicos: { create: { servicoId: pai.id } } },
    })
  ).id;
});
afterAll(() => banco.$disconnect());

const dadosValidos = (extra: Partial<Parameters<typeof abrirChamado>[1]> = {}) => ({
  solicitanteId: clienteId,
  servicoId: servicoFolhaId,
  assunto: "Saldo do extrato diverge do sistema",
  descricao: "O saldo de 31/10 não bate.",
  campos: { [campoObrigatorioId]: "A" },
  ...extra,
});

async function abrir(extra: Partial<Parameters<typeof abrirChamado>[1]> = {}) {
  const r = await abrirChamado(n1, dadosValidos(extra));
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}
const ler = (id: string) => banco.chamado.findUniqueOrThrow({ where: { id } });

describe("abertura pelo agente (critério 2)", () => {
  it("D-109: sem escolha de origem o ticket é Sistema (INTERNO) e público; telefone não existe mais (03/12/2026)", async () => {
    const { id } = await abrir();
    expect(await ler(id)).toMatchObject({ origem: "INTERNO", interno: false });
    const marcado = await abrir({ interno: true });
    expect((await ler(marcado.id)).interno).toBe(true);
    for (const origem of ["TELEFONE", "API", "PORTAL"]) {
      const r = await abrirChamado(n1, dadosValidos({ origem }));
      expect(r).toEqual({ erros: expect.objectContaining({ origem: "Origem inválida." }) });
    }
  });

  it("entra na fila de entrada como Novo, com evento e organização única do solicitante", async () => {
    const { id, numero } = await abrir();
    const c = await ler(id);
    expect(numero).toBeGreaterThan(0);
    expect(c.equipeId).toBe(filas.get(FILA_DE_ENTRADA));
    expect(c.status).toBe("NOVO");
    expect(c.organizacaoId).toBe(orgId);
    expect(c.novoNaFilaDesde).not.toBeNull();
    expect(await banco.interacao.count({ where: { chamadoId: id, evento: "CHAMADO_ABERTO" } })).toBe(1);
  });

  it("recusa assunto curto, serviço que não é folha, campo obrigatório vazio e organização sem vínculo", async () => {
    const outraOrg = await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: "Outra", razaoSocial: "Outra Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0002") },
    });
    const r = await abrirChamado(n1, dadosValidos({ assunto: "curto", servicoId: servicoPaiId, organizacaoId: outraOrg.id, campos: {} }));
    expect("erros" in r && Object.keys(r.erros).sort()).toEqual(["assunto", "organizacaoId", "servicoId"]);
    const semCampo = await abrirChamado(n1, dadosValidos({ campos: {} }));
    expect("erros" in semCampo && semCampo.erros[`campo_${campoObrigatorioId}`]).toBeTruthy();
    const agenteSolicitante = await abrirChamado(n1, dadosValidos({ solicitanteId: n2.id }));
    expect("erros" in agenteSolicitante && agenteSolicitante.erros.solicitanteId).toBeTruthy();
  });

  it("sem chamados.editar não abre (critério 13)", async () => {
    const leitor = { ...n1, permissoes: new Set(["chamados.ver_todos"]) };
    await expect(abrirChamado(leitor, dadosValidos())).rejects.toThrow(ErroPermissao);
  });
});

describe("respostas e mensagens (critérios 4 e 5)", () => {
  it("resposta do agente: Novo → Em atendimento, 1ª resposta gravada, sai de Novos", async () => {
    const { id } = await abrir();
    await responder(n1, id, "Estamos verificando.");
    const c = await ler(id);
    expect(c.status).toBe("EM_ATENDIMENTO");
    expect(c.primeiraRespostaEm).not.toBeNull();
    expect(c.novoNaFilaDesde).toBeNull();
  });

  it("cada mensagem guarda o canal (D-064): agente e nota pelo sistema, cliente pelo portal", async () => {
    const { id } = await abrir();
    await responder(n1, id, "Resposta pública.");
    await registrarNotaInterna(n1, id, "Nota interna.");
    await registrarMensagemDoCliente(clienteId, id, "Resposta do cliente.");
    const canais = await banco.interacao.findMany({
      where: { chamadoId: id, tipo: { in: ["MENSAGEM_PUBLICA", "NOTA_INTERNA"] } },
      orderBy: { criadoEm: "asc" },
      select: { texto: true, origem: true },
    });
    expect(canais.map((i) => [i.texto, i.origem])).toEqual([
      ["Resposta pública.", "INTERNO"],
      ["Nota interna.", "INTERNO"],
      ["Resposta do cliente.", "PORTAL"],
    ]);
  });

  it("mensagem do cliente volta Aguardando cliente/Resolvido para Em atendimento e marca aguardando agente", async () => {
    const { id } = await abrir();
    await assumir(n1, id);
    await responder(n1, id, "Pode enviar o extrato?", "AGUARDAR_CLIENTE");
    expect((await ler(id)).aguardandoAgenteDesde).toBeNull();
    await registrarMensagemDoCliente(clienteId, id, "Segue o extrato.");
    let c = await ler(id);
    expect(c.status).toBe("EM_ATENDIMENTO");
    expect(c.aguardandoAgenteDesde).not.toBeNull();

    await responder(n1, id, "Corrigido.", "RESOLVER");
    c = await ler(id);
    expect(c.status).toBe("RESOLVIDO");
    expect(c.aguardandoAgenteDesde).toBeNull();
    await registrarMensagemDoCliente(clienteId, id, "Ainda não resolveu.");
    c = await ler(id);
    expect(c.status).toBe("EM_ATENDIMENTO");
    expect(c.resolvidoEm).toBeNull();
  });

  it("cliente que não participa ou chamado interno: 'não encontrado'", async () => {
    const { id } = await abrir();
    await expect(registrarMensagemDoCliente(outroClienteId, id, "Oi")).rejects.toThrow(/não encontrado/);
    const interno = await abrir({ interno: true });
    await expect(registrarMensagemDoCliente(clienteId, interno.id, "Oi")).rejects.toThrow(/não encontrado/);
  });
});

describe("encaminhamento (D-038, D-039, critério 9b)", () => {
  it("N1 encaminha para uma pessoa do N2: Novos do N2 + aguardando agente da pessoa até ela responder", async () => {
    const { id } = await abrir();
    await assumir(n1, id);
    await responder(n1, id, "Vou passar para o N2.");
    await encaminhar(n1, id, { equipeId: filas.get("Suporte – N2")!, responsavelId: n2.id });
    let c = await ler(id);
    expect(c.equipeId).toBe(filas.get("Suporte – N2"));
    expect(c.responsavelId).toBe(n2.id);
    expect(c.novoNaFilaDesde).not.toBeNull();
    expect(c.aguardandoAgenteDesde).not.toBeNull();

    // Outro agente responde: sai de Novos, mas continua aguardando o responsável.
    await responder(n1b, id, "Complementando.");
    c = await ler(id);
    expect(c.novoNaFilaDesde).toBeNull();
    expect(c.aguardandoAgenteDesde).not.toBeNull();
    await responder(n2, id, "Assumi, já respondo.");
    expect((await ler(id)).aguardandoAgenteDesde).toBeNull();
  });

  it("só a fila: sem responsável e de volta a Novos; pessoa fora da fila é recusada", async () => {
    const { id } = await abrir();
    await assumir(n1, id);
    await responder(n1, id, "Olá");
    await encaminhar(n1, id, { equipeId: filas.get("Suporte – N2")! });
    const c = await ler(id);
    expect(c.responsavelId).toBeNull();
    expect(c.novoNaFilaDesde).not.toBeNull();
    await expect(encaminhar(n1, id, { equipeId: filas.get("CS")!, responsavelId: n2.id })).rejects.toThrow(/agente ativo desta fila/);
  });
});

describe("status (critério 3)", () => {
  it("resolver exige responsável; não existe Cancelado (D-117); encerrado só aceita nota", async () => {
    const { id } = await abrir();
    await expect(alterarStatus(n1, id, "RESOLVIDO")).rejects.toThrow(/Assuma o ticket/); // D-079: sem agente, nenhum status muda
    await assumir(n1, id); // D-079: o status só muda com agente
    await expect(alterarStatus(n1, id, "CANCELADO" as StatusChamado)).rejects.toThrow(/Status inválido/);
    await banco.chamado.update({ where: { id: id }, data: { status: "FECHADO", fechadoEm: new Date() } });
    await expect(alterarStatus(n1, id, "EM_ATENDIMENTO")).rejects.toThrow(ErroValidacao);
    await expect(responder(n1, id, "Oi")).rejects.toThrow(/só aceita nota/);
    await expect(registrarNotaInterna(n1, id, "Registro interno.")).resolves.toBeUndefined();
  });
});

describe("nota interna (critério 7)", () => {
  it("só o autor edita; com comentarios.editar_de_outros, qualquer uma; versão anterior guardada", async () => {
    const { id } = await abrir();
    await registrarNotaInterna(n1, id, "Primeira versão");
    const nota = await banco.interacao.findFirstOrThrow({ where: { chamadoId: id, tipo: "NOTA_INTERNA" } });
    await expect(editarNotaInterna(n1b, nota.id, "Mexendo na nota dos outros")).rejects.toThrow(ErroPermissao);
    await editarNotaInterna(supervisor, nota.id, "Corrigida pelo supervisor");
    expect((await banco.interacao.findUniqueOrThrow({ where: { id: nota.id } })).texto).toBe("Corrigida pelo supervisor");
    expect((await banco.interacaoVersao.findFirstOrThrow({ where: { interacaoId: nota.id } })).textoAnterior).toBe("Primeira versão");
  });
});

describe("interação do agente com ticket Novo atribui a ele (03/12/2026)", () => {
  const eventos = (id: string) => banco.interacao.count({ where: { chamadoId: id, evento: "RESPONSAVEL_ALTERADO" } });

  it("nota interna: quem escreve vira o agente e o ticket vai para Em atendimento; a nota de outro não troca", async () => {
    const { id } = await abrir();
    const antes = await ler(id);
    await registrarNotaInterna(n1b, id, "Vou olhar este.");
    const depois = await ler(id);
    expect(depois).toMatchObject({ responsavelId: n1b.id, status: "EM_ATENDIMENTO" });
    expect(depois.versao).toBe(antes.versao + 1);
    expect(await eventos(id)).toBe(1);
    await registrarNotaInterna(n1, id, "Comentário de outro agente.");
    expect(await ler(id)).toMatchObject({ responsavelId: n1b.id });
    expect(await eventos(id)).toBe(1);
  });

  it("alterar os dados (urgência) atribui", async () => {
    const { id } = await abrir();
    await alterarDados(n1b, id, { urgencia: "URGENTE" });
    expect(await ler(id)).toMatchObject({ responsavelId: n1b.id, status: "EM_ATENDIMENTO", urgencia: "URGENTE" });
  });

  it("agendar o retorno atribui (antes era recusado sem agente) e não duplica eventos", async () => {
    const { id } = await abrir();
    await agendarRetorno(n1b, id, new Date(Date.now() + 86_400_000));
    expect(await ler(id)).toMatchObject({ responsavelId: n1b.id, status: "EM_ATENDIMENTO" });
    expect(await eventos(id)).toBe(1);
  });

  it("ticket que já tem agente não muda de agente", async () => {
    const { id } = await abrir();
    await assumir(n1, id);
    await alterarDados(n1b, id, { urgencia: "URGENTE" });
    await registrarNotaInterna(n1b, id, "Só um comentário.");
    expect(await ler(id)).toMatchObject({ responsavelId: n1.id });
  });

  it("ticket sem agente fora de Novo (legado) não é atribuído", async () => {
    const { id } = await abrir();
    await banco.chamado.update({ where: { id }, data: { status: "AGUARDANDO_CLIENTE" } });
    await registrarNotaInterna(n1b, id, "Nota em ticket antigo.");
    expect(await ler(id)).toMatchObject({ responsavelId: null, status: "AGUARDANDO_CLIENTE" });
  });
});

describe("edição simultânea (critério 14)", () => {
  it("versão desatualizada é recusada", async () => {
    const { id } = await abrir();
    const { versao } = (await ler(id)) as { versao: number };
    const r = await alterarDados(n1, id, { urgencia: "URGENTE" }, versao);
    expect("versao" in r && r.versao).toBe(versao + 1);
    await expect(alterarDados(n1b, id, { urgencia: "NORMAL" }, versao)).rejects.toThrow(MENSAGEM_VERSAO);
    expect(await banco.interacao.count({ where: { chamadoId: id, evento: "URGENCIA_ALTERADA" } })).toBe(1);
  });
});

describe("vazamento para o cliente (critério 6)", () => {
  it("nota interna, campo interno e chamado interno nunca saem da leitura do cliente", async () => {
    const { id } = await abrir({ campos: { [campoObrigatorioId]: "B", [campoInternoId]: "BASE_SECRETA" } });
    await registrarNotaInterna(n1, id, "NOTA_SECRETA cliente difícil");
    await responder(n1, id, "Resposta pública ao cliente");
    const linha = await linhaDoTempoDoCliente(clienteId, id);
    const tudo = JSON.stringify(linha);
    expect(tudo).not.toContain("NOTA_SECRETA");
    expect(tudo).toContain("Resposta pública ao cliente");
    const dados = await chamadoParaCliente(clienteId, id);
    expect(JSON.stringify(dados)).not.toContain("BASE_SECRETA");
    expect(dados?.campos).toEqual([expect.objectContaining({ valor: "B" })]);
    const interno = await abrir({ interno: true });
    expect(await chamadoParaCliente(clienteId, interno.id)).toBeNull();
    expect(await linhaDoTempoDoCliente(clienteId, interno.id)).toBeNull();
  });

  it("cancelamento antigo (antes da D-117): motivo e autor do evento não saem; só o rótulo do portal", async () => {
    const { id } = await abrir();
    await banco.interacao.create({ data: { chamadoId: id, autorId: n1.id, tipo: "EVENTO", evento: "STATUS_ALTERADO", antes: { status: "EM_ATENDIMENTO" }, depois: { status: "CANCELADO", motivo: "MOTIVO_INTERNO_SECRETO" } } });
    const linha = await linhaDoTempoDoCliente(clienteId, id);
    expect(JSON.stringify(linha)).not.toContain("MOTIVO_INTERNO_SECRETO");
    expect(linha).toContainEqual(expect.objectContaining({ tipo: "status", rotulo: "Cancelado" }));
    expect(linha?.find((i) => i.tipo === "status")).not.toHaveProperty("autor");
  });
});

describe("posse na leitura do cliente (auditoria M2)", () => {
  it("outro cliente da mesma empresa não vê; solicitante adicional e gestor com escopo da empresa veem; id inválido = null", async () => {
    const { id } = await abrir();
    expect(await chamadoParaCliente(outroClienteId, id)).toBeNull();
    expect(await chamadoParaCliente(outroClienteId, "nao-e-uuid")).toBeNull();

    await adicionarSolicitante(n1, id, outroClienteId);
    expect(await chamadoParaCliente(outroClienteId, id)).not.toBeNull();

    const gestor = await banco.pessoa.create({
      data: {
        nome: "Gestor",
        email: `g-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get("Clientes Gestores")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: orgId, gestor: true } },
      },
    });
    expect(await chamadoParaCliente(gestor.id, id)).not.toBeNull();
  });
});

describe("solicitantes adicionais (auditoria M1, D-060)", () => {
  it("cliente de outra empresa não entra; agente também não, em chamado público", async () => {
    const { id } = await abrir();
    const outraOrg = await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: "Outra", razaoSocial: "Outra Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0003") },
    });
    const deFora = await cliente([outraOrg.id]);
    await expect(adicionarSolicitante(n1, id, deFora.id)).rejects.toThrow(/não pode ser solicitante/);
    await expect(adicionarSolicitante(n1, id, n2.id)).rejects.toThrow(/não pode ser solicitante/);
    expect(await banco.chamadoSolicitante.count({ where: { chamadoId: id } })).toBe(0);
  });
});

describe("público ou interno no bloco do Solicitante (D-129)", () => {
  it("troca nos dois sentidos com evento; interno some do cliente e público volta a aparecer", async () => {
    const { id } = await abrir();
    const v1 = await alterarVisibilidade(n1, id, true);
    expect((await ler(id)).interno).toBe(true);
    expect(await chamadoParaCliente(clienteId, id)).toBeNull();
    await alterarVisibilidade(n1, id, false, v1.versao);
    expect((await ler(id)).interno).toBe(false);
    expect(await chamadoParaCliente(clienteId, id)).not.toBeNull();
    const eventos = await banco.interacao.findMany({ where: { chamadoId: id, evento: "VISIBILIDADE_ALTERADA" }, orderBy: { criadoEm: "asc" } });
    expect(eventos.map((e) => e.depois)).toEqual([{ interno: true }, { interno: false }]);
  });

  it("a mesma escolha não gera evento; versão velha, ticket fechado e falta de permissão são recusados", async () => {
    const { id } = await abrir();
    await alterarVisibilidade(n1, id, false);
    expect(await banco.interacao.count({ where: { chamadoId: id, evento: "VISIBILIDADE_ALTERADA" } })).toBe(0);
    await expect(alterarVisibilidade(n1, id, true, 999)).rejects.toThrow(MENSAGEM_VERSAO);
    const semEditar = { ...n1, permissoes: new Set([...n1.permissoes].filter((p) => p !== "chamados.editar")) } as PessoaLogada;
    await expect(alterarVisibilidade(semEditar, id, true)).rejects.toThrow(ErroPermissao);
    await banco.chamado.update({ where: { id }, data: { status: "FECHADO" } });
    await expect(alterarVisibilidade(n1, id, true)).rejects.toThrow(/só aceita nota interna/);
  });

  it("ticket com agente como solicitante (principal ou adicional) não fica público", async () => {
    const proprio = await abrirChamado(n1, { paraMim: true, solicitanteId: clienteId, assunto: "Pedido interno de agente", descricao: "x" });
    if (!("id" in proprio)) throw new Error(JSON.stringify(proprio.erros));
    await expect(alterarVisibilidade(n1, proprio.id, false)).rejects.toThrow(/só pode ser solicitante de ticket interno/);
    const comAdicional = await abrir({ interno: true });
    await adicionarSolicitante(n1, comAdicional.id, n2.id);
    await expect(alterarVisibilidade(n1, comAdicional.id, false)).rejects.toThrow(/só pode ser solicitante de ticket interno/);
    expect((await ler(comAdicional.id)).interno).toBe(true);
  });
});
