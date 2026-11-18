// Preparação global dos testes de integração: cria o banco chamados_teste (se faltar) e aplica as migrações.
import "dotenv/config";
import { execSync } from "node:child_process";
import { Client } from "pg";
import { urlBancoTeste } from "./banco-teste";

export default async function preparar() {
  const urlTeste = urlBancoTeste(process.env.DATABASE_URL);
  const admin = new Client({ connectionString: process.env.DATABASE_URL });
  await admin.connect();
  const existe = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'chamados_teste'");
  if (existe.rowCount === 0) await admin.query("CREATE DATABASE chamados_teste");
  await admin.end();
  execSync("npx --no-install prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: urlTeste },
    stdio: "ignore",
  });
}
