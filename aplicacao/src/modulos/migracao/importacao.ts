import "server-only";
import { banco } from "@/lib/banco";
import { vincularAEmpresaDosAgentes } from "@/modulos/organizacoes/servico";
import type { AgenteMovidesk } from "./agentes";
import type { ClienteMovidesk, EmpresaMovidesk } from "./empresas";

/**
 * Grava agentes vindos do Movidesk (D-045). Idempotente: quem já existe (mesmo e-mail, inclusive excluído) é pulado e
 * nunca alterado. Ativos entram SEM_ACESSO (o primeiro login pelo Google ativa); inativos entram BLOQUEADA.
 * Sem autor: o histórico registra a origem "importacao_movidesk".
 */

export interface ResultadoImportacao {
  criados: number;
  jaExistiam: number;
  bloqueados: number;
  /** Equipe da planilha que não existe no banco → quantos agentes ficaram sem ela. */
  equipesNaoEncontradas: Record<string, number>;
}

export async function perfisDeAgente(): Promise<Map<string, string>> {
  const perfis = await banco.perfilAcesso.findMany({ where: { tipo: "AGENTE" }, select: { id: true, nome: true } });
  return new Map(perfis.map((p) => [p.nome, p.id]));
}

export async function importarAgentes(agentes: AgenteMovidesk[]): Promise<ResultadoImportacao> {
  const perfis = await perfisDeAgente();
  const equipes = new Map(
    (await banco.equipe.findMany({ select: { id: true, nome: true } })).map((e) => [e.nome, e.id] as const),
  );
  const resultado: ResultadoImportacao = { criados: 0, jaExistiam: 0, bloqueados: 0, equipesNaoEncontradas: {} };

  for (const agente of agentes) {
    const perfilId = perfis.get(agente.perfil);
    if (!perfilId) throw new Error(`Perfil não encontrado: ${agente.perfil}`); // mapearAgentes já filtra
    const equipeIds: string[] = [];
    for (const nome of agente.equipes) {
      const id = equipes.get(nome);
      if (id) equipeIds.push(id);
      else resultado.equipesNaoEncontradas[nome] = (resultado.equipesNaoEncontradas[nome] ?? 0) + 1;
    }
    const situacaoAcesso = agente.ativo ? ("SEM_ACESSO" as const) : ("BLOQUEADA" as const);

    const criado = await banco.$transaction(async (tx) => {
      if (await tx.pessoa.findUnique({ where: { email: agente.email }, select: { id: true } })) return false;
      const pessoa = await tx.pessoa.create({
        data: {
          nome: agente.nome,
          email: agente.email,
          tipo: "AGENTE",
          perfilAcessoId: perfilId,
          situacaoAcesso,
          cargo: agente.cargo,
          codigoReferencia: agente.codigoReferencia,
          codigoReferenciaAdicional: agente.codigoReferenciaAdicional,
          ...(agente.fusoHorario ? { fusoHorario: agente.fusoHorario } : {}),
        },
      });
      if (equipeIds.length) {
        await tx.membroEquipe.createMany({ data: equipeIds.map((equipeId) => ({ pessoaId: pessoa.id, equipeId })) });
      }
      await vincularAEmpresaDosAgentes(tx, pessoa.id); // D-042
      await tx.historicoAcesso.create({
        data: {
          evento: "PESSOA_PERFIL_ALTERADO",
          pessoaAlvoId: pessoa.id,
          perfilAlvoId: perfilId,
          depois: { origem: "importacao_movidesk", perfil: agente.perfil, situacaoAcesso },
        },
      });
      return true;
    });

    if (!criado) resultado.jaExistiam++;
    else {
      resultado.criados++;
      if (!agente.ativo) resultado.bloqueados++;
    }
  }
  return resultado;
}

// ─── Empresas e clientes (D-046) ────────────────────────────────────────────

export interface ResultadoEmpresas {
  empresasCriadas: number;
  empresasJaExistiam: number;
  clientesCriados: number;
  clientesJaExistiam: number;
  clientesBloqueados: number;
  /** Nome do CS responsável sem agente correspondente → quantas empresas ficaram sem ele. */
  csNaoEncontrados: number;
  classificacoesNaoEncontradas: Record<string, number>;
}

export async function perfisDeCliente(): Promise<Map<string, { id: string; gestor: boolean }>> {
  const perfis = await banco.perfilAcesso.findMany({
    where: { tipo: "CLIENTE" },
    select: { id: true, nome: true, escopoChamadosCliente: true },
  });
  return new Map(perfis.map((p) => [p.nome, { id: p.id, gestor: p.escopoChamadosCliente === "ORGANIZACAO" }]));
}

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();

/** Agente pelo nome completo; se não houver, pelo primeiro nome, desde que só um agente o tenha. */
function localizarAgente(agentes: { id: string; nome: string }[], nome: string): string | null {
  const alvo = semAcento(nome);
  const exato = agentes.filter((a) => semAcento(a.nome) === alvo);
  if (exato.length === 1) return exato[0].id;
  const primeiro = alvo.split(/\s+/)[0];
  const porPrimeiro = agentes.filter((a) => semAcento(a.nome).split(/\s+/)[0] === primeiro);
  return porPrimeiro.length === 1 ? porPrimeiro[0].id : null;
}

/**
 * Idempotente: empresa já existente (mesmo CNPJ/CPF, ou sem documento com o mesmo nome e código de referência) e
 * cliente já existente (mesmo e-mail; sem e-mail, mesmo nome e código) são pulados e nunca alterados. O cliente novo
 * é vinculado às empresas importadas que não estejam excluídas.
 */
export async function importarEmpresasEClientes(
  empresas: EmpresaMovidesk[],
  clientes: ClienteMovidesk[],
): Promise<ResultadoEmpresas> {
  const perfis = await perfisDeCliente();
  const classificacoes = new Map(
    (await banco.classificacao.findMany({ select: { id: true, nome: true } })).map((c) => [c.nome, c.id] as const),
  );
  const agentes = await banco.pessoa.findMany({ where: { tipo: "AGENTE", excluidoEm: null }, select: { id: true, nome: true } });
  const r: ResultadoEmpresas = {
    empresasCriadas: 0,
    empresasJaExistiam: 0,
    clientesCriados: 0,
    clientesJaExistiam: 0,
    clientesBloqueados: 0,
    csNaoEncontrados: 0,
    classificacoesNaoEncontradas: {},
  };
  const classificacaoId = (nome: string | null) => {
    if (!nome) return null;
    const id = classificacoes.get(nome.toUpperCase());
    if (!id) r.classificacoesNaoEncontradas[nome] = (r.classificacoesNaoEncontradas[nome] ?? 0) + 1;
    return id ?? null;
  };

  const idPorNome = new Map<string, string>();
  for (const e of empresas) {
    const existente = await banco.organizacao.findFirst({
      where: e.cnpjCpf
        ? { cnpjCpf: e.cnpjCpf }
        : { tipo: "EMPRESA", cnpjCpf: null, nomeFantasia: e.nomeFantasia, codigoReferencia: e.codigoReferencia },
      select: { id: true, excluidoEm: true },
    });
    if (existente) {
      r.empresasJaExistiam++;
      if (!existente.excluidoEm) idPorNome.set(e.nomeFantasia, existente.id);
      continue;
    }
    const csResponsavelId = e.csResponsavel ? localizarAgente(agentes, e.csResponsavel) : null;
    if (e.csResponsavel && !csResponsavelId) r.csNaoEncontrados++;
    const criada = await banco.organizacao.create({
      data: {
        tipo: "EMPRESA",
        nomeFantasia: e.nomeFantasia,
        razaoSocial: e.razaoSocial,
        cnpjCpf: e.cnpjCpf,
        codigoReferencia: e.codigoReferencia,
        codigoReferenciaAdicional: e.codigoReferenciaAdicional,
        classificacaoId: classificacaoId(e.classificacao),
        emailPrincipal: e.emailPrincipal,
        telefonePrincipal: e.telefonePrincipal,
        cep: e.cep,
        logradouro: e.logradouro,
        numero: e.numero,
        complemento: e.complemento,
        bairro: e.bairro,
        cidade: e.cidade,
        uf: e.uf,
        situacao: e.ativo ? "ATIVO" : "INATIVO",
        observacoesInternas: e.observacoesInternas,
        bancoDados: e.bancoDados,
        bancoDados2: e.bancoDados2,
        layoutSistemaContabil: e.layoutSistemaContabil,
        cnpjCpfEmpresaContabil: e.cnpjCpfEmpresaContabil,
        extratoAutomatico: e.extratoAutomatico,
        pacoteConhecimento: e.pacoteConhecimento,
        csResponsavelId,
        vendedorResponsavel: e.vendedorResponsavel,
      },
      select: { id: true },
    });
    idPorNome.set(e.nomeFantasia, criada.id);
    r.empresasCriadas++;
  }

  for (const c of clientes) {
    const perfil = perfis.get(c.perfil);
    if (!perfil) throw new Error(`Perfil não encontrado: ${c.perfil}`); // mapearEmpresasEClientes já filtra
    const situacaoAcesso = c.ativo ? ("SEM_ACESSO" as const) : ("BLOQUEADA" as const);
    const organizacaoIds = c.empresas.map((n) => idPorNome.get(n)).filter((id): id is string => !!id);

    const criado = await banco.$transaction(async (tx) => {
      const existente = await tx.pessoa.findFirst({
        where: c.email ? { email: c.email } : { email: null, nome: c.nome, codigoReferencia: c.codigoReferencia, tipo: "CLIENTE" },
        select: { id: true },
      });
      if (existente) return false;
      const pessoa = await tx.pessoa.create({
        data: {
          nome: c.nome,
          email: c.email,
          tipo: "CLIENTE",
          perfilAcessoId: perfil.id,
          situacaoAcesso,
          cpf: c.cpf,
          cargo: c.cargo,
          classificacaoId: classificacaoId(c.classificacao),
          codigoReferencia: c.codigoReferencia,
          codigoReferenciaAdicional: c.codigoReferenciaAdicional,
          ...(c.fusoHorario ? { fusoHorario: c.fusoHorario } : {}),
          vinculos: { create: organizacaoIds.map((organizacaoId) => ({ organizacaoId, gestor: perfil.gestor })) },
        },
      });
      await tx.historicoAcesso.create({
        data: {
          evento: "PESSOA_PERFIL_ALTERADO",
          pessoaAlvoId: pessoa.id,
          perfilAlvoId: perfil.id,
          depois: { origem: "importacao_movidesk", perfil: c.perfil, situacaoAcesso },
        },
      });
      return true;
    });

    if (!criado) r.clientesJaExistiam++;
    else {
      r.clientesCriados++;
      if (!c.ativo) r.clientesBloqueados++;
    }
  }
  return r;
}
