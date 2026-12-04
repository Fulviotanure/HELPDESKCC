"use client";
import { useActionState, useState } from "react";
import { AreaTexto, BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado } from "@/componentes/formulario";
import { SelecaoFlutuante } from "@/componentes/SelecaoFlutuante";

export interface EmpresaDaLista {
  id: string;
  nome: string;
  /** CNPJ (ou CPF) já formatado; vazio se a empresa não tem. */
  cnpj: string;
}

export interface ClienteDaLista {
  id: string;
  nome: string;
  email: string | null;
  /** Empresas em que tem vínculo. */
  empresas: string[];
}


/**
 * Abertura pelo agente (D-119): só assunto e descrição. Primeiro, "como agente" (o solicitante é quem está logado, ticket
 * interno) ou "para um cliente": aí escolhe a empresa ("CNPJ - nome", busca por nome ou CNPJ) e o cliente dela, ambos
 * em menu flutuante com busca (D-120). O servidor confere tudo de novo e o ticket entra em Novos (D-038).
 */
export function FormularioNovoTicket({
  acao,
  empresas,
  clientes,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  empresas: EmpresaDaLista[];
  clientes: ClienteDaLista[];
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const e = estado.erros ?? {};
  const v = (c: string) => estado.valores?.[c] ?? "";
  const [modo, setModo] = useState(v("modo"));
  const [empresaId, setEmpresaId] = useState(v("organizacaoId"));
  const [clienteId, setClienteId] = useState(v("solicitanteId"));
  // D-120: empresa e cliente em menus flutuantes com busca. Empresa como "CNPJ - nome", busca também pelos dígitos do CNPJ.
  const opcoesEmpresa = empresas.map((x) => ({ valor: x.id, rotulo: x.cnpj ? `${x.cnpj} - ${x.nome}` : x.nome, busca: x.cnpj.replace(/\D/g, "") }));
  const opcoesCliente = clientes.filter((c) => c.empresas.includes(empresaId)).map((c) => ({ valor: c.id, rotulo: c.nome, detalhe: c.email ?? undefined }));

  const opcaoModo = (valor: string, titulo: string, texto: string) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-cartao border p-4 ${modo === valor ? "border-primaria bg-selecao" : "border-borda hover:bg-selecao"}`}>
      <input type="radio" name="modoEscolha" value={valor} checked={modo === valor} onChange={() => setModo(valor)} className="mt-1 accent-primaria" />
      <span>
        <span className="block text-sm font-semibold">{titulo}</span>
        <span className="block text-xs text-texto-secundario">{texto}</span>
      </span>
    </label>
  );

  return (
    <form action={enviar} className="space-y-6">
      <MensagemEstado estado={estado} />
      <input type="hidden" name="modo" value={modo} />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Abrir o ticket</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {opcaoModo("agente", "Como agente", "Você é o solicitante. Ticket interno: o cliente não vê.")}
          {opcaoModo("cliente", "Para um cliente", "Escolha a empresa e o cliente que pediu.")}
        </div>
        {e.modo && <p className="mt-1 text-xs text-erro">{e.modo}</p>}
      </fieldset>

      {modo === "cliente" && (
        <section className="grid gap-4 md:grid-cols-2">
          <SelecaoFlutuante
            rotulo="Empresa *"
            name="organizacaoId"
            opcoes={opcoesEmpresa}
            valor={empresaId}
            aoEscolher={(id) => {
              if (id !== empresaId) setClienteId("");
              setEmpresaId(id);
            }}
            placeholder="Procurar pelo nome ou pelo CNPJ"
            vazio="Nenhuma empresa encontrada."
            erro={e.organizacaoId}
          />
          <SelecaoFlutuante
            rotulo="Cliente *"
            name="solicitanteId"
            opcoes={opcoesCliente}
            valor={clienteId}
            aoEscolher={setClienteId}
            disabled={!empresaId}
            placeholder={!empresaId ? "Escolha a empresa primeiro" : opcoesCliente.length ? "Procurar pelo nome ou e-mail" : "Esta empresa não tem clientes ativos"}
            vazio="Nenhum cliente encontrado."
            erro={e.solicitanteId}
          />
        </section>
      )}

      {modo && (
        <section className="space-y-4">
          <Campo rotulo="Assunto * (10 a 150 caracteres)" id="assunto" defaultValue={v("assunto")} minLength={10} maxLength={150} required erro={e.assunto} />
          <AreaTexto rotulo="Descrição *" id="descricao" rows={6} defaultValue={v("descricao")} maxLength={20000} required erro={e.descricao} />
          <BotaoPrimario type="submit" disabled={pendente || (modo === "cliente" && (!empresaId || !clienteId))} className="w-full md:w-auto">
            {pendente ? "Abrindo…" : "Abrir ticket"}
          </BotaoPrimario>
        </section>
      )}
    </form>
  );
}
