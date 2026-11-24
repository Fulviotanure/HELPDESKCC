"use client";
import { useActionState, useState } from "react";
import { CamposAdicionais } from "@/componentes/chamados/CamposAdicionais";
import { AreaTexto, BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado, Selecao } from "@/componentes/formulario";
import type { CampoDoServico } from "@/modulos/chamados/leitura";
import { ROTULO_URGENCIA } from "@/modulos/chamados/regras";

const caixa = "mt-1 block w-full rounded-campo border border-borda bg-superficie px-3 py-2 text-sm";

/**
 * Abertura pelo portal (especificação 03, seção 4.1): serviço com a orientação, campos adicionais visíveis ao
 * cliente, urgência, assunto e descrição. Empresa só aparece para quem tem mais de uma. Botão desabilitado durante
 * o envio (o servidor também barra o envio duplo).
 */
export function FormularioAbertura({
  acao,
  empresas,
  servicos,
  camposPorServico,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  empresas: { id: string; nome: string }[];
  servicos: { id: string; caminho: string; orientacao: string | null }[];
  camposPorServico: Record<string, CampoDoServico[]>;
}) {
  const [estado, enviar, enviando] = useActionState(acao, {});
  const e = estado.erros ?? {};
  const v = (c: string) => estado.valores?.[c] ?? "";
  const [servicoId, setServicoId] = useState(v("servicoId"));
  const servico = servicos.find((s) => s.id === servicoId);
  const valoresCampos = Object.fromEntries(
    Object.entries(estado.valores ?? {})
      .filter(([k]) => k.startsWith("campo_"))
      .map(([k, val]) => [k.slice(6), val]),
  );

  return (
    <form action={enviar} className="space-y-5 rounded-cartao border border-borda bg-superficie p-4 md:p-6">
      <MensagemEstado estado={estado} />
      {e.organizacaoId && empresas.length <= 1 && <p className="text-sm text-erro">{e.organizacaoId}</p>}

      {empresas.length > 1 && (
        <Selecao
          rotulo="Empresa *"
          id="organizacaoId"
          defaultValue={v("organizacaoId")}
          vazio="— escolha —"
          required
          opcoes={empresas.map((o) => ({ valor: o.id, rotulo: o.nome }))}
          erro={e.organizacaoId}
        />
      )}

      <label className="block text-sm font-medium">
        Sobre o que é o chamado? *
        <select
          name="servicoId"
          required
          value={servicoId}
          onChange={(ev) => setServicoId(ev.currentTarget.value)}
          className={caixa}
          aria-invalid={e.servicoId ? true : undefined}
        >
          <option value="">— escolha o serviço —</option>
          {servicos.map((s) => (
            <option key={s.id} value={s.id}>
              {s.caminho}
            </option>
          ))}
        </select>
        {e.servicoId && <span className="mt-1 block text-xs text-erro">{e.servicoId}</span>}
      </label>
      {servico?.orientacao && (
        <p role="note" className="rounded-campo border border-info/30 bg-info/10 px-3 py-2 text-sm whitespace-pre-wrap">
          <span className="font-semibold">Antes de enviar:</span> {servico.orientacao}
        </p>
      )}
      <CamposAdicionais campos={camposPorServico[servicoId] ?? []} valores={valoresCampos} erros={e} />

      <Selecao
        rotulo="Urgência"
        id="urgencia"
        defaultValue={v("urgencia") || "MEDIA"}
        opcoes={Object.entries(ROTULO_URGENCIA).map(([valor, rotulo]) => ({ valor, rotulo }))}
        erro={e.urgencia}
      />
      <Campo rotulo="Assunto * (10 a 150 caracteres)" id="assunto" defaultValue={v("assunto")} minLength={10} maxLength={150} required erro={e.assunto} />
      <AreaTexto
        rotulo="Descreva o que está acontecendo *"
        id="descricao"
        rows={7}
        defaultValue={v("descricao")}
        maxLength={20000}
        required
        erro={e.descricao}
      />
      <p className="text-xs text-texto-secundario">O envio de anexos chega em breve. Por enquanto, descreva o problema com o máximo de detalhes.</p>

      <BotaoPrimario type="submit" disabled={enviando} className="w-full md:w-auto">
        {enviando ? "Enviando…" : "Abrir chamado"}
      </BotaoPrimario>
    </form>
  );
}
