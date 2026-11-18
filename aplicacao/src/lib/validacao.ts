/**
 * Leitura e validação de formulários no servidor, sem dependências. Junta os erros por campo para devolver à tela.
 */

export type ErrosCampos = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMINIO = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const UFS = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));

export function emailValido(email: string): boolean {
  return email.length <= 254 && EMAIL.test(email);
}

/** Domínio minúsculo, sem @ e sem protocolo; null se inválido. Aceita "@empresa.com.br" e "https://empresa.com.br". */
export function normalizarDominio(texto: string): string | null {
  const d = texto.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^@/, "").replace(/\/.*$/, "");
  return DOMINIO.test(d) ? d : null;
}

export class LeitorFormulario {
  readonly erros: ErrosCampos = {};
  constructor(private readonly dados: FormData) {}

  private bruto(campo: string): string {
    const v = this.dados.get(campo);
    return typeof v === "string" ? v.trim() : "";
  }

  /** Texto opcional (vazio → null). */
  texto(campo: string, max = 200): string | null {
    const v = this.bruto(campo);
    if (!v) return null;
    if (v.length > max) this.erros[campo] = `Máximo de ${max} caracteres.`;
    return v;
  }

  obrigatorio(campo: string, max = 200): string {
    const v = this.texto(campo, max);
    if (!v) this.erros[campo] = "Campo obrigatório.";
    return v ?? "";
  }

  email(campo: string, obrigatorio = false): string | null {
    const v = this.bruto(campo).toLowerCase();
    if (!v) {
      if (obrigatorio) this.erros[campo] = "Campo obrigatório.";
      return null;
    }
    if (!emailValido(v)) this.erros[campo] = "E-mail inválido.";
    return v;
  }

  uf(campo: string): string | null {
    const v = this.bruto(campo).toUpperCase();
    if (!v) return null;
    if (!UFS.has(v)) this.erros[campo] = "UF inválida.";
    return v;
  }

  cep(campo: string): string | null {
    const v = this.bruto(campo).replace(/\D/g, "");
    if (!v) return null;
    if (v.length !== 8) this.erros[campo] = "CEP deve ter 8 dígitos.";
    return v;
  }

  opcao<T extends string>(campo: string, opcoes: readonly T[], padrao?: T): T {
    const v = this.bruto(campo) as T;
    if (opcoes.includes(v)) return v;
    if (padrao !== undefined && !v) return padrao;
    this.erros[campo] = "Opção inválida.";
    return (padrao ?? opcoes[0]) as T;
  }

  /** Sim/Não/vazio → true/false/null. */
  simNao(campo: string): boolean | null {
    const v = this.bruto(campo);
    if (v === "sim") return true;
    if (v === "nao") return false;
    return null;
  }

  marcado(campo: string): boolean {
    return this.bruto(campo) === "on" || this.bruto(campo) === "sim";
  }

  /** Identificador uuid opcional (vazio → null). */
  id(campo: string): string | null {
    const v = this.bruto(campo);
    if (!v) return null;
    if (!/^[0-9a-f-]{36}$/i.test(v)) this.erros[campo] = "Valor inválido.";
    return v;
  }

  get valido(): boolean {
    return Object.keys(this.erros).length === 0;
  }
}
