"use client";
import { useActionState, useState } from "react";
import { CamposAdicionais } from "@/componentes/chamados/CamposAdicionais";
import { AreaTexto, BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado, Selecao } from "@/componentes/formulario";
import type { CampoDoServico } from "@/modulos/chamados/leitura";
import { ROTULO_ORIGEM, ROTULO_URGENCIA } from "@/modulos/chamados/regras";

export interface Solicitante {
  id: string;
  nome: string;
  tipo: "CLIENTE" | "AGENTE";
  organizacoes: { id: string; nome: string }[];
  /** Pode ser solicitante (sem bloqueio nem acesso pendente): só quem é entra na lista de outros solicitantes. */
  elegivel: boolean;
}

const unicaEmpresa = (s: Solicitante | undefined) => (s?.organizacoes.length === 1 ? s.organizacoes[0].id : "");

const caixa = "mt-1 block w-full rounded-campo border border-borda-forte bg-superficie px-3 py-2 text-sm";

/**
 * Abertura pelo agente (telefone, WhatsApp, e-mail, interno). Entra na fila de entrada (Suporte – N1, D-038).
 * Organização vem dos vínculos do solicitante; campos adicionais acompanham o serviço escolhido.
 */
export function FormularioNovoTicket({
  acao,
  solicitantes,
  servicos,
  camposPorServico,
  origens,
  podeAcrescentarSolicitantes,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  solicitantes: Solicitante[];
  servicos: { id: string; caminho: string; orientacao: string | null }[];
  camposPorServico: Record<string, CampoDoServico[]>;
  origens: string[];
  /** Só quem também tem chamados.ver_todos acrescenta solicitantes (o servidor confere de novo). */
  podeAcrescentarSolicitantes: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const e = estado.erros ?? {};
  const v = (c: string) => estado.valores?.[c] ?? "";
  const [filtro, setFiltro] = useState("");
  const [solicitanteId, setSolicitanteId] = useState(v("solicitanteId"));
  const [servicoId, setServicoId] = useState(v("servicoId"));
  const [interno, setInterno] = useState(v("interno") === "on");
  const [organizacaoId, setOrganizacaoId] = useState(v("organizacaoId") || unicaEmpresa(solicitantes.find((s) => s.id === v("solicitanteId"))));
  const [adicionais, setAdicionais] = useState<string[]>([]);
  const solicitante = solicitantes.find((s) => s.id === solicitanteId);
  // Outros solicitantes (D-058, D-067): clientes elegíveis da empresa escolhida; ticket interno não tem.
  const candidatos = !podeAcrescentarSolicitantes || interno || !organizacaoId ? [] : solicitantes.filter((s) => s.tipo === "CLIENTE" && s.elegivel && s.id !== solicitanteId && s.organizacoes.some((o) => o.id === organizacaoId));
  const escolherSolicitante = (id: string) => {
    setSolicitanteId(id);
    setOrganizacaoId(unicaEmpresa(solicitantes.find((s) => s.id === id)));
    setAdicionais([]);
  };
  const servico = servicos.find((s) => s.id === servicoId);
  const termo = filtro.trim().toLowerCase();
  const visiveis = solicitantes.filter((s) => (interno || s.tipo === "CLIENTE") && (!termo || s.nome.toLowerCase().includes(termo) || s.organizacoes.some((o) => o.nome.toLowerCase().includes(termo))));
  const valoresCampos = Object.fromEntries(Object.entries(estado.valores ?? {}).filter(([k]) => k.startsWith("campo_")).map(([k, val]) => [k.slice(6), val]));

  return (
    <form action={enviar} className="space-y-6">
      <MensagemEstado estado={estado} />
      <section className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="interno" checked={interno} onChange={(ev) => setInterno(ev.currentTarget.checked)} className="accent-primaria" />
            Ticket interno (aberto pela equipe; o cliente não vê)
          </label>
        </div>
        <div>
          <label className="block text-sm font-medium">
            Procurar solicitante
            <input value={filtro} onChange={(ev) => setFiltro(ev.currentTarget.value)} placeholder="Nome ou empresa" className={caixa} />
          </label>
          <label className="mt-2 block text-sm font-medium">
            Solicitante *
            <select name="solicitanteId" required value={solicitanteId} onChange={(ev) => escolherSolicitante(ev.currentTarget.value)} className={caixa} size={6} aria-invalid={e.solicitanteId ? true : undefined}>
              {visiveis.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                  {s.organizacoes.length ? ` — ${s.organizacoes.map((o) => o.nome).join(", ")}` : ""}
                  {s.tipo === "AGENTE" ? " (agente)" : ""}
                </option>
              ))}
            </select>
            {e.solicitanteId && <span className="mt-1 block text-xs text-erro">{e.solicitanteId}</span>}
          </label>
        </div>
        <div className="space-y-4">
          <Selecao
            rotulo={solicitante?.tipo === "CLIENTE" ? "Empresa *" : "Empresa"}
            id="organizacaoId"
            value={organizacaoId}
            onChange={(ev) => {
              setOrganizacaoId(ev.currentTarget.value);
              setAdicionais([]);
            }}
            vazio="—"
            opcoes={(solicitante?.organizacoes ?? []).map((o) => ({ valor: o.id, rotulo: o.nome }))}
            erro={e.organizacaoId}
          />
          {candidatos.length > 0 && (
            <fieldset className="rounded-campo border border-borda p-3">
              <legend className="px-1 text-sm font-medium">Outros solicitantes (opcional)</legend>
              <p className="mb-2 text-xs text-texto-secundario">Também veem o ticket no portal, respondem e aprovam ou recusam a solução.</p>
              <div className="max-h-44 space-y-1 overflow-y-auto">
                {candidatos.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="solicitanteAdicional"
                      value={c.id}
                      checked={adicionais.includes(c.id)}
                      onChange={() => setAdicionais(adicionais.includes(c.id) ? adicionais.filter((x) => x !== c.id) : [...adicionais, c.id])}
                      className="accent-primaria"
                    />
                    {c.nome}
                  </label>
                ))}
              </div>
              {e.solicitantesAdicionais && <span className="mt-1 block text-xs text-erro">{e.solicitantesAdicionais}</span>}
            </fieldset>
          )}
          <Selecao rotulo="Origem *" id="origem" defaultValue={v("origem") || "TELEFONE"} opcoes={origens.map((o) => ({ valor: o, rotulo: ROTULO_ORIGEM[o as keyof typeof ROTULO_ORIGEM] }))} erro={e.origem} />
          <Selecao
            rotulo="Urgência"
            id="urgencia"
            defaultValue={v("urgencia") || "NORMAL"}
            opcoes={Object.entries(ROTULO_URGENCIA).map(([valor, rotulo]) => ({ valor, rotulo }))}
            erro={e.urgencia}
          />
        </div>
      </section>

      <section className="space-y-4">
        <label className="block text-sm font-medium">
          Serviço *
          <select name="servicoId" required value={servicoId} onChange={(ev) => setServicoId(ev.currentTarget.value)} className={caixa} aria-invalid={e.servicoId ? true : undefined}>
            <option value="">— escolha —</option>
            {servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.caminho}
              </option>
            ))}
          </select>
          {e.servicoId && <span className="mt-1 block text-xs text-erro">{e.servicoId}</span>}
        </label>
        {servico?.orientacao && <p className="rounded-campo bg-selecao px-3 py-2 text-sm">Orientação: {servico.orientacao}</p>}
        <CamposAdicionais campos={camposPorServico[servicoId] ?? []} valores={valoresCampos} erros={e} />
        <Campo rotulo="Assunto * (10 a 150 caracteres)" id="assunto" defaultValue={v("assunto")} minLength={10} maxLength={150} required erro={e.assunto} />
        <AreaTexto rotulo="Descrição *" id="descricao" rows={6} defaultValue={v("descricao")} maxLength={20000} required erro={e.descricao} />
      </section>

      <BotaoPrimario type="submit" disabled={pendente} className="w-full md:w-auto">
        Abrir ticket
      </BotaoPrimario>
    </form>
  );
}
