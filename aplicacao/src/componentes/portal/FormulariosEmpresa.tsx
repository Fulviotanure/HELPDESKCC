"use client";
import { useActionState, useState } from "react";
import { BotaoPerigo, BotaoPrimario, BotaoSecundario, Campo, type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

export interface DadosEmpresa {
  nomeFantasia: string;
  emailPrincipal: string | null;
  telefonePrincipal: string | null;
  telefoneSecundario: string | null;
  inscricaoEstadual: string | null;
  inscricaoMunicipal: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
}

/** Dados de contato e endereço da empresa (D-092). Razão social e CNPJ ficam só para leitura na página. */
export function FormEmpresa({ empresa, acao }: { empresa: DadosEmpresa; acao: Acao }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const v = (campo: keyof DadosEmpresa) => estado.valores?.[campo] ?? empresa[campo] ?? "";
  const e = estado.erros ?? {};
  return (
    <form action={enviar} className="flex flex-col gap-4">
      <MensagemEstado estado={estado} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Campo rotulo="Nome fantasia" id="nomeFantasia" defaultValue={v("nomeFantasia")} required maxLength={200} erro={e.nomeFantasia} />
        </div>
        <Campo rotulo="E-mail da empresa" id="emailPrincipal" type="email" defaultValue={v("emailPrincipal")} maxLength={200} erro={e.emailPrincipal} />
        <Campo rotulo="Telefone" id="telefonePrincipal" defaultValue={v("telefonePrincipal")} maxLength={30} erro={e.telefonePrincipal} />
        <Campo rotulo="Telefone 2" id="telefoneSecundario" defaultValue={v("telefoneSecundario")} maxLength={30} erro={e.telefoneSecundario} />
        <Campo rotulo="Inscrição estadual" id="inscricaoEstadual" defaultValue={v("inscricaoEstadual")} maxLength={30} erro={e.inscricaoEstadual} />
        <Campo rotulo="Inscrição municipal" id="inscricaoMunicipal" defaultValue={v("inscricaoMunicipal")} maxLength={30} erro={e.inscricaoMunicipal} />
        <Campo rotulo="CEP" id="cep" defaultValue={v("cep")} maxLength={9} inputMode="numeric" erro={e.cep} />
        <div className="sm:col-span-2">
          <Campo rotulo="Endereço" id="logradouro" defaultValue={v("logradouro")} maxLength={200} erro={e.logradouro} />
        </div>
        <Campo rotulo="Número" id="numero" defaultValue={v("numero")} maxLength={20} erro={e.numero} />
        <Campo rotulo="Complemento" id="complemento" defaultValue={v("complemento")} maxLength={100} erro={e.complemento} />
        <Campo rotulo="Bairro" id="bairro" defaultValue={v("bairro")} maxLength={100} erro={e.bairro} />
        <Campo rotulo="Cidade" id="cidade" defaultValue={v("cidade")} maxLength={100} erro={e.cidade} />
        <Campo rotulo="UF" id="uf" defaultValue={v("uf")} maxLength={2} className="uppercase" erro={e.uf} />
      </div>
      <div>
        <BotaoPrimario type="submit" disabled={pendente} className="w-auto">
          {pendente ? "Salvando…" : "Salvar dados"}
        </BotaoPrimario>
      </div>
    </form>
  );
}

/** Cadastro de funcionário: entra como Cliente comum e ativa no primeiro login com o Google desse e-mail. */
export function FormFuncionario({ acao }: { acao: Acao }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  // key: depois de cadastrar, os campos voltam vazios.
  return (
    <form action={enviar} key={estado.ok ?? "novo"} className="flex flex-col gap-4">
      <MensagemEstado estado={estado} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Nome" id="nome" defaultValue={estado.valores?.nome ?? ""} required maxLength={200} erro={estado.erros?.nome} />
        <Campo rotulo="E-mail" id="email" type="email" defaultValue={estado.valores?.email ?? ""} required maxLength={200} erro={estado.erros?.email} />
        <Campo rotulo="Cargo (opcional)" id="cargo" defaultValue={estado.valores?.cargo ?? ""} maxLength={100} erro={estado.erros?.cargo} />
      </div>
      <div>
        <BotaoPrimario type="submit" disabled={pendente} className="w-auto">
          {pendente ? "Cadastrando…" : "Cadastrar funcionário"}
        </BotaoPrimario>
      </div>
    </form>
  );
}

/** Remover com confirmação na própria linha (sem diálogo do navegador). */
export function BotaoRemoverFuncionario({ nome, acao }: { nome: string; acao: Acao }) {
  const [confirmando, setConfirmando] = useState(false);
  const [estado, enviar, pendente] = useActionState(acao, {});
  if (!confirmando) {
    return (
      <BotaoPerigo type="button" onClick={() => setConfirmando(true)} className="min-h-9 px-3 py-1 text-[13px]">
        Remover
      </BotaoPerigo>
    );
  }
  return (
    <form action={enviar} className="flex flex-wrap items-center justify-end gap-2">
      <span className="text-[13px] text-texto-secundario">Remover {nome.split(" ")[0]}?</span>
      <BotaoPerigo type="submit" disabled={pendente} className="min-h-9 px-3 py-1 text-[13px]">
        {pendente ? "Removendo…" : "Sim, remover"}
      </BotaoPerigo>
      <BotaoSecundario type="button" onClick={() => setConfirmando(false)} className="min-h-9 w-auto px-3 py-1 text-[13px]">
        Cancelar
      </BotaoSecundario>
      {estado.erro && (
        <span role="alert" className="w-full text-right text-xs text-erro">
          {estado.erro}
        </span>
      )}
    </form>
  );
}
