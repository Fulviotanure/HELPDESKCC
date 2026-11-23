import { describe, expect, it } from "vitest";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { mapearEmpresasEClientes } from "./empresas";

const PERFIS = new Set(["Clientes", "Clientes Gestores"]);
const CNPJ = completarCnpj("123456780001");

function empresa(nome: string, campos: Record<string, string> = {}): Record<string, string> {
  return { Tipo: "Empresa", Perfil: "Cliente", "Nome fantasia": nome, "Razão social": `${nome} Ltda`, Ativo: "Sim", ...campos };
}
function pessoa(organizacoes: string, campos: Record<string, string> = {}): Record<string, string> {
  return {
    Tipo: "Pessoa",
    Perfil: "Cliente",
    "Nome fantasia": "Cliente Fictício",
    "E-mail": `c${Math.random().toString(36).slice(2)}@empresa.exemplo`,
    "Perfil de acesso": "Clientes",
    Organizações: organizacoes,
    Ativo: "Sim",
    ...campos,
  };
}

describe("mapearEmpresasEClientes", () => {
  it("pega as N primeiras empresas de cliente, na ordem, pulando agentes e pessoas", () => {
    const registros = [
      pessoa("Ninguém"),
      { ...empresa("Conciliador"), Perfil: "Agente, Cliente" },
      empresa("Empresa A"),
      empresa("Empresa B"),
      empresa("Empresa C"),
    ];
    const { empresas } = mapearEmpresasEClientes(registros, { limite: 2, perfisCliente: PERFIS });
    expect(empresas.map((e) => [e.registro, e.nomeFantasia])).toEqual([
      [3, "Empresa A"],
      [4, "Empresa B"],
    ]);
  });

  it("converte documento, endereço, situação e campos adicionais", () => {
    const { empresas } = mapearEmpresasEClientes(
      [
        empresa("Empresa A", {
          "CPF / CNPJ": CNPJ,
          Estado: "sp",
          CEP: "01234-567",
          "Endereço 2": "Sala 1",
          Ativo: "Não",
          DB: "Base_A",
          "Layout EXP_1": "10-Layout",
          "CNPJ/CPF da empresa contábil": "11.222.333/0001-81",
          "Extrato Automático": "Sim",
          "CS responsável": "Fulano",
          Classificação: "PRIME",
        }),
      ],
      { limite: 10, perfisCliente: PERFIS },
    );
    expect(empresas[0]).toMatchObject({
      cnpjCpf: CNPJ,
      uf: "SP",
      cep: "01234567",
      complemento: "Sala 1",
      ativo: false,
      bancoDados: "Base_A",
      layoutSistemaContabil: "10-Layout",
      cnpjCpfEmpresaContabil: "11222333000181",
      extratoAutomatico: true,
      csResponsavel: "Fulano",
      classificacao: "PRIME",
      razaoSocial: "Empresa A Ltda",
    });
  });

  it("CNPJ inválido vira vazio; nome repetido ou CNPJ repetido deixam a empresa de fora", () => {
    const { empresas, ignorados } = mapearEmpresasEClientes(
      [
        empresa("Inválida", { "CPF / CNPJ": "11111111111111" }),
        empresa("Repetida"),
        empresa("Repetida"),
        empresa("Primeira", { "CPF / CNPJ": CNPJ }),
        empresa("Segunda", { "CPF / CNPJ": CNPJ }),
      ],
      { limite: 10, perfisCliente: PERFIS },
    );
    expect(empresas.map((e) => [e.nomeFantasia, e.cnpjCpf])).toEqual([
      ["Inválida", null],
      ["Primeira", CNPJ],
    ]);
    expect(ignorados).toEqual([
      { registro: 2, motivo: "nome fantasia repetido em outra empresa" },
      { registro: 3, motivo: "nome fantasia repetido em outra empresa" },
      { registro: 5, motivo: "CNPJ/CPF repetido na planilha" },
    ]);
  });

  it("traz só os clientes das empresas escolhidas, com o vínculo certo e os motivos de quem ficou de fora", () => {
    const { clientes, ignorados } = mapearEmpresasEClientes(
      [
        empresa("Empresa A"),
        empresa("Empresa B, com vírgula"),
        empresa("Fora do limite"),
        pessoa("Empresa A", { "Perfil de acesso": "Clientes Gestores", Ativo: "Não", "E-mail": "" }),
        pessoa("Empresa B, com vírgula"),
        pessoa("Fora do limite, Empresa A"),
        pessoa("Fora do limite"),
        pessoa("Empresa A", { Perfil: "Agente, Cliente" }),
        pessoa("Empresa A", { "E-mail": "x@conciliadorcontabil.com.br" }),
        pessoa("Empresa A", { "E-mail": "igual@empresa.exemplo" }),
        pessoa("Empresa A", { "E-mail": "IGUAL@empresa.exemplo" }),
        pessoa("Empresa A", { "Perfil de acesso": "Outro" }),
      ],
      { limite: 2, perfisCliente: PERFIS },
    );
    expect(clientes.map((c) => [c.registro, c.empresas, c.perfil, c.ativo, c.email === null])).toEqual([
      [4, ["Empresa A"], "Clientes Gestores", false, true],
      [5, ["Empresa B, com vírgula"], "Clientes", true, false],
      [6, ["Empresa A"], "Clientes", true, false],
      [10, ["Empresa A"], "Clientes", true, false],
    ]);
    expect(ignorados).toEqual([
      { registro: 8, motivo: "pessoa também é agente" },
      { registro: 9, motivo: "cliente com e-mail do domínio dos agentes" },
      { registro: 11, motivo: "e-mail repetido na planilha" },
      { registro: 12, motivo: 'perfil sem correspondente: "Outro"' },
    ]);
  });
});
