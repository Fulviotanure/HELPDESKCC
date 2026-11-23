// npm run migracao:empresas -- "<caminho da planilha .csv>" [--limite 10] [--gravar]
// Importa as N primeiras empresas da "Exportação de Pessoas" do Movidesk e os clientes ligados a elas para o banco
// LOCAL (D-046). Rode antes migracao:agentes (o CS responsável é procurado entre os agentes). Sem --gravar, só simula.
// A saída mostra só contagens e números de registro: nada de nomes, documentos ou e-mails no terminal.
import "dotenv/config";
import { banco } from "@/lib/banco";
import { mapearEmpresasEClientes } from "@/modulos/migracao/empresas";
import { importarEmpresasEClientes, perfisDeCliente } from "@/modulos/migracao/importacao";
import { lerPlanilhaMovidesk } from "@/modulos/migracao/planilha";

async function principal() {
  const argumentos = process.argv.slice(2);
  const gravar = argumentos.includes("--gravar");
  const posLimite = argumentos.indexOf("--limite");
  const limite = posLimite >= 0 ? Number(argumentos[posLimite + 1]) : 10;
  const caminho = argumentos.find((a, i) => !a.startsWith("--") && (posLimite < 0 || i !== posLimite + 1));
  if (!caminho) throw new Error('Informe o caminho da planilha: npm run migracao:empresas -- "C:\\...\\arquivo.csv" [--limite 10] [--gravar]');
  if (!Number.isInteger(limite) || limite < 1 || limite > 5000) throw new Error("--limite deve ser um número inteiro entre 1 e 5000.");

  const registros = lerPlanilhaMovidesk(caminho);
  const perfis = await perfisDeCliente();
  const { empresas, clientes, ignorados } = mapearEmpresasEClientes(registros, { limite, perfisCliente: new Set(perfis.keys()) });

  console.log(`Registros na planilha: ${registros.length}`);
  console.log(`Empresas aptas: ${empresas.length} de ${limite} pedidas (${empresas.filter((e) => !e.ativo).length} inativas)`);
  console.log(`  com CNPJ/CPF válido: ${empresas.filter((e) => e.cnpjCpf).length}; com CS responsável: ${empresas.filter((e) => e.csResponsavel).length}`);
  console.log(`Clientes dessas empresas: ${clientes.length} (${clientes.filter((c) => !c.ativo).length} inativos → bloqueados; ${clientes.filter((c) => !c.email).length} sem e-mail)`);
  const porPerfil: Record<string, number> = {};
  for (const c of clientes) porPerfil[c.perfil] = (porPerfil[c.perfil] ?? 0) + 1;
  console.log("Clientes por perfil:", porPerfil);
  if (ignorados.length) {
    console.log(`Ignorados: ${ignorados.length}`);
    for (const i of ignorados) console.log(`  registro ${i.registro}: ${i.motivo}`);
  }

  if (!gravar) {
    console.log("\nSimulação: nada foi gravado. Rode de novo com --gravar para importar.");
    return;
  }
  const r = await importarEmpresasEClientes(empresas, clientes);
  console.log(`\nEmpresas: ${r.empresasCriadas} criadas, ${r.empresasJaExistiam} já existiam (não alteradas).`);
  console.log(`Clientes: ${r.clientesCriados} criados (${r.clientesBloqueados} bloqueados), ${r.clientesJaExistiam} já existiam (não alterados).`);
  if (r.csNaoEncontrados) console.log(`CS responsável sem agente correspondente: ${r.csNaoEncontrados} empresa(s) ficaram sem ele.`);
  if (Object.keys(r.classificacoesNaoEncontradas).length) console.log("Classificações não encontradas:", r.classificacoesNaoEncontradas);
}

principal()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
