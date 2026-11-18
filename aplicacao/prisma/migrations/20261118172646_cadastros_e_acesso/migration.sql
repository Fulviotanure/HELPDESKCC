-- CreateEnum
CREATE TYPE "TipoOrganizacao" AS ENUM ('EMPRESA', 'DEPARTAMENTO');

-- CreateEnum
CREATE TYPE "SituacaoOrganizacao" AS ENUM ('ATIVO', 'EM_IMPLANTACAO', 'BLOQUEADO', 'INATIVO');

-- CreateEnum
CREATE TYPE "TipoPessoa" AS ENUM ('AGENTE', 'CLIENTE');

-- CreateEnum
CREATE TYPE "SituacaoAcesso" AS ENUM ('SEM_ACESSO', 'CONVIDADA', 'PRIMEIRO_ACESSO', 'AGUARDANDO_APROVACAO', 'ATIVA', 'BLOQUEADA', 'RECUSADA');

-- CreateEnum
CREATE TYPE "EscopoChamadosCliente" AS ENUM ('PROPRIOS', 'ORGANIZACAO');

-- CreateEnum
CREATE TYPE "TipoEmail" AS ENUM ('PESSOAL', 'PROFISSIONAL', 'CUSTOMER_SUCCESS');

-- CreateEnum
CREATE TYPE "TipoTelefone" AS ENUM ('CELULAR', 'COMERCIAL', 'WHATSAPP', 'OUTRO');

-- CreateEnum
CREATE TYPE "EventoAcesso" AS ENUM ('PERFIL_CRIADO', 'PERFIL_ALTERADO', 'PERFIL_EXCLUIDO', 'PESSOA_PERFIL_ALTERADO', 'PESSOA_BLOQUEADA', 'PESSOA_DESBLOQUEADA', 'CONVITE_ENVIADO', 'CONVITE_ACEITO', 'SENHA_REDEFINIDA', 'PRIMEIRO_ACESSO_CONCLUIDO', 'ACESSO_ATIVADO_GOOGLE', 'PESSOA_APROVADA', 'PESSOA_RECUSADA');

-- CreateTable
CREATE TABLE "organizacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tipo" "TipoOrganizacao" NOT NULL,
    "organizacaoPaiId" UUID,
    "nomeFantasia" TEXT NOT NULL,
    "razaoSocial" TEXT,
    "cnpjCpf" TEXT,
    "ramoAtividade" TEXT,
    "inscricaoEstadual" TEXT,
    "inscricaoMunicipal" TEXT,
    "emailPrincipal" TEXT,
    "telefonePrincipal" TEXT,
    "telefoneSecundario" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "cidade" TEXT,
    "uf" CHAR(2),
    "situacao" "SituacaoOrganizacao" NOT NULL DEFAULT 'ATIVO',
    "classificacaoId" UUID,
    "observacoesInternas" TEXT,
    "bancoDados" TEXT,
    "bancoDados2" TEXT,
    "layoutSistemaContabil" TEXT,
    "cnpjCpfEmpresaContabil" TEXT,
    "extratoAutomatico" BOOLEAN,
    "pacoteConhecimento" TEXT,
    "csResponsavelId" UUID,
    "vendedorResponsavel" TEXT,
    "codigoReferencia" TEXT,
    "codigoReferenciaAdicional" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    "excluidoEm" TIMESTAMP(3),

    CONSTRAINT "organizacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dominio_organizacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "dominio" TEXT NOT NULL,
    "organizacaoId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dominio_organizacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classificacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regra_associacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "dominio" TEXT NOT NULL,
    "organizacaoId" UUID NOT NULL,
    "perfilAcessoId" UUID,
    "classificacaoId" UUID,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "regra_associacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pessoa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "email" TEXT,
    "emailVerificado" BOOLEAN NOT NULL DEFAULT false,
    "imagem" TEXT,
    "tipo" "TipoPessoa",
    "perfilAcessoId" UUID,
    "situacaoAcesso" "SituacaoAcesso" NOT NULL DEFAULT 'SEM_ACESSO',
    "cpf" TEXT,
    "cargo" TEXT,
    "superiorId" UUID,
    "classificacaoId" UUID,
    "codigoReferencia" TEXT,
    "codigoReferenciaAdicional" TEXT,
    "perfilSolicitadoId" UUID,
    "empresaInformada" TEXT,
    "cnpjInformado" TEXT,
    "aprovadoPorId" UUID,
    "aprovadoEm" TIMESTAMP(3),
    "motivoRecusa" TEXT,
    "fusoHorario" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "observacoes" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    "excluidoEm" TIMESTAMP(3),

    CONSTRAINT "pessoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vinculo_organizacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pessoaId" UUID NOT NULL,
    "organizacaoId" UUID NOT NULL,
    "gestor" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vinculo_organizacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_pessoa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pessoaId" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "tipo" "TipoEmail" NOT NULL DEFAULT 'PROFISSIONAL',
    "principal" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "email_pessoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "telefone_pessoa" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pessoaId" UUID NOT NULL,
    "tipo" "TipoTelefone" NOT NULL DEFAULT 'CELULAR',
    "numero" TEXT NOT NULL,
    "aceitaContato" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "telefone_pessoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipe" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "equipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membro_equipe" (
    "pessoaId" UUID NOT NULL,
    "equipeId" UUID NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membro_equipe_pkey" PRIMARY KEY ("pessoaId","equipeId")
);

-- CreateTable
CREATE TABLE "perfil_acesso" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nome" TEXT NOT NULL,
    "tipo" "TipoPessoa" NOT NULL,
    "descricao" TEXT,
    "sistema" BOOLEAN NOT NULL DEFAULT false,
    "escopoChamadosCliente" "EscopoChamadosCliente",
    "padrao" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfil_acesso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissao_perfil" (
    "perfilAcessoId" UUID NOT NULL,
    "chave" TEXT NOT NULL,

    CONSTRAINT "permissao_perfil_pkey" PRIMARY KEY ("perfilAcessoId","chave")
);

-- CreateTable
CREATE TABLE "convite" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pessoaId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "usadoEm" TIMESTAMP(3),
    "invalidadoEm" TIMESTAMP(3),
    "criadoPorId" UUID,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "convite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historico_acesso" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "evento" "EventoAcesso" NOT NULL,
    "autorId" UUID,
    "pessoaAlvoId" UUID,
    "perfilAlvoId" UUID,
    "antes" JSONB,
    "depois" JSONB,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_acesso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    "enderecoIp" TEXT,
    "agenteUsuario" TEXT,
    "pessoaId" UUID NOT NULL,

    CONSTRAINT "sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conta_acesso" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "idContaProvedor" TEXT NOT NULL,
    "provedor" TEXT NOT NULL,
    "pessoaId" UUID NOT NULL,
    "tokenAcesso" TEXT,
    "tokenRenovacao" TEXT,
    "tokenIdentidade" TEXT,
    "tokenAcessoExpiraEm" TIMESTAMP(3),
    "tokenRenovacaoExpiraEm" TIMESTAMP(3),
    "escopo" TEXT,
    "senha" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conta_acesso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verificacao" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "identificador" TEXT NOT NULL,
    "valor" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "limite_tentativas" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "chave" TEXT NOT NULL,
    "contagem" INTEGER NOT NULL,
    "ultimaTentativa" BIGINT NOT NULL,

    CONSTRAINT "limite_tentativas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizacao_cnpjCpf_key" ON "organizacao"("cnpjCpf");

-- CreateIndex
CREATE INDEX "organizacao_organizacaoPaiId_idx" ON "organizacao"("organizacaoPaiId");

-- CreateIndex
CREATE UNIQUE INDEX "dominio_organizacao_dominio_key" ON "dominio_organizacao"("dominio");

-- CreateIndex
CREATE INDEX "dominio_organizacao_organizacaoId_idx" ON "dominio_organizacao"("organizacaoId");

-- CreateIndex
CREATE UNIQUE INDEX "classificacao_nome_key" ON "classificacao"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "regra_associacao_dominio_key" ON "regra_associacao"("dominio");

-- CreateIndex
CREATE UNIQUE INDEX "pessoa_email_key" ON "pessoa"("email");

-- CreateIndex
CREATE INDEX "pessoa_perfilAcessoId_idx" ON "pessoa"("perfilAcessoId");

-- CreateIndex
CREATE INDEX "pessoa_situacaoAcesso_idx" ON "pessoa"("situacaoAcesso");

-- CreateIndex
CREATE INDEX "vinculo_organizacao_organizacaoId_idx" ON "vinculo_organizacao"("organizacaoId");

-- CreateIndex
CREATE UNIQUE INDEX "vinculo_organizacao_pessoaId_organizacaoId_key" ON "vinculo_organizacao"("pessoaId", "organizacaoId");

-- CreateIndex
CREATE INDEX "email_pessoa_email_idx" ON "email_pessoa"("email");

-- CreateIndex
CREATE UNIQUE INDEX "email_pessoa_pessoaId_email_key" ON "email_pessoa"("pessoaId", "email");

-- CreateIndex
CREATE INDEX "telefone_pessoa_pessoaId_idx" ON "telefone_pessoa"("pessoaId");

-- CreateIndex
CREATE UNIQUE INDEX "equipe_nome_key" ON "equipe"("nome");

-- CreateIndex
CREATE INDEX "membro_equipe_equipeId_idx" ON "membro_equipe"("equipeId");

-- CreateIndex
CREATE UNIQUE INDEX "perfil_acesso_nome_key" ON "perfil_acesso"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "convite_tokenHash_key" ON "convite"("tokenHash");

-- CreateIndex
CREATE INDEX "convite_pessoaId_idx" ON "convite"("pessoaId");

-- CreateIndex
CREATE INDEX "historico_acesso_pessoaAlvoId_idx" ON "historico_acesso"("pessoaAlvoId");

-- CreateIndex
CREATE INDEX "historico_acesso_criadoEm_idx" ON "historico_acesso"("criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "sessao_token_key" ON "sessao"("token");

-- CreateIndex
CREATE INDEX "sessao_pessoaId_idx" ON "sessao"("pessoaId");

-- CreateIndex
CREATE INDEX "conta_acesso_pessoaId_idx" ON "conta_acesso"("pessoaId");

-- CreateIndex
CREATE UNIQUE INDEX "conta_acesso_provedor_idContaProvedor_key" ON "conta_acesso"("provedor", "idContaProvedor");

-- CreateIndex
CREATE INDEX "verificacao_identificador_idx" ON "verificacao"("identificador");

-- CreateIndex
CREATE UNIQUE INDEX "limite_tentativas_chave_key" ON "limite_tentativas"("chave");

-- AddForeignKey
ALTER TABLE "organizacao" ADD CONSTRAINT "organizacao_organizacaoPaiId_fkey" FOREIGN KEY ("organizacaoPaiId") REFERENCES "organizacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizacao" ADD CONSTRAINT "organizacao_classificacaoId_fkey" FOREIGN KEY ("classificacaoId") REFERENCES "classificacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizacao" ADD CONSTRAINT "organizacao_csResponsavelId_fkey" FOREIGN KEY ("csResponsavelId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dominio_organizacao" ADD CONSTRAINT "dominio_organizacao_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regra_associacao" ADD CONSTRAINT "regra_associacao_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regra_associacao" ADD CONSTRAINT "regra_associacao_perfilAcessoId_fkey" FOREIGN KEY ("perfilAcessoId") REFERENCES "perfil_acesso"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regra_associacao" ADD CONSTRAINT "regra_associacao_classificacaoId_fkey" FOREIGN KEY ("classificacaoId") REFERENCES "classificacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_perfilAcessoId_fkey" FOREIGN KEY ("perfilAcessoId") REFERENCES "perfil_acesso"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_perfilSolicitadoId_fkey" FOREIGN KEY ("perfilSolicitadoId") REFERENCES "perfil_acesso"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_superiorId_fkey" FOREIGN KEY ("superiorId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_aprovadoPorId_fkey" FOREIGN KEY ("aprovadoPorId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_classificacaoId_fkey" FOREIGN KEY ("classificacaoId") REFERENCES "classificacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculo_organizacao" ADD CONSTRAINT "vinculo_organizacao_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vinculo_organizacao" ADD CONSTRAINT "vinculo_organizacao_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "organizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_pessoa" ADD CONSTRAINT "email_pessoa_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "telefone_pessoa" ADD CONSTRAINT "telefone_pessoa_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_equipe" ADD CONSTRAINT "membro_equipe_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membro_equipe" ADD CONSTRAINT "membro_equipe_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "equipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permissao_perfil" ADD CONSTRAINT "permissao_perfil_perfilAcessoId_fkey" FOREIGN KEY ("perfilAcessoId") REFERENCES "perfil_acesso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite" ADD CONSTRAINT "convite_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "convite" ADD CONSTRAINT "convite_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "pessoa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_acesso" ADD CONSTRAINT "historico_acesso_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_acesso" ADD CONSTRAINT "historico_acesso_pessoaAlvoId_fkey" FOREIGN KEY ("pessoaAlvoId") REFERENCES "pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_acesso" ADD CONSTRAINT "historico_acesso_perfilAlvoId_fkey" FOREIGN KEY ("perfilAlvoId") REFERENCES "perfil_acesso"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessao" ADD CONSTRAINT "sessao_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conta_acesso" ADD CONSTRAINT "conta_acesso_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── Regras que o Prisma não expressa (escritas à mão) ──────────────────────

-- E-mails e domínios sempre minúsculos; CNPJ/CPF só dígitos.
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_email_minusculo" CHECK ("email" IS NULL OR "email" = lower("email"));
ALTER TABLE "dominio_organizacao" ADD CONSTRAINT "dominio_minusculo" CHECK ("dominio" = lower("dominio") AND position('@' in "dominio") = 0);
ALTER TABLE "regra_associacao" ADD CONSTRAINT "regra_dominio_minusculo" CHECK ("dominio" = lower("dominio") AND position('@' in "dominio") = 0);
ALTER TABLE "organizacao" ADD CONSTRAINT "organizacao_cnpj_cpf_digitos" CHECK ("cnpjCpf" IS NULL OR "cnpjCpf" ~ '^[0-9]{11}$|^[0-9]{14}$');
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_cpf_digitos" CHECK ("cpf" IS NULL OR "cpf" ~ '^[0-9]{11}$');

-- Empresa: razão social e sem pai. Departamento: pai obrigatório e sem CNPJ.
ALTER TABLE "organizacao" ADD CONSTRAINT "organizacao_tipo_coerente" CHECK (
  ("tipo" = 'EMPRESA' AND "organizacaoPaiId" IS NULL AND "razaoSocial" IS NOT NULL)
  OR ("tipo" = 'DEPARTAMENTO' AND "organizacaoPaiId" IS NOT NULL AND "cnpjCpf" IS NULL)
);

-- Perfil e tipo só podem faltar durante o primeiro acesso, a aprovação ou depois de recusada.
ALTER TABLE "pessoa" ADD CONSTRAINT "pessoa_perfil_obrigatorio" CHECK (
  "situacaoAcesso" IN ('PRIMEIRO_ACESSO', 'AGUARDANDO_APROVACAO', 'RECUSADA')
  OR ("perfilAcessoId" IS NOT NULL AND "tipo" IS NOT NULL)
);

-- Escopo de chamados só existe em perfil de cliente.
ALTER TABLE "perfil_acesso" ADD CONSTRAINT "perfil_escopo_coerente" CHECK (
  ("tipo" = 'CLIENTE' AND "escopoChamadosCliente" IS NOT NULL)
  OR ("tipo" = 'AGENTE' AND "escopoChamadosCliente" IS NULL)
);

-- Histórico de acesso imutável: só inclusão.
CREATE FUNCTION "historico_acesso_imutavel"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'historico_acesso é imutável (somente inclusão)';
END;
$$;
CREATE TRIGGER "historico_acesso_sem_alteracao"
  BEFORE UPDATE OR DELETE ON "historico_acesso"
  FOR EACH ROW EXECUTE FUNCTION "historico_acesso_imutavel"();
CREATE TRIGGER "historico_acesso_sem_truncate"
  BEFORE TRUNCATE ON "historico_acesso"
  FOR EACH STATEMENT EXECUTE FUNCTION "historico_acesso_imutavel"();

-- Busca sem acento: unaccent é STABLE; este invólucro IMMUTABLE permite usá-lo em índices no futuro.
CREATE FUNCTION "sem_acento"(texto text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, texto)) $$;
