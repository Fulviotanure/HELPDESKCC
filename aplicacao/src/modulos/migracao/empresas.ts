import { emailDeAgentePermitido } from "@/modulos/acesso/google";
import { cpfValido, documentoValido, normalizarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { emailValido } from "@/lib/validacao";
import type { RegistroIgnorado } from "./agentes";
import { fusoLocal, lista, primeiroEmail, simNao, texto } from "./campos";

/**
 * Empresas e seus clientes da planilha "Exportação de Pessoas" do Movidesk (D-046). Puro: escolhe as N primeiras
 * empresas, os clientes ligados a elas (coluna "Organizações", pelo nome fantasia) e diz o que ficou de fora.
 */

export interface EmpresaMovidesk {
  registro: number;
  nomeFantasia: string;
  razaoSocial: string;
  cnpjCpf: string | null;
  codigoReferencia: string | null;
  codigoReferenciaAdicional: string | null;
  classificacao: string | null;
  emailPrincipal: string | null;
  telefonePrincipal: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  ativo: boolean;
  observacoesInternas: string | null;
  bancoDados: string | null;
  bancoDados2: string | null;
  layoutSistemaContabil: string | null;
  cnpjCpfEmpresaContabil: string | null;
  extratoAutomatico: boolean | null;
  pacoteConhecimento: string | null;
  /** Nome como está no Movidesk; o banco procura o agente correspondente. */
  csResponsavel: string | null;
  vendedorResponsavel: string | null;
}

export interface ClienteMovidesk {
  registro: number;
  nome: string;
  email: string | null;
  cpf: string | null;
  cargo: string | null;
  /** Nome do perfil de acesso local de cliente. */
  perfil: string;
  ativo: boolean;
  classificacao: string | null;
  codigoReferencia: string | null;
  codigoReferenciaAdicional: string | null;
  fusoHorario: string | null;
  /** Nome fantasia das empresas importadas a que o cliente pertence. */
  empresas: string[];
}

function mapearEmpresa(r: Record<string, string>, registro: number): EmpresaMovidesk {
  const nomeFantasia = texto(r["Nome fantasia"], 200) ?? texto(r["Razão social"], 200) ?? "";
  const uf = (r["Estado"] ?? "").trim().toUpperCase();
  const cep = (r["CEP"] ?? "").replace(/\D/g, "");
  const documentoContabil = normalizarDocumento(r["CNPJ/CPF da empresa contábil"] ?? "");
  return {
    registro,
    nomeFantasia,
    razaoSocial: texto(r["Razão social"], 200) ?? nomeFantasia,
    cnpjCpf: documentoValido(r["CPF / CNPJ"] ?? ""),
    codigoReferencia: texto(r["Cód. Ref."], 100),
    codigoReferenciaAdicional: texto(r["Cód. Ref. Adicional"], 100),
    classificacao: texto(r["Classificação"], 100),
    emailPrincipal: emailValido(primeiroEmail(r["E-mail"])) ? primeiroEmail(r["E-mail"]) : null,
    telefonePrincipal: texto(r["Contato"], 30),
    cep: cep.length === 8 ? cep : null,
    logradouro: texto(r["Endereço 1"], 200),
    numero: texto(r["Número"], 20),
    complemento: texto([r["Endereço 2"], r["Endereço 3"]].filter((v) => v?.trim()).join(" – "), 200),
    bairro: texto(r["Bairro"], 100),
    cidade: texto(r["Cidade"], 100),
    uf: /^[A-Z]{2}$/.test(uf) ? uf : null,
    ativo: simNao(r["Ativo"]) === true,
    observacoesInternas: texto(r["Observações"], 5000),
    bancoDados: texto(r["DB"], 200),
    bancoDados2: texto(r["DB_2"], 200),
    layoutSistemaContabil: texto(r["Layout EXP_1"], 200),
    cnpjCpfEmpresaContabil: documentoContabil || null,
    extratoAutomatico: simNao(r["Extrato Automático"]),
    pacoteConhecimento: texto(r["Pacote + conhecimento"], 200),
    csResponsavel: texto(r["CS responsável"], 200),
    vendedorResponsavel: texto(r["Vendedor responsável"], 200),
  };
}

export function mapearEmpresasEClientes(
  registros: Record<string, string>[],
  opcoes: { limite: number; perfisCliente: ReadonlySet<string> },
): { empresas: EmpresaMovidesk[]; clientes: ClienteMovidesk[]; ignorados: RegistroIgnorado[] } {
  const ignorados: RegistroIgnorado[] = [];
  const ehEmpresaCliente = (r: Record<string, string>) =>
    r["Tipo"] === "Empresa" && lista(r["Perfil"]).includes("Cliente") && !lista(r["Perfil"]).includes("Agente");

  // Quantas empresas usam cada nome: o vínculo do cliente é pelo nome, então nome repetido é ambíguo.
  const usoDoNome = new Map<string, number>();
  for (const r of registros) {
    if (r["Tipo"] !== "Empresa") continue;
    const nome = texto(r["Nome fantasia"], 200);
    if (nome) usoDoNome.set(nome, (usoDoNome.get(nome) ?? 0) + 1);
  }

  const empresas: EmpresaMovidesk[] = [];
  const documentos = new Set<string>();
  for (let i = 0; i < registros.length && empresas.length < opcoes.limite; i++) {
    if (!ehEmpresaCliente(registros[i])) continue;
    const empresa = mapearEmpresa(registros[i], i + 1);
    let motivo: string | null = null;
    if (!empresa.nomeFantasia) motivo = "empresa sem nome";
    else if ((usoDoNome.get(empresa.nomeFantasia) ?? 0) > 1) motivo = "nome fantasia repetido em outra empresa";
    else if (empresa.cnpjCpf && documentos.has(empresa.cnpjCpf)) motivo = "CNPJ/CPF repetido na planilha";
    if (motivo) {
      ignorados.push({ registro: i + 1, motivo });
      continue;
    }
    if (empresa.cnpjCpf) documentos.add(empresa.cnpjCpf);
    empresas.push(empresa);
  }

  const nomesEscolhidos = new Set(empresas.map((e) => e.nomeFantasia));
  const clientes: ClienteMovidesk[] = [];
  const emailsVistos = new Set<string>();
  registros.forEach((r, i) => {
    if (r["Tipo"] !== "Pessoa" || !lista(r["Perfil"]).includes("Cliente")) return;
    const celula = texto(r["Organizações"], 5000) ?? "";
    const daPessoa = nomesEscolhidos.has(celula) ? [celula] : lista(celula).filter((n) => nomesEscolhidos.has(n));
    if (!daPessoa.length) return;

    const registro = i + 1;
    const nome = texto(r["Nome fantasia"], 200) ?? texto(r["Razão social"], 200);
    const email = primeiroEmail(r["E-mail"]);
    const perfil = (r["Perfil de acesso"] ?? "").trim() || "Clientes";
    let motivo: string | null = null;
    if (lista(r["Perfil"]).includes("Agente")) motivo = "pessoa também é agente";
    else if (!nome) motivo = "sem nome";
    else if (email && !emailValido(email)) motivo = "e-mail inválido";
    else if (email && emailDeAgentePermitido(email)) motivo = "cliente com e-mail do domínio dos agentes";
    else if (email && emailsVistos.has(email)) motivo = "e-mail repetido na planilha";
    else if (!opcoes.perfisCliente.has(perfil)) motivo = `perfil sem correspondente: "${perfil}"`;
    if (motivo || !nome) {
      ignorados.push({ registro, motivo: motivo ?? "sem nome" });
      return;
    }
    if (email) emailsVistos.add(email);
    const cpf = normalizarDocumento(r["CPF / CNPJ"] ?? "");
    clientes.push({
      registro,
      nome,
      email: email || null,
      cpf: cpfValido(cpf) ? cpf : null,
      cargo: texto(r["Cargo"], 100),
      perfil,
      ativo: simNao(r["Ativo"]) === true,
      classificacao: texto(r["Classificação"], 100),
      codigoReferencia: texto(r["Cód. Ref."], 100),
      codigoReferenciaAdicional: texto(r["Cód. Ref. Adicional"], 100),
      fusoHorario: fusoLocal(r["Fuso horário"]),
      empresas: daPessoa,
    });
  });

  return { empresas, clientes, ignorados };
}
