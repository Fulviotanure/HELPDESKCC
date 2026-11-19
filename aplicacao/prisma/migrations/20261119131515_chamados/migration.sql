-- CreateEnum
CREATE TYPE "StatusChamado" AS ENUM ('NOVO', 'EM_ATENDIMENTO', 'AGUARDANDO_CLIENTE', 'RESOLVIDO', 'FECHADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "UrgenciaChamado" AS ENUM ('URGENTE', 'ALTA', 'MEDIA', 'BAIXA');

-- CreateEnum
CREATE TYPE "OrigemChamado" AS ENUM ('PORTAL', 'EMAIL', 'WHATSAPP', 'TELEFONE', 'API', 'INTERNO');

-- CreateEnum
CREATE TYPE "TipoChamado" AS ENUM ('REQUISICAO');

-- CreateEnum
CREATE TYPE "TipoInteracao" AS ENUM ('MENSAGEM_PUBLICA', 'NOTA_INTERNA', 'EVENTO');

-- CreateEnum
CREATE TYPE "TipoCampoAdicional" AS ENUM ('TEXTO', 'NUMERO', 'DATA', 'LISTA');

-- AlterTable
ALTER TABLE "pessoa" ADD COLUMN     "filaAtualId" UUID,
ADD COLUMN     "filaAtualTodas" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "servico" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "paiId" UUID,
    "orientacao" TEXT,
    "equipeId" UUID,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chamado" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "numero" SERIAL NOT NULL,
    "solicitanteId" UUID NOT NULL,
    "organizacaoId" UUID,
    "equipeId" UUID NOT NULL,
    "responsavelId" UUID,
    "servicoId" UUID,
    "tipo" "TipoChamado" NOT NULL DEFAULT 'REQUISICAO',
    "urgencia" "UrgenciaChamado" NOT NULL DEFAULT 'MEDIA',
    "status" "StatusChamado" NOT NULL DEFAULT 'NOVO',
    "assunto" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "origem" "OrigemChamado" NOT NULL,
    "interno" BOOLEAN NOT NULL DEFAULT false,
    "justificativa" TEXT,
    "novoNaFilaDesde" TIMESTAMP(3),
    "aguardandoAgenteDesde" TIMESTAMP(3),
    "primeiraRespostaEm" TIMESTAMP(3),
    "resolvidoEm" TIMESTAMP(3),
    "fechadoEm" TIMESTAMP(3),
    "canceladoEm" TIMESTAMP(3),
    "versao" INTEGER NOT NULL DEFAULT 1,
    "criadoPorId" UUID,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chamado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chamado_observador" (
    "chamadoId" UUID NOT NULL,
    "pessoaId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chamado_observador_pkey" PRIMARY KEY ("chamadoId","pessoaId")
);

-- CreateTable
CREATE TABLE "tag" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chamado_tag" (
    "chamadoId" UUID NOT NULL,
    "tagId" UUID NOT NULL,

    CONSTRAINT "chamado_tag_pkey" PRIMARY KEY ("chamadoId","tagId")
);

-- CreateTable
CREATE TABLE "interacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "chamadoId" UUID NOT NULL,
    "tipo" "TipoInteracao" NOT NULL,
    "autorId" UUID,
    "texto" TEXT,
    "evento" TEXT,
    "antes" JSONB,
    "depois" JSONB,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "editadoEm" TIMESTAMP(3),

    CONSTRAINT "interacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interacao_versao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "interacaoId" UUID NOT NULL,
    "textoAnterior" TEXT NOT NULL,
    "editadoPorId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interacao_versao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visao_chamados" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "filtros" JSONB NOT NULL,
    "colunas" TEXT[],
    "ordenarPor" TEXT NOT NULL,
    "ordemDescendente" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "chaveFabrica" TEXT,
    "criadoPorId" UUID,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visao_chamados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perfil_fila" (
    "perfilAcessoId" UUID NOT NULL,
    "equipeId" UUID NOT NULL,

    CONSTRAINT "perfil_fila_pkey" PRIMARY KEY ("perfilAcessoId","equipeId")
);

-- CreateTable
CREATE TABLE "campo_adicional" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "tipo" "TipoCampoAdicional" NOT NULL,
    "opcoes" TEXT[],
    "visivelCliente" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campo_adicional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servico_campo" (
    "servicoId" UUID NOT NULL,
    "campoId" UUID NOT NULL,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "servico_campo_pkey" PRIMARY KEY ("servicoId","campoId")
);

-- CreateTable
CREATE TABLE "chamado_valor_campo" (
    "chamadoId" UUID NOT NULL,
    "campoId" UUID NOT NULL,
    "valor" TEXT NOT NULL,

    CONSTRAINT "chamado_valor_campo_pkey" PRIMARY KEY ("chamadoId","campoId")
);

-- CreateIndex
CREATE INDEX "servico_paiId_idx" ON "servico"("paiId");

-- CreateIndex
CREATE UNIQUE INDEX "chamado_numero_key" ON "chamado"("numero");

-- CreateIndex
CREATE INDEX "chamado_status_idx" ON "chamado"("status");

-- CreateIndex
CREATE INDEX "chamado_equipeId_status_idx" ON "chamado"("equipeId", "status");

-- CreateIndex
CREATE INDEX "chamado_responsavelId_status_idx" ON "chamado"("responsavelId", "status");

-- CreateIndex
CREATE INDEX "chamado_organizacaoId_idx" ON "chamado"("organizacaoId");

-- CreateIndex
CREATE INDEX "chamado_solicitanteId_idx" ON "chamado"("solicitanteId");

-- CreateIndex
CREATE INDEX "chamado_atualizadoEm_idx" ON "chamado"("atualizadoEm");

-- CreateIndex
CREATE INDEX "chamado_observador_pessoaId_idx" ON "chamado_observador"("pessoaId");

-- CreateIndex
CREATE UNIQUE INDEX "tag_nome_key" ON "tag"("nome");

-- CreateIndex
CREATE INDEX "chamado_tag_tagId_idx" ON "chamado_tag"("tagId");

-- CreateIndex
CREATE INDEX "interacao_chamadoId_criadoEm_idx" ON "interacao"("chamadoId", "criadoEm");

-- CreateIndex
CREATE INDEX "interacao_versao_interacaoId_idx" ON "interacao_versao"("interacaoId");

-- CreateIndex
CREATE UNIQUE INDEX "visao_chamados_nome_key" ON "visao_chamados"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "visao_chamados_chaveFabrica_key" ON "visao_chamados"("chaveFabrica");

-- CreateIndex
CREATE UNIQUE INDEX "campo_adicional_nome_key" ON "campo_adicional"("nome");

-- AddForeignKey
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_filaAtualId_fkey" FOREIGN KEY ("filaAtualId") REFERENCES "equipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico" ADD CONSTRAINT "servico_paiId_fkey" FOREIGN KEY ("paiId") REFERENCES "servico"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico" ADD CONSTRAINT "servico_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "equipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_solicitanteId_fkey" FOREIGN KEY ("solicitanteId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "equipe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servico"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_observador" ADD CONSTRAINT "chamado_observador_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_observador" ADD CONSTRAINT "chamado_observador_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_tag" ADD CONSTRAINT "chamado_tag_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_tag" ADD CONSTRAINT "chamado_tag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacao" ADD CONSTRAINT "interacao_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacao" ADD CONSTRAINT "interacao_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacao_versao" ADD CONSTRAINT "interacao_versao_interacaoId_fkey" FOREIGN KEY ("interacaoId") REFERENCES "interacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacao_versao" ADD CONSTRAINT "interacao_versao_editadoPorId_fkey" FOREIGN KEY ("editadoPorId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visao_chamados" ADD CONSTRAINT "visao_chamados_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfil_fila" ADD CONSTRAINT "perfil_fila_perfilAcessoId_fkey" FOREIGN KEY ("perfilAcessoId") REFERENCES "perfil_acesso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "perfil_fila" ADD CONSTRAINT "perfil_fila_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "equipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_campo" ADD CONSTRAINT "servico_campo_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_campo" ADD CONSTRAINT "servico_campo_campoId_fkey" FOREIGN KEY ("campoId") REFERENCES "campo_adicional"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_valor_campo" ADD CONSTRAINT "chamado_valor_campo_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_valor_campo" ADD CONSTRAINT "chamado_valor_campo_campoId_fkey" FOREIGN KEY ("campoId") REFERENCES "campo_adicional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─── Escrito à mão (o Prisma não gera nem detecta CHECK, gatilhos e dados) ───

ALTER TABLE "chamado" ADD CONSTRAINT "chamado_assunto_tamanho" CHECK (char_length("assunto") BETWEEN 10 AND 150);
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_descricao_tamanho" CHECK (char_length("descricao") BETWEEN 1 AND 20000);
ALTER TABLE "chamado" ADD CONSTRAINT "chamado_versao_positiva" CHECK ("versao" > 0);
ALTER TABLE "tag" ADD CONSTRAINT "tag_nome_minusculo" CHECK ("nome" = lower("nome") AND char_length("nome") BETWEEN 1 AND 50);
ALTER TABLE "servico" ADD CONSTRAINT "servico_nome_preenchido" CHECK (char_length(btrim("nome")) > 0);
ALTER TABLE "servico" ADD CONSTRAINT "servico_sem_ciclo_direto" CHECK ("paiId" IS NULL OR "paiId" <> "id");

-- Evento tem código; mensagem e nota têm texto e autor.
ALTER TABLE "interacao" ADD CONSTRAINT "interacao_coerente" CHECK (
  ("tipo" = 'EVENTO' AND "evento" IS NOT NULL)
  OR ("tipo" <> 'EVENTO' AND "texto" IS NOT NULL AND "autorId" IS NOT NULL)
);

-- Linha do tempo: nada é apagado; evento e mensagem pública nunca mudam; na nota interna só o texto e editadoEm.
CREATE FUNCTION "interacao_protegida"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('DELETE', 'TRUNCATE') THEN
    RAISE EXCEPTION 'interacao não pode ser apagada';
  END IF;
  IF OLD."tipo" <> 'NOTA_INTERNA' THEN
    RAISE EXCEPTION 'evento e mensagem pública são imutáveis';
  END IF;
  IF NEW."tipo" IS DISTINCT FROM OLD."tipo"
    OR NEW."chamadoId" IS DISTINCT FROM OLD."chamadoId"
    OR NEW."autorId" IS DISTINCT FROM OLD."autorId"
    OR NEW."criadoEm" IS DISTINCT FROM OLD."criadoEm"
    OR NEW."evento" IS DISTINCT FROM OLD."evento"
    OR NEW."antes" IS DISTINCT FROM OLD."antes"
    OR NEW."depois" IS DISTINCT FROM OLD."depois" THEN
    RAISE EXCEPTION 'na nota interna só o texto pode ser editado';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "interacao_protecao" BEFORE UPDATE OR DELETE ON "interacao"
  FOR EACH ROW EXECUTE FUNCTION "interacao_protegida"();
CREATE TRIGGER "interacao_sem_truncate" BEFORE TRUNCATE ON "interacao"
  FOR EACH STATEMENT EXECUTE FUNCTION "interacao_protegida"();

CREATE FUNCTION "interacao_versao_imutavel"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'interacao_versao é imutável (somente inclusão)';
END;
$$;
CREATE TRIGGER "interacao_versao_sem_alteracao" BEFORE UPDATE OR DELETE ON "interacao_versao"
  FOR EACH ROW EXECUTE FUNCTION "interacao_versao_imutavel"();
CREATE TRIGGER "interacao_versao_sem_truncate" BEFORE TRUNCATE ON "interacao_versao"
  FOR EACH STATEMENT EXECUTE FUNCTION "interacao_versao_imutavel"();

-- ─── Dados: instalações criadas antes desta etapa (numa instalação nova a inicialização cria tudo) ───

-- Todo agente vê todos os chamados (documentação central 3.3; D-038): o N1 de fábrica não tinha a chave.
INSERT INTO "permissao_perfil" ("perfilAcessoId", "chave")
  SELECT "id", 'chamados.ver_todos' FROM "perfil_acesso" WHERE "nome" = 'Suporte – N1'
  ON CONFLICT DO NOTHING;
INSERT INTO "permissao_perfil" ("perfilAcessoId", "chave")
  SELECT "id", 'chamados.exportar' FROM "perfil_acesso" WHERE "nome" IN ('Supervisor', 'Administradores')
  ON CONFLICT DO NOTHING;
INSERT INTO "permissao_perfil" ("perfilAcessoId", "chave")
  SELECT "id", 'visoes.gerenciar' FROM "perfil_acesso" WHERE "nome" = 'Administradores'
  ON CONFLICT DO NOTHING;

-- Filas visíveis de fábrica (D-038).
INSERT INTO "perfil_fila" ("perfilAcessoId", "equipeId")
  SELECT p."id", e."id" FROM "perfil_acesso" p JOIN "equipe" e ON (
    (p."nome" = 'Suporte – N1' AND e."nome" = 'Suporte – N1')
    OR (p."nome" = 'CS' AND e."nome" = 'CS')
    OR (p."nome" = 'Financeiro-ADM' AND e."nome" = 'Adm/Financeiro')
    OR (p."nome" IN ('Suporte – N2', 'Supervisor'))
  )
  ON CONFLICT DO NOTHING;
