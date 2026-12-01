"use client";
import { useActionState } from "react";
import { Aviso, BotaoPrimario, Campo } from "@/componentes/formulario";
import { enviarCargo, enviarEmpresa } from "./acoes";

export function FormularioCargo({ cargos }: { cargos: { id: string; nome: string; descricao: string | null }[] }) {
  const [estado, acao, pendente] = useActionState(enviarCargo, {});
  return (
    <form action={acao} className="space-y-4">
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Qual é o seu cargo?</legend>
        {cargos.map((c) => (
          <label key={c.id} className="flex cursor-pointer items-start gap-3 rounded-campo border border-borda-forte p-3 has-checked:border-primaria has-checked:bg-selecao">
            <input type="radio" name="perfil" value={c.id} required className="mt-1 accent-primaria" />
            <span>
              <span className="block text-sm font-semibold">{c.nome}</span>
              {c.descricao && <span className="block text-xs text-texto-secundario">{c.descricao}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <BotaoPrimario type="submit" disabled={pendente}>
        Enviar para aprovação
      </BotaoPrimario>
    </form>
  );
}

export function FormularioEmpresa() {
  const [estado, acao, pendente] = useActionState(enviarEmpresa, {});
  return (
    <form action={acao} className="space-y-4">
      {estado.erro && <Aviso tipo="erro">{estado.erro}</Aviso>}
      <Campo rotulo="Nome da empresa" id="empresa" name="empresa" required minLength={2} maxLength={200} autoComplete="organization" />
      <Campo
        rotulo="CNPJ da empresa"
        id="cnpj"
        name="cnpj"
        required
        inputMode="text"
        placeholder="00.000.000/0000-00"
        maxLength={18}
        pattern="[0-9A-Za-z.\-/ ]{14,18}"
      />
      <BotaoPrimario type="submit" disabled={pendente}>
        Continuar
      </BotaoPrimario>
    </form>
  );
}
