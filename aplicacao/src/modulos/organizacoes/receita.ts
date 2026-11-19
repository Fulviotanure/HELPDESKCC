/**
 * Conversão da resposta da BrasilAPI (dados públicos da Receita Federal) para os campos da empresa — D-042.
 * Puro: sem rede nem banco (testado em receita.test.ts).
 */

export interface DadosReceita {
  razaoSocial: string | null;
  nomeFantasia: string | null;
  situacaoCadastral: string | null;
  dataAbertura: string | null; // AAAA-MM-DD
  naturezaJuridica: string | null;
  porte: string | null;
  cnaePrincipal: string | null;
  ramoAtividade: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  telefonePrincipal: string | null;
  emailPrincipal: string | null;
}

const texto = (v: unknown, max = 200): string | null => {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const t = String(v).replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
};

/** Converte a resposta da BrasilAPI para os campos da empresa (função pura, testada). */
export function converterRespostaBrasilApi(r: Record<string, unknown>): DadosReceita {
  const titulo = (v: string | null) => v && v.toLocaleLowerCase("pt-BR").replace(/(^|\s)\p{L}/gu, (m) => m.toLocaleUpperCase("pt-BR"));
  const tipoLogradouro = texto(r.descricao_tipo_de_logradouro);
  const logradouro = texto(r.logradouro);
  const cnae = texto(r.cnae_fiscal);
  const cnaeDescricao = texto(r.cnae_fiscal_descricao);
  const telefone = texto(r.ddd_telefone_1)?.replace(/\D/g, "") ?? "";
  const data = texto(r.data_inicio_atividade);
  const cep = texto(r.cep)?.replace(/\D/g, "") ?? "";
  const email = texto(r.email, 254)?.toLowerCase() ?? null;
  return {
    razaoSocial: texto(r.razao_social),
    nomeFantasia: texto(r.nome_fantasia) ?? texto(r.razao_social),
    situacaoCadastral: titulo(texto(r.descricao_situacao_cadastral)),
    dataAbertura: data && /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : null,
    naturezaJuridica: texto(r.natureza_juridica),
    porte: titulo(texto(r.porte) ?? texto(r.descricao_porte)),
    cnaePrincipal: cnae ? `${cnae}${cnaeDescricao ? ` – ${cnaeDescricao}` : ""}` : null,
    ramoAtividade: cnaeDescricao,
    cep: cep.length === 8 ? cep : null,
    logradouro: titulo([tipoLogradouro, logradouro].filter(Boolean).join(" ") || null),
    numero: texto(r.numero, 20),
    complemento: texto(r.complemento, 100),
    bairro: titulo(texto(r.bairro, 100)),
    cidade: titulo(texto(r.municipio, 100)),
    uf: texto(r.uf, 2)?.toUpperCase() ?? null,
    telefonePrincipal: telefone.length >= 10 ? telefone : null,
    emailPrincipal: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null,
  };
}
