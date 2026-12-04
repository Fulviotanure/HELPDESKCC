import { Campo, Selecao } from "@/componentes/formulario";
import type { CampoDoServico } from "@/modulos/chamados/leitura";

/** Campos adicionais do serviço escolhido (nome do campo no formulário: campo_<id>). */
export function CamposAdicionais({
  campos,
  valores,
  erros,
  salvarAoEscolher = false,
}: {
  campos: CampoDoServico[];
  valores: Record<string, string>;
  erros: Record<string, string>;
  /** Envia o formulário ao escolher numa lista (formulário que salva ao mudar, D-100). */
  salvarAoEscolher?: boolean;
}) {
  if (!campos.length) return null;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {campos.map((c) => {
        const id = `campo_${c.id}`;
        const rotulo = `${c.nome}${c.obrigatorio ? " *" : ""}${c.visivelCliente ? "" : " (interno)"}`;
        if (c.tipo === "LISTA") {
          return (
            <Selecao
              key={c.id}
              rotulo={rotulo}
              id={id}
              defaultValue={valores[c.id] ?? ""}
              vazio="—"
              opcoes={c.opcoes.map((o) => ({ valor: o, rotulo: o }))}
              erro={erros[id]}
              enviarAoEscolher={salvarAoEscolher}
            />
          );
        }
        return (
          <Campo
            key={c.id}
            rotulo={rotulo}
            id={id}
            type={c.tipo === "DATA" ? "date" : "text"}
            inputMode={c.tipo === "NUMERO" ? "decimal" : undefined}
            defaultValue={valores[c.id] ?? ""}
            erro={erros[id]}
            required={c.obrigatorio}
            maxLength={1000}
          />
        );
      })}
    </div>
  );
}
