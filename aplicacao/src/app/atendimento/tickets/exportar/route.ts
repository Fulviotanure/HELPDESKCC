import { ErroValidacao } from "@/lib/erros";
import { obterPessoaLogada } from "@/modulos/acesso/sessao";
import { exportarCsv } from "@/modulos/chamados/lote";
import { ErroPermissao } from "@/modulos/permissoes/regras";

/** Exportação CSV dos tickets selecionados (critério 12): POST do formulário da barra de lote. */
export async function POST(requisicao: Request) {
  const pessoa = await obterPessoaLogada();
  if (!pessoa) return new Response("Faça login.", { status: 401 });
  // Mesma origem: o formulário sai da própria lista (sem isso, outro site poderia disparar o download).
  const origem = requisicao.headers.get("origin");
  if (origem && origem !== new URL(requisicao.url).origin) return new Response("Origem não permitida.", { status: 403 });
  const dados = await requisicao.formData();
  try {
    const csv = await exportarCsv(pessoa, dados.getAll("id"));
    const data = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="tickets-${data}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (erro) {
    if (erro instanceof ErroPermissao) return new Response("Sem permissão para exportar.", { status: 403 });
    if (erro instanceof ErroValidacao) return new Response(erro.message, { status: 400 });
    throw erro;
  }
}
