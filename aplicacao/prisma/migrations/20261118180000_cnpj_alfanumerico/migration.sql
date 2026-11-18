-- CNPJ alfanumérico (IN RFB 2.229/2024, emitido desde julho de 2026): 12 posições com letras ou dígitos + 2 dígitos.
ALTER TABLE "organizacao" DROP CONSTRAINT "organizacao_cnpj_cpf_digitos";
ALTER TABLE "organizacao" ADD CONSTRAINT "organizacao_cnpj_cpf_formato"
  CHECK ("cnpjCpf" IS NULL OR "cnpjCpf" ~ '^[0-9]{11}$|^[0-9A-Z]{12}[0-9]{2}$');
