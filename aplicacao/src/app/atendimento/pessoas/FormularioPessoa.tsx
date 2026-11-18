"use client";
import { useActionState, useState } from "react";
import { AreaTexto, BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado, Selecao } from "@/componentes/formulario";
import { acaoSugerir } from "./acoes";

type Valores = Partial<Record<string, string | null>>;

/** Dados da pessoa. No cadastro novo, também perfil e organização inicial (sugeridos pela regra do domínio). */
export function FormularioPessoa({
  acao,
  valores,
  classificacoes,
  perfis,
  novo,
  somenteLeitura,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  valores: Valores;
  classificacoes: { id: string; nome: string }[];
  perfis?: { id: string; nome: string; tipo: string; padrao: boolean }[];
  novo: boolean;
  somenteLeitura: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [sugestao, setSugestao] = useState<{ organizacaoId: string; organizacaoNome: string } | null>(null);
  const [perfilId, setPerfilId] = useState<string>(estado.valores?.perfilAcessoId ?? "");
  const [classificacaoId, setClassificacaoId] = useState<string>(valores.classificacaoId ?? "");
  const e = estado.erros ?? {};
  const v = (campo: string) => estado.valores?.[campo] ?? valores[campo] ?? "";

  async function sugerir(email: string) {
    if (!novo || !email.includes("@")) return;
    const s = await acaoSugerir(email);
    if (!s) return setSugestao(null);
    setSugestao({ organizacaoId: s.organizacaoId, organizacaoNome: s.organizacaoNome });
    if (s.perfilAcessoId && perfis?.some((p) => p.id === s.perfilAcessoId) && !perfilId) setPerfilId(s.perfilAcessoId);
    if (s.classificacaoId && !classificacaoId) setClassificacaoId(s.classificacaoId);
  }

  return (
    <form action={enviar} className="space-y-6">
      <MensagemEstado estado={estado} />
      <fieldset disabled={somenteLeitura || pendente} className="grid min-w-0 gap-4 md:grid-cols-2">
        <Campo rotulo="Nome *" id="nome" defaultValue={v("nome")} erro={e.nome} required />
        <Campo
          rotulo="E-mail de login"
          id="email"
          type="email"
          defaultValue={v("email")}
          erro={e.email}
          onBlur={(ev) => sugerir(ev.currentTarget.value)}
        />
        {novo && perfis && (
          <Selecao
            rotulo="Perfil de acesso *"
            id="perfilAcessoId"
            value={perfilId}
            onChange={(ev) => setPerfilId(ev.currentTarget.value)}
            vazio="Escolha…"
            required
            opcoes={perfis.map((p) => ({ valor: p.id, rotulo: `${p.nome} (${p.tipo === "AGENTE" ? "agente" : "cliente"})` }))}
            erro={e.perfilAcessoId}
          />
        )}
        <Campo rotulo="CPF" id="cpf" defaultValue={v("cpf")} erro={e.cpf} />
        <Campo rotulo="Cargo" id="cargo" defaultValue={v("cargo")} erro={e.cargo} />
        <Selecao
          rotulo="Classificação"
          id="classificacaoId"
          value={classificacaoId}
          onChange={(ev) => setClassificacaoId(ev.currentTarget.value)}
          vazio="—"
          opcoes={classificacoes.map((c) => ({ valor: c.id, rotulo: c.nome }))}
          erro={e.classificacaoId}
        />
        <Campo rotulo="Código de referência" id="codigoReferencia" defaultValue={v("codigoReferencia")} erro={e.codigoReferencia} />
        <Campo rotulo="Código de referência adicional" id="codigoReferenciaAdicional" defaultValue={v("codigoReferenciaAdicional")} erro={e.codigoReferenciaAdicional} />
        {novo && sugestao && (
          <div className="rounded-campo border border-info p-3 text-sm md:col-span-2">
            <input type="hidden" name="organizacaoId" value={sugestao.organizacaoId} />
            Será vinculada a <strong>{sugestao.organizacaoNome}</strong> (sugestão pelo domínio do e-mail).
            <label className="ml-3 inline-flex items-center gap-1">
              <input type="checkbox" name="gestor" className="accent-primaria" /> gestor
            </label>
            <button type="button" className="ml-3 text-link hover:underline" onClick={() => setSugestao(null)}>
              não vincular
            </button>
            {e.organizacaoId && <span className="block text-erro">{e.organizacaoId}</span>}
          </div>
        )}
        <div className="md:col-span-2">
          <AreaTexto rotulo="Observações (só agentes veem)" id="observacoes" defaultValue={v("observacoes")} erro={e.observacoes} />
        </div>
      </fieldset>
      {!somenteLeitura && (
        <BotaoPrimario type="submit" disabled={pendente} className="w-full md:w-auto">
          {novo ? "Cadastrar" : "Salvar"}
        </BotaoPrimario>
      )}
    </form>
  );
}
