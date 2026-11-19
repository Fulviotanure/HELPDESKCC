import { describe, expect, it } from "vitest";
import { converterRespostaBrasilApi } from "./receita";

describe("conversão da resposta da BrasilAPI", () => {
  it("monta os campos da empresa a partir do formato da API (dados fictícios)", () => {
    const d = converterRespostaBrasilApi({
      razao_social: "EMPRESA FICTICIA LTDA",
      nome_fantasia: "",
      descricao_situacao_cadastral: "ATIVA",
      data_inicio_atividade: "2025-10-20",
      natureza_juridica: "Sociedade Empresária Limitada",
      porte: "MICRO EMPRESA",
      cnae_fiscal: 6204000,
      cnae_fiscal_descricao: "Consultoria em tecnologia da informação",
      descricao_tipo_de_logradouro: "RUA",
      logradouro: "DAS FLORES",
      numero: "100",
      complemento: "",
      bairro: "CENTRO",
      municipio: "GOIANIA",
      uf: "go",
      cep: "74000-000",
      ddd_telefone_1: "6233334444",
      email: "CONTATO@FICTICIA.EXEMPLO",
    });
    expect(d).toMatchObject({
      razaoSocial: "EMPRESA FICTICIA LTDA",
      nomeFantasia: "EMPRESA FICTICIA LTDA", // sem nome fantasia: usa a razão social
      situacaoCadastral: "Ativa",
      dataAbertura: "2025-10-20",
      porte: "Micro Empresa",
      cnaePrincipal: "6204000 – Consultoria em tecnologia da informação",
      ramoAtividade: "Consultoria em tecnologia da informação",
      logradouro: "Rua Das Flores",
      complemento: null,
      cidade: "Goiania",
      uf: "GO",
      cep: "74000000",
      telefonePrincipal: "6233334444",
      emailPrincipal: "contato@ficticia.exemplo",
    });
  });

  it("ignora valores fora do formato", () => {
    const d = converterRespostaBrasilApi({ data_inicio_atividade: "20/10/2025", cep: "123", email: "invalido", ddd_telefone_1: "12" });
    expect(d).toMatchObject({ dataAbertura: null, cep: null, emailPrincipal: null, telefonePrincipal: null, razaoSocial: null });
  });
});
