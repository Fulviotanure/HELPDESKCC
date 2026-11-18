// npm run banco:inicializar — configuração de fábrica + administrador inicial (D-028). Seguro em produção.
import "dotenv/config";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";

async function principal() {
  const resultado = await inicializarFabrica(banco, process.env.ADMINISTRADOR_INICIAL_EMAIL);
  console.log(
    `Perfis criados: ${resultado.perfisCriados.length ? resultado.perfisCriados.join(", ") : "nenhum (já existiam)"}`,
  );
  console.log(resultado.administradorCriado ? "Administrador inicial criado." : "Administrador inicial: já existia ou não configurado.");
}

principal()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => banco.$disconnect());
