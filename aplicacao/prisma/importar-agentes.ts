// npm run migracao:agentes -- "<caminho da planilha .csv>" [--gravar]
// Importa os agentes da "Exportação de Pessoas" do Movidesk para o banco LOCAL (D-045). Sem --gravar, só simula.
// A planilha fica fora do projeto (nunca no Git). A saída mostra só contagens e números de registro: nada de nomes
// ou e-mails no terminal.
import "dotenv/config";
import { banco } from "@/lib/banco";
import { mapearAgentes } from "@/modulos/migracao/agentes";
import { importarAgentes, perfisDeAgente } from "@/modulos/migracao/importacao";
import { lerPlanilhaMovidesk } from "@/modulos/migracao/planilha";

async function principal() {
  const argumentos = process.argv.slice(2);
  const gravar = argumentos.includes("--gravar");
  const caminho = argumentos.find((a) => !a.startsWith("--"));
  if (!caminho) throw new Error('Informe o caminho da planilha: npm run migracao:agentes -- "C:\\...\\arquivo.csv" [--gravar]');

  const registros = lerPlanilhaMovidesk(caminho);
  const perfis = await perfisDeAgente();
  const { agentes, ignorados } = mapearAgentes(registros, new Set(perfis.keys()));

  console.log(`Registros na planilha: ${registros.length}`);
  console.log(`Agentes aptos: ${agentes.length} (${agentes.filter((a) => a.ativo).length} ativos, ${agentes.filter((a) => !a.ativo).length} inativos → bloqueados)`);
  const porPerfil: Record<string, number> = {};
  for (const a of agentes) porPerfil[a.perfil] = (porPerfil[a.perfil] ?? 0) + 1;
  console.log("Por perfil:", porPerfil);
  if (ignorados.length) {
    console.log(`Ignorados: ${ignorados.length}`);
    for (const i of ignorados) console.log(`  registro ${i.registro}: ${i.motivo}`);
  }

  if (!gravar) {
    console.log("\nSimulação: nada foi gravado. Rode de novo com --gravar para importar.");
    return;
  }
  const r = await importarAgentes(agentes);
  console.log(`\nGravado: ${r.criados} criados (${r.bloqueados} bloqueados), ${r.jaExistiam} já existiam (não alterados).`);
  if (Object.keys(r.equipesNaoEncontradas).length) console.log("Equipes não encontradas:", r.equipesNaoEncontradas);
}

principal()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
