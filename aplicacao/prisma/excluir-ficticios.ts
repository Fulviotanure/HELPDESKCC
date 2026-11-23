// npm run banco:excluir-ficticios [-- --gravar]
// Exclui (exclusão lógica, como a tela) as pessoas e empresas fictícias da semente: e-mail ou domínio terminado em
// ".exemplo" (D-046). Departamentos dessas empresas também. Nunca toca a empresa dos agentes. Histórico e chamados
// ficam (são imutáveis). Sem --gravar, só simula. Nunca rodar em produção.
import "dotenv/config";
import { banco } from "@/lib/banco";
import { excluirDadosFicticios } from "@/modulos/migracao/ficticios";

async function principal() {
  const gravar = process.argv.includes("--gravar");
  const r = await excluirDadosFicticios({ gravar });
  console.log(`Pessoas fictícias: ${r.agentes} agentes e ${r.clientes} clientes`);
  console.log(`Empresas fictícias: ${r.empresas} empresas e ${r.departamentos} departamentos`);
  console.log(`Chamados com solicitante fictício (ficam no banco): ${r.chamadosFicticios}`);
  console.log(gravar ? "\nExcluídos." : "\nSimulação: nada foi alterado. Rode com -- --gravar para excluir.");
}

principal()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
