// Casos de borda da Etapa 1 (acesso): pessoa excluída em cada fluxo, recusa de quem já foi aprovado, convite
// concorrente, CNPJ alfanumérico no primeiro acesso, cliente comum x gestor, perfil trocado durante a sessão,
// enumeração de e-mail no login e limite de "esqueci a senha". Dados fictícios com sufixo aleatório.
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { completarCnpj, formatarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { listarOrganizacoes, salvarOrganizacao } from "@/modulos/organizacoes/servico";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { alterarPerfilDaPessoa, desbloquearPessoa, bloquearPessoa, excluirPessoa, listarPessoas } from "@/modulos/pessoas/servico";
import { criarRegra } from "@/modulos/configuracoes/servico";
import { aprovarAgente, aprovarCliente, conferirContato, listarFila, recusar } from "./aprovacoes";
import { aceitarConvite, enviarConvite, hashDoToken } from "./convite";
import { antesDeCriarSessao } from "./ganchos";
import { inicializarFabrica } from "./inicializacao";
import { concluirPrimeiroAcessoAgente, concluirPrimeiroAcessoCliente } from "./primeiro-acesso";
import { carregarPessoaLogada } from "./sessao";

const perfis = new Map<string, string>();
beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
});
afterAll(() => banco.$disconnect());

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

function idToken(carga: Record<string, unknown>) {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "RS256" })}.${b64(carga)}.x`;
}

async function novaPessoaGoogle(opcoes: { agente: boolean; dominio?: string }) {
  const email = opcoes.agente ? `ag-${randomUUID()}@conciliadorcontabil.com.br` : `cl-${randomUUID()}@${opcoes.dominio ?? "cliente.exemplo"}`;
  const pessoa = await banco.pessoa.create({ data: { nome: "Pessoa Google", email, situacaoAcesso: "PRIMEIRO_ACESSO" } });
  await banco.contaAcesso.create({
    data: {
      pessoaId: pessoa.id,
      provedor: "google",
      idContaProvedor: randomUUID(),
      tokenIdentidade: idToken({ email, email_verified: true, ...(opcoes.agente ? { hd: "conciliadorcontabil.com.br" } : {}) }),
    },
  });
  return pessoa;
}

async function agente(perfil: string, senha?: string) {
  const p = await banco.pessoa.create({
    data: { nome: `Agente ${perfil}`, email: `a-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfis.get(perfil)!, situacaoAcesso: "ATIVA" },
  });
  if (senha) {
    await banco.contaAcesso.create({ data: { pessoaId: p.id, provedor: "credential", idContaProvedor: p.id, senha: await hashPassword(senha) } });
  }
  return (await carregarPessoaLogada(p.id))!;
}

let seq = Math.floor(Math.random() * 1e8);
const cnpjNumerico = () => completarCnpj(String(++seq).padStart(8, "0") + "0009");
/** CNPJ alfanumérico válido (IN RFB 2.229/2024): 12 posições com letras e dígitos + 2 DV. */
function cnpjAlfanumerico() {
  const alfabeto = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const base = "ZX" + [...randomBytes(10)].map((b) => alfabeto[b % alfabeto.length]).join("");
  return completarCnpj(base);
}
const empresa = (cnpjCpf = cnpjNumerico()) =>
  banco.organizacao.create({ data: { tipo: "EMPRESA", nomeFantasia: "Empresa Borda", razaoSocial: "Empresa Borda Ltda", cnpjCpf } });

/** Se recusar, que seja com erro de regra (mensagem na tela), nunca com erro cru do banco. */
async function semErroCruDoBanco(p: Promise<unknown>) {
  const erro = await p.then(
    () => null,
    (e: unknown) => e,
  );
  if (erro) expect(erro instanceof ErroValidacao || erro instanceof ErroPermissao, `erro inesperado: ${String(erro)}`).toBe(true);
}

// ─── Pessoa excluída ────────────────────────────────────────────────────────

describe("pessoa excluída em cada fluxo", () => {
  it("não conclui primeiro acesso (cliente nem agente)", async () => {
    const cliente = await novaPessoaGoogle({ agente: false });
    const ag = await novaPessoaGoogle({ agente: true });
    await banco.pessoa.updateMany({ where: { id: { in: [cliente.id, ag.id] } }, data: { excluidoEm: new Date() } });
    await expect(concluirPrimeiroAcessoCliente(cliente.id, { empresa: "X Ltda", cnpj: cnpjNumerico() })).rejects.toThrow(ErroValidacao);
    await expect(concluirPrimeiroAcessoAgente(ag.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroValidacao);
  });

  it("some da fila e não é aprovada nem recusada", async () => {
    const admin = await agente("Administradores");
    const cliente = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(cliente.id, { empresa: "Excluída Ltda", cnpj: cnpjNumerico() });
    const ag = await novaPessoaGoogle({ agente: true });
    await concluirPrimeiroAcessoAgente(ag.id, perfis.get("Suporte – N1")!);
    await banco.pessoa.updateMany({ where: { id: { in: [cliente.id, ag.id] } }, data: { excluidoEm: new Date() } });

    const fila = await listarFila(admin);
    expect(fila.clientes.some((c) => c.id === cliente.id)).toBe(false);
    expect(fila.agentes.some((c) => c.id === ag.id)).toBe(false);
    await expect(aprovarCliente(admin, cliente.id)).rejects.toThrow(ErroValidacao);
    await expect(aprovarAgente(admin, ag.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroValidacao);
    await expect(recusar(admin, cliente.id, "motivo de teste")).rejects.toThrow(ErroValidacao);
  });

  it("novo contato excluído não pode ser 'conferido'", async () => {
    const admin = await agente("Administradores");
    const org = await empresa();
    const cliente = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(cliente.id, { empresa: "Qualquer", cnpj: org.cnpjCpf! });
    await banco.pessoa.update({ where: { id: cliente.id }, data: { excluidoEm: new Date() } });
    await expect(conferirContato(admin, cliente.id)).rejects.toThrow(ErroValidacao);
  });

  it("não recebe convite e não aceita convite enviado antes da exclusão", async () => {
    const admin = await agente("Administradores");
    const pessoa = await banco.pessoa.create({
      data: { nome: "Convidada", email: `c-${randomUUID()}@teste.exemplo`, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "CONVIDADA" },
    });
    const token = randomBytes(32).toString("base64url");
    await banco.convite.create({ data: { pessoaId: pessoa.id, tokenHash: hashDoToken(token), expiraEm: new Date(Date.now() + 3600_000) } });
    await excluirPessoa(admin, pessoa.id);
    await expect(aceitarConvite(token, "senha-nova-segura")).rejects.toThrow(ErroValidacao);
    await expect(enviarConvite(admin, pessoa.id)).rejects.toThrow(ErroValidacao);
    expect(await banco.contaAcesso.count({ where: { pessoaId: pessoa.id } })).toBe(0);
  });

  it("não entra pelo Google e a exclusão derruba as sessões abertas", async () => {
    const admin = await agente("Administradores");
    const alvo = await agente("Suporte – N1", "senha-do-alvo-123");
    const login = await autenticacao.api.signInEmail({ body: { email: alvo.email!, password: "senha-do-alvo-123" }, asResponse: true });
    const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    expect(await autenticacao.api.getSession({ headers: new Headers({ cookie }) })).not.toBeNull();

    await excluirPessoa(admin, alvo.id);
    expect(await autenticacao.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
    expect(await antesDeCriarSessao(alvo.id, "/callback/:id")).toBe(false);
    const recarregada = await carregarPessoaLogada(alvo.id);
    expect(recarregada?.permissoes.size).toBe(0);
  });
});

// ─── Recusa ─────────────────────────────────────────────────────────────────

describe("recusa de quem já passou pela fila", () => {
  it("agente já aprovado não pode ser recusado", async () => {
    const admin = await agente("Administradores");
    const p = await novaPessoaGoogle({ agente: true });
    await concluirPrimeiroAcessoAgente(p.id, perfis.get("Suporte – N1")!);
    await aprovarAgente(admin, p.id, perfis.get("Suporte – N1")!);
    await expect(recusar(admin, p.id, "mudei de ideia")).rejects.toThrow(ErroValidacao);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: p.id } })).situacaoAcesso).toBe("ATIVA");
  });

  it("cliente aprovado ou contato conferido não pode ser recusado; recusar duas vezes também não", async () => {
    const n2 = await agente("Suporte – N2");
    const aprovado = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(aprovado.id, { empresa: "Aprovado Ltda", cnpj: cnpjNumerico() });
    await aprovarCliente(n2, aprovado.id);
    await expect(recusar(n2, aprovado.id, "mudei de ideia")).rejects.toThrow(ErroValidacao);

    const org = await empresa();
    const conferido = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(conferido.id, { empresa: "Conferido", cnpj: org.cnpjCpf! });
    await conferirContato(n2, conferido.id);
    await expect(recusar(n2, conferido.id, "mudei de ideia")).rejects.toThrow(ErroValidacao);

    const recusado = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(recusado.id, { empresa: "Recusado Ltda", cnpj: cnpjNumerico() });
    await recusar(n2, recusado.id, "não identificado");
    await expect(recusar(n2, recusado.id, "de novo")).rejects.toThrow(ErroValidacao);
    await expect(aprovarCliente(n2, recusado.id)).rejects.toThrow(ErroValidacao);
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: recusado.id, evento: "PESSOA_RECUSADA" } })).toBe(1);
  });

  it("cliente que entrou por convite (sem CNPJ informado) não vira 'novo contato' nem é 'conferido'", async () => {
    const n2 = await agente("Suporte – N2");
    const pessoa = await banco.pessoa.create({
      data: { nome: "Por convite", email: `pc-${randomUUID()}@teste.exemplo`, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "ATIVA" },
    });
    expect((await listarFila(n2)).novosContatos.some((c) => c.id === pessoa.id)).toBe(false);
    await expect(conferirContato(n2, pessoa.id)).rejects.toThrow(ErroValidacao);
  });
});

// ─── Primeiro acesso: CNPJ alfanumérico e cliente comum x gestor ────────────

describe("primeiro acesso do cliente: CNPJ alfanumérico e escopo", () => {
  it("CNPJ alfanumérico existente, digitado em minúsculas e com pontuação, vincula como cliente comum", async () => {
    const cnpj = cnpjAlfanumerico();
    const org = await empresa(cnpj);
    const p = await novaPessoaGoogle({ agente: false });
    const digitado = formatarDocumento(cnpj).toLowerCase();
    expect(await concluirPrimeiroAcessoCliente(p.id, { empresa: "Alfa", cnpj: digitado })).toBe("VINCULADO");
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id }, include: { vinculos: true } });
    expect(depois.cnpjInformado).toBe(cnpj);
    expect(depois.vinculos).toEqual([expect.objectContaining({ organizacaoId: org.id, gestor: false })]);
  });

  it("CNPJ alfanumérico novo fica aguardando e a aprovação cria a empresa com ele", async () => {
    const cnpj = cnpjAlfanumerico();
    const p = await novaPessoaGoogle({ agente: false });
    expect(await concluirPrimeiroAcessoCliente(p.id, { empresa: "Nova Alfa Ltda", cnpj: formatarDocumento(cnpj) })).toBe("AGUARDANDO");
    await aprovarCliente(await agente("Suporte – N2"), p.id);
    const org = await banco.organizacao.findUniqueOrThrow({ where: { cnpjCpf: cnpj } });
    expect(org.situacao).toBe("EM_IMPLANTACAO");
  });

  it("CNPJ alfanumérico com dígito verificador errado é recusado", async () => {
    const cnpj = cnpjAlfanumerico();
    const errado = cnpj.slice(0, 13) + String((Number(cnpj[13]) + 1) % 10);
    const p = await novaPessoaGoogle({ agente: false });
    await expect(concluirPrimeiroAcessoCliente(p.id, { empresa: "Errado", cnpj: errado })).rejects.toThrow(ErroValidacao);
  });

  it("regra de associação com perfil Clientes Gestores no domínio não promove quem entra sozinho", async () => {
    const admin = await agente("Administradores");
    const org = await empresa();
    const dominio = `${randomUUID().slice(0, 8)}.exemplo`;
    await criarRegra(admin, { dominio, organizacaoId: org.id, perfilAcessoId: perfis.get("Clientes Gestores")!, classificacaoId: null });
    const p = await novaPessoaGoogle({ agente: false, dominio });
    await concluirPrimeiroAcessoCliente(p.id, { empresa: "Qualquer", cnpj: org.cnpjCpf! });
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id }, include: { perfilAcesso: true, vinculos: true } });
    expect(depois.perfilAcesso?.escopoChamadosCliente).toBe("PROPRIOS");
    expect(depois.vinculos.every((v) => !v.gestor)).toBe(true);
  });

  it("empresa cadastrada depois do primeiro acesso: aprovação vincula como comum mesmo havendo gestor", async () => {
    const n1ComAprovacao = await banco.perfilAcesso.create({
      data: {
        nome: `Aprova sem cadastrar ${randomUUID()}`,
        tipo: "AGENTE",
        permissoes: { create: [{ chave: "pessoas.ver" }, { chave: "pessoas.aprovar_cliente" }] },
      },
    });
    perfis.set(n1ComAprovacao.nome, n1ComAprovacao.id);
    const aprovador = await agente(n1ComAprovacao.nome);

    const cnpj = cnpjNumerico();
    const p = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(p.id, { empresa: "Tardia Ltda", cnpj });
    // Sem a empresa e sem organizacoes.cadastrar: recusa.
    await expect(aprovarCliente(aprovador, p.id)).rejects.toThrow(ErroPermissao);

    const org = await empresa(cnpj);
    await banco.pessoa.create({
      data: {
        nome: "Gestor existente",
        email: `g-${randomUUID()}@teste.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get("Clientes Gestores")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: org.id, gestor: true } },
      },
    });
    const fila = await listarFila(aprovador);
    expect(fila.clientes.find((c) => c.id === p.id)?.empresaCadastrada?.id).toBe(org.id);
    await aprovarCliente(aprovador, p.id);
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id }, include: { perfilAcesso: true, vinculos: true } });
    expect(depois.perfilAcesso?.escopoChamadosCliente).toBe("PROPRIOS");
    expect(depois.vinculos).toEqual([expect.objectContaining({ organizacaoId: org.id, gestor: false })]);
  });

  it("CNPJ de empresa excluída: aprovar não pode estourar erro cru do banco", async () => {
    const admin = await agente("Administradores");
    const cnpj = cnpjNumerico();
    await empresa(cnpj).then((o) => banco.organizacao.update({ where: { id: o.id }, data: { excluidoEm: new Date() } }));
    const p = await novaPessoaGoogle({ agente: false });
    // Empresa excluída não conta como existente: a pessoa fica aguardando.
    expect(await concluirPrimeiroAcessoCliente(p.id, { empresa: "Reaberta Ltda", cnpj })).toBe("AGUARDANDO");
    // Aprovar tenta criar outra empresa com o mesmo CNPJ (único no banco). Deve virar erro de regra ou dar certo.
    await semErroCruDoBanco(aprovarCliente(admin, p.id));
  });
});

// ─── Convite concorrente ────────────────────────────────────────────────────

async function convidadaComToken() {
  const pessoa = await banco.pessoa.create({
    data: { nome: "Convidada Concorrente", email: `cc-${randomUUID()}@teste.exemplo`, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "CONVIDADA" },
  });
  const token = randomBytes(32).toString("base64url");
  await banco.convite.create({ data: { pessoaId: pessoa.id, tokenHash: hashDoToken(token), expiraEm: new Date(Date.now() + 3600_000) } });
  return { pessoa, token };
}

describe("convite: uso único e reenvio", () => {
  it("dois aceites simultâneos do mesmo link: só um passa", async () => {
    const { pessoa, token } = await convidadaComToken();
    const resultados = await Promise.allSettled([
      aceitarConvite(token, "senha-um-segura"),
      aceitarConvite(token, "senha-dois-segura"),
      aceitarConvite(token, "senha-tres-segura"),
    ]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await banco.contaAcesso.count({ where: { pessoaId: pessoa.id, provedor: "credential" } })).toBe(1);
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: pessoa.id, evento: "CONVITE_ACEITO" } })).toBe(1);
  });

  it("link antigo não é aceito depois do reenvio", async () => {
    const admin = await agente("Administradores");
    const { pessoa, token } = await convidadaComToken();
    await enviarConvite(admin, pessoa.id);
    await expect(aceitarConvite(token, "senha-nova-segura")).rejects.toThrow(ErroValidacao);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } })).situacaoAcesso).toBe("CONVIDADA");
  });

  it("depois de aceito, reenviar é recusado (a pessoa já tem acesso)", async () => {
    const admin = await agente("Administradores");
    const { pessoa, token } = await convidadaComToken();
    await aceitarConvite(token, "senha-nova-segura");
    await expect(enviarConvite(admin, pessoa.id)).rejects.toThrow(ErroValidacao);
  });

  it("bloquear invalida o convite pendente; desbloquear sem conta volta para SEM_ACESSO", async () => {
    const admin = await agente("Administradores");
    const { pessoa, token } = await convidadaComToken();
    await bloquearPessoa(admin, pessoa.id);
    await expect(aceitarConvite(token, "senha-nova-segura")).rejects.toThrow(ErroValidacao);
    await desbloquearPessoa(admin, pessoa.id);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } })).situacaoAcesso).toBe("SEM_ACESSO");
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: pessoa.id, evento: "PESSOA_DESBLOQUEADA" } })).toBe(1);
  });

  it("reenvio simultâneo ao aceite não deixa quem já criou a senha preso em CONVIDADA", async () => {
    // Varre atrasos para cruzar o reenvio com o aceite. Invariante: se o aceite passou, a pessoa consegue entrar
    // com a senha que criou (situação ATIVA), mesmo que um reenvio tenha rodado ao mesmo tempo.
    const admin = await agente("Administradores");
    const contexto = await autenticacao.$context;
    const inicio = Date.now();
    await contexto.password.hash("medir-o-tempo-do-hash");
    const tempoHash = Date.now() - inicio;

    const problemas: string[] = [];
    for (let atraso = Math.max(0, tempoHash - 10); atraso <= tempoHash + 40; atraso += 2) {
      const { pessoa, token } = await convidadaComToken();
      const [aceite, reenvio] = await Promise.allSettled([
        aceitarConvite(token, "senha-nova-segura"),
        new Promise((r) => setTimeout(r, atraso)).then(() => enviarConvite(admin, pessoa.id)),
      ]);
      const final = await banco.pessoa.findUniqueOrThrow({ where: { id: pessoa.id } });
      if (aceite.status === "fulfilled" && final.situacaoAcesso !== "ATIVA") {
        problemas.push(`atraso ${atraso} ms: aceite ok, reenvio ${reenvio.status}, situação final ${final.situacaoAcesso}`);
      }
    }
    expect(problemas).toEqual([]);
  }, 120_000);
});

// ─── Sessão: perfil trocado e situação mudada no meio ───────────────────────

async function entrarComSenha(email: string, senha: string) {
  const login = await autenticacao.api.signInEmail({ body: { email, password: senha }, asResponse: true });
  expect(login.status).toBe(200);
  return login.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
}

async function pessoaDaSessao(cookie: string) {
  const sessao = await autenticacao.api.getSession({ headers: new Headers({ cookie }) });
  return sessao ? carregarPessoaLogada(sessao.user.id) : null;
}

describe("perfil trocado durante a sessão", () => {
  it("rebaixar de N2 para N1 vale na próxima requisição, sem novo login", async () => {
    const admin = await agente("Administradores");
    const alvo = await agente("Suporte – N2", "senha-do-alvo-123");
    const cookie = await entrarComSenha(alvo.email!, "senha-do-alvo-123");
    const antes = (await pessoaDaSessao(cookie))!;
    expect(antes.permissoes.has("organizacoes.cadastrar")).toBe(true);

    await alterarPerfilDaPessoa(admin, alvo.id, perfis.get("Suporte – N1")!);
    const depois = (await pessoaDaSessao(cookie))!;
    expect(depois.permissoes.has("organizacoes.cadastrar")).toBe(false);
    await expect(salvarOrganizacao(depois, null, form({ nomeFantasia: "Após rebaixar", razaoSocial: "X Ltda" }))).rejects.toThrow(ErroPermissao);
  });

  it("permissão retirada do perfil (edição da matriz) vale na hora para quem já está logado", async () => {
    const admin = await agente("Administradores");
    const perfil = await banco.perfilAcesso.create({
      data: { nome: `Temporário ${randomUUID()}`, tipo: "AGENTE", permissoes: { create: [{ chave: "pessoas.ver" }, { chave: "organizacoes.ver" }] } },
    });
    perfis.set(perfil.nome, perfil.id);
    const alvo = await agente(perfil.nome, "senha-do-alvo-123");
    const cookie = await entrarComSenha(alvo.email!, "senha-do-alvo-123");
    await expect(listarOrganizacoes((await pessoaDaSessao(cookie))!, {})).resolves.toBeTruthy();

    const { atualizarPerfil } = await import("@/modulos/permissoes/perfis");
    await atualizarPerfil(admin, perfil.id, { nome: perfil.nome, descricao: null, escopoChamadosCliente: null, padrao: false, chaves: ["pessoas.ver"] });
    await expect(listarOrganizacoes((await pessoaDaSessao(cookie))!, {})).rejects.toThrow(ErroPermissao);
    await expect(listarPessoas((await pessoaDaSessao(cookie))!, {})).resolves.toBeTruthy();
  });
});

// ─── Agente aguardando aprovação (critério 14, camada de serviço) ───────────

describe("agente aguardando aprovação não executa nenhuma ação", () => {
  it("mesmo com um perfil gravado, as permissões ficam vazias e os serviços recusam", async () => {
    const p = await novaPessoaGoogle({ agente: true });
    await concluirPrimeiroAcessoAgente(p.id, perfis.get("Suporte – N2")!);
    // Simula um perfil gravado por engano: a situação é que manda.
    await banco.pessoa.update({ where: { id: p.id }, data: { perfilAcessoId: perfis.get("Administradores") } });
    const logada = (await carregarPessoaLogada(p.id))!;
    expect(logada.permissoes.size).toBe(0);
    await expect(listarPessoas(logada, {})).rejects.toThrow(ErroPermissao);
    await expect(listarOrganizacoes(logada, {})).rejects.toThrow(ErroPermissao);
    await expect(listarFila(logada)).rejects.toThrow(ErroPermissao);
    await expect(enviarConvite(logada, p.id)).rejects.toThrow(ErroPermissao);
    await expect(aprovarAgente(logada, p.id, perfis.get("Suporte – N2")!)).rejects.toThrow(ErroPermissao);
  });
});

describe("cliente ativo não executa ações do atendimento (critério 5, camada de serviço)", () => {
  it("gestor ou comum: listas, fila, convite e cadastro recusados", async () => {
    const org = await empresa();
    for (const perfil of ["Clientes", "Clientes Gestores"]) {
      const c = await banco.pessoa.create({
        data: {
          nome: `Cliente ${perfil}`,
          email: `cli-${randomUUID()}@teste.exemplo`,
          tipo: "CLIENTE",
          perfilAcessoId: perfis.get(perfil)!,
          situacaoAcesso: "ATIVA",
          vinculos: { create: { organizacaoId: org.id, gestor: perfil === "Clientes Gestores" } },
        },
      });
      const logado = (await carregarPessoaLogada(c.id))!;
      await expect(listarPessoas(logado, {})).rejects.toThrow(ErroPermissao);
      await expect(listarOrganizacoes(logado, {})).rejects.toThrow(ErroPermissao);
      await expect(listarFila(logado)).rejects.toThrow(ErroPermissao);
      await expect(enviarConvite(logado, c.id)).rejects.toThrow(ErroPermissao);
      await expect(salvarOrganizacao(logado, org.id, form({ nomeFantasia: "Pelo cliente", razaoSocial: "X Ltda" }))).rejects.toThrow(ErroPermissao);
      await expect(conferirContato(logado, c.id)).rejects.toThrow(ErroPermissao);
    }
  });
});

// ─── Login e "esqueci a senha" ──────────────────────────────────────────────

const requisicao = (caminho: string, corpo: unknown, ip: string) =>
  autenticacao.handler(
    new Request(`http://localhost:3000/api/auth${caminho}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-forwarded-for": ip },
      body: JSON.stringify(corpo),
    }),
  );
const ipAleatorio = () => `10.251.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

describe("login não revela se o e-mail existe (critério 3)", () => {
  it("bloqueada ou sem acesso com a senha CERTA respondem igual a e-mail inexistente", async () => {
    const senha = "senha-correta-123";
    const respostas: Record<string, { status: number; corpo: unknown }> = {};
    for (const situacao of ["BLOQUEADA", "SEM_ACESSO"] as const) {
      const pessoa = await banco.pessoa.create({
        data: { nome: "Enumeração", email: `en-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfis.get("Suporte – N1")!, situacaoAcesso: situacao },
      });
      await banco.contaAcesso.create({ data: { pessoaId: pessoa.id, provedor: "credential", idContaProvedor: pessoa.id, senha: await hashPassword(senha) } });
      const r = await requisicao("/sign-in/email", { email: pessoa.email, password: senha }, ipAleatorio());
      respostas[situacao] = { status: r.status, corpo: await r.json() };
    }
    const inexistente = await requisicao("/sign-in/email", { email: `ne-${randomUUID()}@teste.exemplo`, password: senha }, ipAleatorio());
    const esperado = { status: inexistente.status, corpo: await inexistente.json() };
    expect(respostas.BLOQUEADA).toEqual(esperado);
    expect(respostas.SEM_ACESSO).toEqual(esperado);
  });
});

describe("esqueci a senha", () => {
  it("responde igual para e-mail existente e inexistente", async () => {
    const alvo = await agente("Suporte – N1", "senha-do-alvo-123");
    const existe = await requisicao("/request-password-reset", { email: alvo.email, redirectTo: "/redefinir-senha" }, ipAleatorio());
    const naoExiste = await requisicao("/request-password-reset", { email: `ne-${randomUUID()}@teste.exemplo`, redirectTo: "/redefinir-senha" }, ipAleatorio());
    expect(existe.status).toBe(naoExiste.status);
    expect(await existe.json()).toEqual(await naoExiste.json());
  });

  it("a 4ª solicitação em 10 minutos do mesmo IP é bloqueada", async () => {
    const ip = ipAleatorio();
    const status: number[] = [];
    for (let i = 0; i < 4; i++) {
      status.push((await requisicao("/request-password-reset", { email: `x-${randomUUID()}@teste.exemplo`, redirectTo: "/redefinir-senha" }, ip)).status);
    }
    expect(status.slice(0, 3).every((s) => s === 200)).toBe(true);
    expect(status[3]).toBe(429);
  });
});

// ─── Histórico (critério 9) ─────────────────────────────────────────────────

describe("histórico de acesso cobre cada fluxo (critério 9)", () => {
  it("primeiro acesso, convite enviado/aceito e TRUNCATE recusado", async () => {
    const p = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(p.id, { empresa: "Histórico Ltda", cnpj: cnpjNumerico() });
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: p.id, evento: "PRIMEIRO_ACESSO_CONCLUIDO" } })).toBe(1);

    const admin = await agente("Administradores");
    const convidada = await banco.pessoa.create({
      data: { nome: "Hist", email: `h-${randomUUID()}@teste.exemplo`, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "SEM_ACESSO" },
    });
    await enviarConvite(admin, convidada.id);
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: convidada.id, evento: "CONVITE_ENVIADO" } })).toBe(1);

    // TRUNCATE dentro de transação que sempre é desfeita: se o gatilho falhar, nada é apagado.
    const SENTINELA = "desfazer";
    const erro = await banco
      .$transaction(async (tx) => {
        await tx.$executeRawUnsafe('TRUNCATE "historico_acesso"');
        throw new Error(SENTINELA);
      })
      .then(
        () => null,
        (e: unknown) => e as Error,
      );
    expect(erro?.message).not.toBe(SENTINELA);
    expect(String(erro?.message)).toContain("imutável");
  });
});
