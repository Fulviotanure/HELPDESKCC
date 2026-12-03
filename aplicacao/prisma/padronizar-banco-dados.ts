// npm run banco:padronizar-db [-- --gravar] [-- --relatorio <arquivo.csv>]
// D-082: reescreve o DB de todas as empresas no padrão cont_ + primeira palavra do nome fantasia (empate: mais palavras).
// Sem --gravar, só mostra a prévia. Sempre grava o relatório (empresa, DB antes, DB depois) FORA do projeto, porque tem dados
// reais: padrão na pasta temporária do sistema. Não toca DB 2 nem a empresa dos agentes.
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { banco } from "@/lib/banco";
import { padronizarBancoDados } from "@/modulos/organizacoes/padronizar-banco-dados";

const csv = (v: string | null) => `"${(v ?? "").replaceAll('"', '""')}"`;

async function principal() {
  const gravar = process.argv.includes("--gravar");
  const i = process.argv.indexOf("--relatorio");
  const arquivo = i > 0 && process.argv[i + 1] ? resolve(process.argv[i + 1]) : join(tmpdir(), `padronizar-db-${Date.now()}.csv`);
  if (arquivo.startsWith(resolve(process.cwd(), ".."))) throw new Error("O relatório tem dados reais: escolha uma pasta fora do projeto.");

  const linhas = await padronizarBancoDados({ gravar });
  writeFileSync(arquivo, ["empresa;db_antes;db_depois;ajustado_por_empate", ...linhas.map((l) => [csv(l.nomeFantasia), csv(l.antes), csv(l.depois), l.ajustado ? "sim" : ""].join(";"))].join("\n"), "utf-8");

  const mudam = linhas.filter((l) => l.depois && l.depois !== l.antes).length;
  console.log(`Empresas: ${linhas.length}`);
  console.log(`DB muda: ${mudam} · já no padrão: ${linhas.filter((l) => l.depois === l.antes).length} · sem nome válido: ${linhas.filter((l) => !l.depois).length}`);
  console.log(`Empate na primeira palavra (receberam mais palavras): ${linhas.filter((l) => l.ajustado).length}`);
  console.log(`Relatório: ${arquivo}`);
  console.log(gravar ? "\nGravado." : "\nPrévia: nada foi alterado. Rode com -- --gravar para gravar.");
}

principal()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
