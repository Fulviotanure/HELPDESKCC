"use client";
import { useActionState, useState } from "react";
import { CamposAdicionais } from "@/componentes/chamados/CamposAdicionais";
import { type OpcaoFila, SeletorDestino } from "@/componentes/chamados/SeletorDestino";
import { Campo, type EstadoFormulario, MensagemEstado, Selecao } from "@/componentes/formulario";
import type { CampoDoServico } from "@/modulos/chamados/leitura";
import { ROTULO_STATUS, ROTULO_URGENCIA } from "@/modulos/chamados/regras";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

const caixa = "block w-full rounded-campo border border-borda bg-superficie px-3 py-2 text-sm";
const botao = "rounded-campo bg-primaria px-3 py-1.5 text-sm font-semibold text-primaria-texto hover:bg-primaria-hover disabled:opacity-60";

export function FormStatus({ acao, versao, destinos }: { acao: Acao; versao: number; destinos: string[] }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [status, setStatus] = useState("");
  if (!destinos.length) return <p className="text-sm text-texto-secundario">Sem mudança de status disponível.</p>;
  return (
    <form action={enviar} className="space-y-2">
      <MensagemEstado estado={estado} />
      <input type="hidden" name="versao" value={versao} />
      <select name="status" value={status} onChange={(e) => setStatus(e.currentTarget.value)} className={caixa} aria-label="Novo status" required>
        <option value="">Mudar para…</option>
        {destinos.map((s) => (
          <option key={s} value={s}>
            {ROTULO_STATUS[s as keyof typeof ROTULO_STATUS]}
          </option>
        ))}
      </select>
      {status === "CANCELADO" && <input name="motivo" required minLength={5} maxLength={2000} placeholder="Motivo do cancelamento" className={caixa} />}
      <button type="submit" disabled={pendente || !status} className={botao}>
        Aplicar
      </button>
    </form>
  );
}

export function FormEncaminhar({ acao, versao, filas }: { acao: Acao; versao: number; filas: OpcaoFila[] }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar} className="space-y-2">
      <MensagemEstado estado={estado} />
      <input type="hidden" name="versao" value={versao} />
      <SeletorDestino filas={filas} name="destino" defaultValue="" required className={caixa} aria-label="Encaminhar para" />
      <p className="text-xs text-texto-secundario">Só a fila: vai para “Novos” dela. Uma pessoa: vai para o atendimento dela.</p>
      <button type="submit" disabled={pendente} className={botao}>
        Encaminhar
      </button>
    </form>
  );
}

export function FormDados({
  acao,
  versao,
  atual,
  servicos,
  camposPorServico,
  pessoasObservaveis,
}: {
  acao: Acao;
  versao: number;
  atual: { servicoId: string | null; urgencia: string; assunto: string; justificativa: string; tags: string; observadorIds: string[]; valores: Record<string, string> };
  servicos: { id: string; caminho: string; orientacao: string | null }[];
  camposPorServico: Record<string, CampoDoServico[]>;
  pessoasObservaveis: { id: string; nome: string }[];
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [servicoId, setServicoId] = useState(atual.servicoId ?? "");
  const e = estado.erros ?? {};
  const v = (campo: string, padrao: string) => estado.valores?.[campo] ?? padrao;
  // Serviço atual inativo/fora do catálogo continua aparecendo para não sumir da tela.
  const opcoes = servicos.some((s) => s.id === atual.servicoId) || !atual.servicoId ? servicos : [{ id: atual.servicoId, caminho: "(serviço atual, desativado)", orientacao: null }, ...servicos];

  return (
    <form action={enviar} className="space-y-3">
      <MensagemEstado estado={estado} />
      <input type="hidden" name="versao" value={versao} />
      <label className="block text-sm font-medium">
        Serviço *
        <select name="servicoId" value={servicoId} onChange={(ev) => setServicoId(ev.currentTarget.value)} className={`${caixa} mt-1`} aria-invalid={e.servicoId ? true : undefined}>
          <option value="">— escolha —</option>
          {opcoes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.caminho}
            </option>
          ))}
        </select>
        {e.servicoId && <span className="mt-1 block text-xs text-erro">{e.servicoId}</span>}
      </label>
      <Selecao
        rotulo="Urgência"
        id="urgencia"
        defaultValue={v("urgencia", atual.urgencia)}
        opcoes={Object.entries(ROTULO_URGENCIA).map(([valor, rotulo]) => ({ valor, rotulo }))}
        erro={e.urgencia}
      />
      <Campo rotulo="Assunto *" id="assunto" defaultValue={v("assunto", atual.assunto)} minLength={10} maxLength={150} required erro={e.assunto} />
      <Campo rotulo="Tags (o cliente vê; separadas por vírgula)" id="tags" defaultValue={v("tags", atual.tags)} erro={e.tags} />
      <label className="block text-sm font-medium">
        Justificativa (o cliente vê)
        <textarea name="justificativa" rows={2} maxLength={5000} defaultValue={v("justificativa", atual.justificativa)} className={`${caixa} mt-1`} />
      </label>
      {pessoasObservaveis.length > 0 && (
        <fieldset className="text-sm">
          <legend className="font-medium">Observadores</legend>
          <input type="hidden" name="observadoresEnviados" value="1" />
          <div className="mt-1 max-h-32 space-y-1 overflow-y-auto">
            {pessoasObservaveis.map((p) => (
              <label key={p.id} className="flex items-center gap-2">
                <input type="checkbox" name="observadorIds" value={p.id} defaultChecked={atual.observadorIds.includes(p.id)} className="accent-primaria" />
                {p.nome}
              </label>
            ))}
          </div>
          {e.observadorIds && <span className="mt-1 block text-xs text-erro">{e.observadorIds}</span>}
        </fieldset>
      )}
      <CamposAdicionais campos={camposPorServico[servicoId] ?? []} valores={atual.valores} erros={e} />
      {e.campos && <p className="text-xs text-erro">{e.campos}</p>}
      <button type="submit" disabled={pendente} className={botao}>
        Salvar dados
      </button>
    </form>
  );
}
