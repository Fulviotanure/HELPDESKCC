// npm run banco:teste-portal [-- --gravar] [--mais-um-resolvido] [--cliente=email@exemplo.com]
// Com --cliente, os chamados são abertos em nome desse cliente ativo (primeira empresa dele), e não do administrador; entram também
// um Em atendimento e um Resolvido a mais, para a tela de Início e a lista do portal terem de tudo (D-089).
// Abre, pelo portal, chamados de teste em nome do administrador inicial, com a empresa dos agentes (D-042, D-048):
// um Novo, um Aguardando cliente, um Resolvido (para aprovar ou recusar) e um Fechado. Assunto "[Teste] ..." e tag
// "teste-portal" para achar e cancelar depois. Se o administrador não estiver vinculado à empresa dos agentes, cria
// o vínculo. Não roda de novo se já houver chamados com a tag, salvo com --mais-um-resolvido (abre só mais um Resolvido, para testar a avaliação). Sem --gravar, só simula. Nunca rodar em produção.
import "dotenv/config";
import { banco } from "@/lib/banco";
import { catalogoParaFormulario } from "@/modulos/chamados/leitura";
import { abrirChamadoPeloCliente, aprovarSolucao, assumir, responder } from "@/modulos/chamados/servico";
import type { AutorDaAcao } from "@/modulos/permissoes/regras";

const TAG = "teste-portal";

const TODOS = [
  { assunto: "[Teste] Divergência de saldo no extrato", descricao: "Chamado de teste do portal: fica como Novo.", fim: "NOVO" },
  { assunto: "[Teste] Falha na leitura do arquivo OFX", descricao: "Chamado de teste do portal: aguardando o cliente.", fim: "AGUARDANDO_CLIENTE" },
  { assunto: "[Teste] Dúvida sobre regra de rateio", descricao: "Chamado de teste do portal: resolvido, aguardando aprovação.", fim: "RESOLVIDO" },
  { assunto: "[Teste] Treinamento de usuário novo", descricao: "Chamado de teste do portal: aprovado e fechado.", fim: "FECHADO" },
] as const;
const MAIS_UM = process.argv.includes("--mais-um-resolvido");
const EMAIL_CLIENTE = process.argv.find((a) => a.startsWith("--cliente="))?.slice("--cliente=".length).toLowerCase() ?? null;
const EXTRAS_CLIENTE = [
  { assunto: "[Teste] Lançamento duplicado na conta 1.1.01", descricao: "Chamado de teste do portal: em atendimento.", fim: "EM_ATENDIMENTO" },
  { assunto: "[Teste] Ajuste no plano de contas", descricao: "Chamado de teste do portal: resolvido, aguardando aprovação.", fim: "RESOLVIDO" },
] as const;
const CHAMADOS = MAIS_UM ? [{ assunto: "[Teste] Conferência de conciliação mensal", descricao: "Chamado de teste do portal: resolvido, para testar a avaliação.", fim: "RESOLVIDO" } as const] : TODOS;

/** Valor de teste para um campo adicional obrigatório visível ao cliente. */
function valorDeTeste(tipo: string, opcoes: string[]): string {
  if (tipo === "LISTA") return opcoes[0] ?? "";
  if (tipo === "DATA") return new Date().toISOString().slice(0, 10);
  if (tipo === "NUMERO") return "1";
  return "Teste";
}

async function principal() {
  const gravar = process.argv.includes("--gravar");
  const email = process.env.ADMINISTRADOR_INICIAL_EMAIL;
  if (!email) throw new Error("ADMINISTRADOR_INICIAL_EMAIL não definido no .env.");
  const admin = await banco.pessoa.findFirst({
    where: { email, tipo: "AGENTE", situacaoAcesso: "ATIVA", excluidoEm: null },
    select: { id: true, perfilAcesso: { select: { permissoes: { select: { chave: true } } } } },
  });
  if (!admin) throw new Error("Administrador inicial ativo não encontrado.");
  // Autor das ações do lado do atendimento (assumir, responder), lido do banco como a sessão faria.
  const logado: AutorDaAcao = {
    id: admin.id,
    situacaoAcesso: "ATIVA",
    tipo: "AGENTE",
    permissoes: new Set(admin.perfilAcesso?.permissoes.map((p) => p.chave) ?? []),
  };
  if (!EMAIL_CLIENTE && !logado.permissoes.has("portal.usar_como_cliente")) throw new Error("O perfil do administrador não tem portal.usar_como_cliente: rode npm run banco:inicializar.");

  const cliente = EMAIL_CLIENTE
    ? await banco.pessoa.findFirst({
        where: { email: EMAIL_CLIENTE, tipo: "CLIENTE", situacaoAcesso: "ATIVA", excluidoEm: null },
        select: { id: true, vinculos: { select: { organizacaoId: true }, take: 1 } },
      })
    : null;
  if (EMAIL_CLIENTE && !cliente?.vinculos[0]) throw new Error("Cliente ativo com empresa vinculada não encontrado para esse e-mail (cadastre e aprove antes).");
  const solicitanteId = cliente?.id ?? admin.id;
  const empresa = cliente ? { id: cliente.vinculos[0].organizacaoId } : await banco.organizacao.findFirst({ where: { empresaDosAgentes: true, excluidoEm: null }, select: { id: true } });
  if (!empresa) throw new Error("Empresa dos agentes não cadastrada (D-042).");
  const jaExistem = await banco.chamado.count({ where: { solicitanteId, tags: { some: { tag: { nome: TAG } } } } });
  if (jaExistem && !MAIS_UM) {
    console.log(`Já existem ${jaExistem} chamados com a tag "${TAG}". Nada a fazer.`);
    return;
  }
  const vinculado = cliente || await banco.vinculoOrganizacao.findFirst({ where: { pessoaId: admin.id, organizacaoId: empresa.id } });

  const catalogo = await catalogoParaFormulario();
  const servico = catalogo.servicos[0];
  if (!servico) throw new Error("Nenhum serviço ativo no catálogo.");
  const campos = Object.fromEntries(
    (catalogo.camposPorServico[servico.id] ?? []).filter((c) => c.visivelCliente && c.obrigatorio).map((c) => [c.id, valorDeTeste(c.tipo, c.opcoes)]),
  );

  console.log(`Vínculo do administrador com a empresa dos agentes: ${vinculado ? "já existe" : "será criado"}`);
  console.log(`Serviço usado: ${servico.caminho}`);
  const lista: readonly { assunto: string; descricao: string; fim: string }[] = cliente && !MAIS_UM ? [...CHAMADOS, ...EXTRAS_CLIENTE] : CHAMADOS;
  console.log(`Chamados a abrir: ${lista.length} (${lista.map((c) => c.fim).join(", ")})`);
  if (!gravar) {
    console.log("\nSimulação: nada foi alterado. Rode com -- --gravar para abrir os chamados.");
    return;
  }

  if (!vinculado) await banco.vinculoOrganizacao.create({ data: { pessoaId: admin.id, organizacaoId: empresa.id } });
  const tag = await banco.tag.upsert({ where: { nome: TAG }, create: { nome: TAG }, update: {}, select: { id: true } });
  for (const c of lista) {
    const r = await abrirChamadoPeloCliente(solicitanteId, { organizacaoId: empresa.id, servicoId: servico.id, assunto: c.assunto, descricao: c.descricao, campos });
    if (!("id" in r)) throw new Error(`Falha ao abrir "${c.assunto}": ${JSON.stringify(r.erros)}`);
    await banco.chamadoTag.create({ data: { chamadoId: r.id, tagId: tag.id } });
    if (c.fim !== "NOVO") {
      await assumir(logado, r.id);
      if ((c.fim as string) === "EM_ATENDIMENTO") await responder(logado, r.id, "Estamos analisando o lançamento. Retornamos em breve.", "RESPONDER");
      else if (c.fim === "AGUARDANDO_CLIENTE") await responder(logado, r.id, "Pode enviar o arquivo OFX original, sem edição?", "AGUARDAR_CLIENTE");
      else await responder(logado, r.id, "Ajustamos a regra. Confira, por favor.", "RESOLVER");
      if (c.fim === "FECHADO") await aprovarSolucao(solicitanteId, r.id, 9, "Teste: atendimento rápido.");
    }
    console.log(`Chamado #${r.numero}: ${c.fim}`);
  }
  console.log("\nPronto.");
}

principal()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
