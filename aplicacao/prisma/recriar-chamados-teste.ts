// npm run banco:recriar-chamados-teste [-- --gravar] [--quantidade=50] [--catalogo]
// SÓ PARA O BANCO LOCAL. Apaga TODOS os chamados (com a linha do tempo, que o banco protege contra exclusão: as travas
// são desligadas só dentro da transação), volta a numeração para #1 e abre chamados de teste novos, pelo serviço, nas
// empresas que têm banco de dados (DB) preenchido, com os contatos de cliente que elas já têm. Os chamados variam
// status, fila, urgência, origem e agendamento, e levam a tag "teste" para achar depois. Assuntos e textos são
// genéricos (nenhum dado de cliente vem daqui; empresa e contato vêm do próprio banco). Sem --gravar, só simula.
// --catalogo: troca também o catálogo de serviços pelo real (prisma/catalogo-servicos.ts, D-127), apagando os serviços atuais
// depois dos chamados. O assunto de cada chamado vem do serviço; os Novos ficam com serviço "a definir" (quem define é o N1) e
// os demais já têm o serviço que o N1 escolheria pelo assunto.
// Pedido do usuário em 03/12/2026 (D-094). Nunca rodar em produção: recusa se o banco não for local.
import "dotenv/config";
import { banco } from "@/lib/banco";
import { catalogoParaFormulario } from "@/modulos/chamados/leitura";
import { abrirChamado, agendarRetorno, aprovarSolucao, assumir, encaminhar, registrarNotaInterna, responder } from "@/modulos/chamados/servico";
import type { AutorDaAcao } from "@/modulos/permissoes/regras";
import { CATALOGO_SERVICOS, criarCatalogo } from "./catalogo-servicos";

const TAG = "teste";
const GRAVAR = process.argv.includes("--gravar");
const TROCAR_CATALOGO = process.argv.includes("--catalogo");
const QUANTIDADE = Math.min(200, Math.max(1, Number(process.argv.find((a) => a.startsWith("--quantidade="))?.split("=")[1] ?? 50) || 50));

const DESCRICAO = "Chamado de teste criado pelo script de chamados de teste. Texto genérico, sem dados de cliente.";
const ORIGENS = ["INTERNO", "EMAIL"] as const; // D-109: sem telefone; WhatsApp só com a API oficial
// Distribuição dos status (proporções de 50): Novo 10, Em atendimento 12, Aguardando 8, Resolvido 8, Fechado 12 (não existe Cancelado, D-117).
const PLANO = ["NOVO", "EM_ATENDIMENTO", "AGUARDANDO_CLIENTE", "EM_ATENDIMENTO", "NOVO", "RESOLVIDO", "FECHADO", "EM_ATENDIMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO", "FECHADO", "FECHADO"] as const;
// Filas de destino (por nome; as que não existirem ficam na fila de entrada).
const FILAS = ["Suporte – N1", "Suporte – N1", "Suporte – N2", "CS", "Adm/Financeiro", "Treinadores"];

function valorDeTeste(tipo: string, opcoes: string[]): string {
  if (tipo === "LISTA") return opcoes[0] ?? "";
  if (tipo === "DATA") return new Date().toISOString().slice(0, 10);
  if (tipo === "NUMERO") return "1";
  return "Teste";
}

function bancoLocal(): boolean {
  const url = process.env.DATABASE_URL ?? "";
  try {
    const host = new URL(url).hostname;
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  } catch {
    return false;
  }
}

/** Troca o catálogo pelo real: sem chamados no banco, nada mais aponta para os serviços (os campos ligados saem em cascata). */
async function trocarCatalogo(): Promise<number> {
  return banco.$transaction(async (tx) => {
    await tx.servico.updateMany({ data: { paiId: null } });
    await tx.servico.deleteMany({});
    return criarCatalogo(tx);
  });
}

/** Serviços do catálogo real com o id no banco e o assunto de exemplo. Falha se o catálogo do banco não for o real. */
async function servicosReais(): Promise<{ id: string; assunto: string }[]> {
  const ativos = await banco.servico.findMany({ where: { ativo: true }, select: { id: true, nome: true, pai: { select: { nome: true } } } });
  const porCaminho = new Map(ativos.map((s) => [`${s.pai?.nome ?? ""}|${s.nome}`, s.id]));
  return CATALOGO_SERVICOS.flatMap((g) =>
    g.filhos.map((f) => {
      const id = porCaminho.get(`${g.nome}|${f.nome}`);
      if (!id) throw new Error(`Serviço "${g.nome} › ${f.nome}" não está no banco: rode com --catalogo.`);
      return { id, assunto: f.assunto };
    }),
  );
}

async function apagarTodos(): Promise<number> {
  return banco.$transaction(async (tx) => {
    const total = await tx.chamado.count();
    // A linha do tempo é protegida por gatilhos (só inclusão). Desligados só aqui, dentro da transação, e religados antes do fim.
    await tx.$executeRawUnsafe(`ALTER TABLE "interacao" DISABLE TRIGGER "interacao_protecao"`);
    await tx.$executeRawUnsafe(`ALTER TABLE "interacao_versao" DISABLE TRIGGER "interacao_versao_sem_alteracao"`);
    await tx.$executeRawUnsafe(`DELETE FROM "interacao_versao"`);
    await tx.$executeRawUnsafe(`DELETE FROM "interacao"`);
    await tx.$executeRawUnsafe(`DELETE FROM "chamado"`);
    await tx.$executeRawUnsafe(`ALTER TABLE "interacao_versao" ENABLE TRIGGER "interacao_versao_sem_alteracao"`);
    await tx.$executeRawUnsafe(`ALTER TABLE "interacao" ENABLE TRIGGER "interacao_protecao"`);
    await tx.$executeRawUnsafe(`SELECT setval('chamado_numero_seq', 1, false)`);
    return total;
  });
}

/** Resolvido → Fechado com avaliação, como em aprovarSolucao, para contato que ainda não entra no portal (só teste). */
async function fecharComAvaliacao(chamadoId: string, solicitanteId: string, nota: number) {
  const agora = new Date();
  await banco.$transaction([
    banco.interacao.create({
      data: { chamadoId, autorId: solicitanteId, tipo: "EVENTO", evento: "STATUS_ALTERADO", antes: { status: "RESOLVIDO" }, depois: { status: "FECHADO", motivo: "Solução aprovada pelo cliente", nota } },
    }),
    banco.chamado.update({
      where: { id: chamadoId },
      data: { status: "FECHADO", fechadoEm: agora, avaliacaoNota: nota, avaliacaoComentario: "Avaliação de teste.", avaliadoEm: agora, versao: { increment: 1 } },
    }),
  ]);
}

async function principal() {
  if (!bancoLocal()) throw new Error("Recusado: DATABASE_URL não aponta para um banco local.");
  const email = process.env.ADMINISTRADOR_INICIAL_EMAIL;
  if (!email) throw new Error("ADMINISTRADOR_INICIAL_EMAIL não definido no .env.");
  const admin = await banco.pessoa.findFirst({
    where: { email, tipo: "AGENTE", situacaoAcesso: "ATIVA", excluidoEm: null },
    select: { id: true, perfilAcesso: { select: { permissoes: { select: { chave: true } } } } },
  });
  if (!admin) throw new Error("Administrador inicial ativo não encontrado.");
  const autor: AutorDaAcao = { id: admin.id, situacaoAcesso: "ATIVA", tipo: "AGENTE", permissoes: new Set(admin.perfilAcesso?.permissoes.map((p) => p.chave) ?? []) };

  const empresas = await banco.organizacao.findMany({
    where: { excluidoEm: null, bancoDados: { not: null } },
    orderBy: { nomeFantasia: "asc" },
    select: {
      id: true,
      bancoDados: true,
      vinculos: {
        where: { pessoa: { tipo: "CLIENTE", excluidoEm: null, situacaoAcesso: { in: ["SEM_ACESSO", "CONVIDADA", "ATIVA"] } } },
        select: { pessoaId: true },
      },
    },
  });
  const pares = empresas.flatMap((e) => e.vinculos.map((v) => ({ organizacaoId: e.id, db: e.bancoDados!, solicitanteId: v.pessoaId })));
  if (pares.length === 0) throw new Error("Nenhuma empresa com DB e contato de cliente utilizável.");
  const equipes = new Map((await banco.equipe.findMany({ where: { ativa: true }, select: { id: true, nome: true } })).map((e) => [e.nome, e.id]));
  const existentes = await banco.chamado.count();

  console.log(`Chamados atuais (serão apagados): ${existentes}`);
  console.log(`Empresas com DB: ${empresas.length} (${empresas.map((e) => e.bancoDados).join(", ")}); pares empresa/contato: ${pares.length}`);
  console.log(`Chamados a criar: ${QUANTIDADE}${TROCAR_CATALOGO ? "; o catálogo de serviços será trocado pelo real" : ""}`);
  if (!GRAVAR) {
    console.log("\nSimulação: nada foi alterado. Rode com -- --gravar para apagar e recriar.");
    return;
  }

  console.log(`Apagados: ${await apagarTodos()} (numeração volta para #1).`);
  if (TROCAR_CATALOGO) console.log(`Catálogo trocado: ${await trocarCatalogo()} serviços.`);
  const catalogo = await catalogoParaFormulario();
  const reais = await servicosReais();
  const tag = await banco.tag.upsert({ where: { nome: TAG }, create: { nome: TAG }, update: {}, select: { nome: true } });
  const contagem: Record<string, number> = {};
  for (let i = 0; i < QUANTIDADE; i++) {
    const par = pares[i % pares.length];
    const servico = reais[i % reais.length];
    const fim = PLANO[i % PLANO.length];
    // Novo: o N1 ainda não definiu o serviço. Os demais: o serviço que combina com o assunto.
    const servicoId = fim === "NOVO" ? undefined : servico.id;
    const campos = servicoId
      ? Object.fromEntries((catalogo.camposPorServico[servicoId] ?? []).filter((c) => c.obrigatorio).map((c) => [c.id, valorDeTeste(c.tipo, c.opcoes)]))
      : {};
    const r = await abrirChamado(autor, {
      solicitanteId: par.solicitanteId,
      organizacaoId: par.organizacaoId,
      servicoId,
      urgencia: i % 7 === 3 ? "URGENTE" : "NORMAL",
      assunto: servico.assunto,
      descricao: DESCRICAO,
      origem: ORIGENS[i % ORIGENS.length],
      tags: [tag.nome],
      campos,
    });
    if (!("id" in r)) throw new Error(`Falha ao abrir o chamado ${i + 1}: ${JSON.stringify(r.erros)}`);

    const fila = equipes.get(FILAS[i % FILAS.length]);
    if (fila && FILAS[i % FILAS.length] !== "Suporte – N1") await encaminhar(autor, r.id, { equipeId: fila });
    if (fim !== "NOVO") {
      await assumir(autor, r.id);
      if (fim === "EM_ATENDIMENTO") {
        await responder(autor, r.id, "Recebemos o seu pedido e estamos analisando. Retornamos em breve.", "RESPONDER");
        if (i % 3 === 1) await agendarRetorno(autor, r.id, new Date(Date.now() + ((i % 5) + 1) * 3 * 3_600_000));
        if (i % 4 === 0) await registrarNotaInterna(autor, r.id, "Nota interna de teste: conferir com o N2.");
      } else if (fim === "AGUARDANDO_CLIENTE") {
        await responder(autor, r.id, "Pode enviar o arquivo original para conferirmos?", "AGUARDAR_CLIENTE");
      } else if (fim === "RESOLVIDO" || fim === "FECHADO") {
        await responder(autor, r.id, "Ajustamos a configuração. Confira, por favor.", "RESOLVER");
        if (fim === "FECHADO") {
          const nota = [10, 9, 8, 6, 10][i % 5];
          try {
            await aprovarSolucao(par.solicitanteId, r.id, nota, "Avaliação de teste.");
          } catch {
            // O contato ainda não tem acesso ao portal: grava o que a aprovação gravaria (evento, Fechado e avaliação).
            await fecharComAvaliacao(r.id, par.solicitanteId, nota);
          }
        }
      }
    }
    contagem[fim] = (contagem[fim] ?? 0) + 1;
    console.log(`#${r.numero} ${fim.padEnd(18)} DB ${par.db}`);
  }
  console.log(`\nPronto: ${QUANTIDADE} chamados. ${Object.entries(contagem).map(([s, n]) => `${s} ${n}`).join(", ")}.`);
}

principal()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
