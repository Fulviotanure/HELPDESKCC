import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from "react";
import { type OpcaoFlutuante, SelecaoCampo } from "./SelecaoFlutuante";

/** Peças de formulário com os tokens da identidade visual. */

const classeCampo =
  "mt-1 block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-texto placeholder:text-texto-desabilitado focus:outline-2 focus:outline-foco disabled:bg-fundo disabled:text-texto-secundario aria-invalid:border-erro";

function Erro({ texto }: { texto?: string }) {
  return texto ? <span className="mt-1 block text-xs text-erro">{texto}</span> : null;
}

export function Campo({
  rotulo,
  id,
  erro,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { rotulo: string; id: string; erro?: string }) {
  return (
    <label htmlFor={id} className="block text-sm font-medium">
      {rotulo}
      <input id={id} name={id} {...props} aria-invalid={erro ? true : undefined} className={classeCampo} />
      <Erro texto={erro} />
    </label>
  );
}

/** Escolha única de uma lista: sempre a seleção flutuante com busca no campo (D-120, D-121). */
export function Selecao({
  rotulo,
  id,
  erro,
  opcoes,
  vazio,
  defaultValue,
  value,
  aoEscolher,
  disabled,
  enviarAoEscolher,
  recolher,
}: {
  rotulo: string;
  id: string;
  erro?: string;
  opcoes: OpcaoFlutuante[];
  /** Árvore recolhível (D-127), com opções de `opcoesDeServico`. */
  recolher?: boolean;
  vazio?: string;
  defaultValue?: string;
  value?: string;
  aoEscolher?: (valor: string) => void;
  disabled?: boolean;
  /** Envia o formulário ao escolher (formulário que salva ao mudar, D-100). */
  enviarAoEscolher?: boolean;
}) {
  return (
    <SelecaoCampo
      enviarAoEscolher={enviarAoEscolher}
      rotulo={rotulo}
      name={id}
      opcoes={opcoes}
      vazio={vazio}
      valorInicial={defaultValue}
      valor={value}
      aoEscolher={aoEscolher}
      erro={erro}
      disabled={disabled}
      recolher={recolher}
    />
  );
}

export function AreaTexto({
  rotulo,
  id,
  erro,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { rotulo: string; id: string; erro?: string }) {
  return (
    <label htmlFor={id} className="block text-sm font-medium">
      {rotulo}
      <textarea id={id} name={id} rows={4} {...props} aria-invalid={erro ? true : undefined} className={classeCampo} />
      <Erro texto={erro} />
    </label>
  );
}

export function BotaoPrimario({ children, className = "w-full", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`${className} rounded-campo bg-primaria px-4 py-2 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60`}
    >
      {children}
    </button>
  );
}

export function BotaoSecundario({ children, className = "w-full", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`${className} rounded-campo border border-borda-forte bg-superficie px-4 py-2 text-sm font-semibold text-texto hover:bg-hover-linha disabled:opacity-60`}
    >
      {children}
    </button>
  );
}

export function BotaoPerigo({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`${className} rounded-campo border border-erro px-4 py-2 text-sm font-semibold text-erro hover:bg-selecao disabled:opacity-60`}
    >
      {children}
    </button>
  );
}

export function Aviso({ tipo, children }: { tipo: "erro" | "sucesso" | "info"; children: ReactNode }) {
  const cor = { erro: "border-erro text-erro", sucesso: "border-sucesso text-sucesso", info: "border-info text-info" }[tipo];
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className={`rounded-campo border px-3 py-2 text-sm ${cor}`}>
      {children}
    </p>
  );
}

/** Estado padrão devolvido pelas ações de formulário. */
export interface EstadoFormulario {
  erro?: string;
  ok?: string;
  erros?: Record<string, string>;
  /** Valores enviados, para o formulário não perder o que foi digitado quando há erro. */
  valores?: Record<string, string>;
}

export function valoresDoFormulario(dados: FormData): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const [k, v] of dados.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) saida[k] = v;
  return saida;
}

export function MensagemEstado({ estado }: { estado: EstadoFormulario }) {
  if (estado.erro) return <Aviso tipo="erro">{estado.erro}</Aviso>;
  if (estado.erros && Object.keys(estado.erros).length) return <Aviso tipo="erro">Confira os campos destacados.</Aviso>;
  if (estado.ok) return <Aviso tipo="sucesso">{estado.ok}</Aviso>;
  return null;
}
