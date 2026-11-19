"use client";
import { useActionState, useState } from "react";
import { AreaTexto, BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado, Selecao } from "@/componentes/formulario";
import { GRUPOS_PERMISSAO } from "@/modulos/permissoes/catalogo";

type Acao = (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;

/**
 * Edição de perfil com matriz de permissões por grupo. Caixas desabilitadas = permissões que quem está logado não
 * possui e por isso não pode conceder (proteção 2). O servidor confere de novo.
 */
export function MatrizPerfil({
  acao,
  perfil,
  podeConceder,
  somenteLeitura,
  motivoSomenteLeitura,
  equipes,
}: {
  acao: Acao;
  perfil: {
    nome: string;
    descricao: string | null;
    tipo: "AGENTE" | "CLIENTE";
    escopoChamadosCliente: string | null;
    padrao: boolean;
    chaves: string[];
    filas: string[];
    sistema?: boolean;
  } | null;
  /** Equipes ativas, para marcar as filas que o perfil acompanha (D-038). */
  equipes: { id: string; nome: string }[];
  podeConceder: string[];
  somenteLeitura: boolean;
  motivoSomenteLeitura?: string;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [tipo, setTipo] = useState<"AGENTE" | "CLIENTE">(perfil?.tipo ?? "AGENTE");
  const marcadas = new Set(perfil?.chaves ?? []);
  const permitidas = new Set(podeConceder);
  const filas = new Set(perfil?.filas ?? []);

  return (
    <form action={enviar} className="space-y-6">
      <MensagemEstado estado={estado} />
      {motivoSomenteLeitura && <p className="text-sm text-texto-secundario">{motivoSomenteLeitura}</p>}
      <fieldset disabled={somenteLeitura || pendente} className="min-w-0 space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <Campo rotulo="Nome *" id="nome" defaultValue={perfil?.nome ?? ""} required maxLength={100} />
          {perfil ? (
            <div className="text-sm">
              <span className="font-medium">Tipo</span>
              <p className="mt-3">{perfil.tipo === "AGENTE" ? "Agente" : "Cliente"} (não muda depois de criado)</p>
            </div>
          ) : (
            <Selecao
              rotulo="Tipo *"
              id="tipo"
              value={tipo}
              onChange={(e) => setTipo(e.currentTarget.value as "AGENTE" | "CLIENTE")}
              opcoes={[
                { valor: "AGENTE", rotulo: "Agente" },
                { valor: "CLIENTE", rotulo: "Cliente" },
              ]}
            />
          )}
          <div className="md:col-span-2">
            <AreaTexto rotulo="Descrição" id="descricao" rows={2} defaultValue={perfil?.descricao ?? ""} maxLength={500} />
          </div>
          {tipo === "CLIENTE" && (
            <Selecao
              rotulo="O cliente vê *"
              id="escopoChamadosCliente"
              defaultValue={perfil?.escopoChamadosCliente ?? "PROPRIOS"}
              opcoes={[
                { valor: "PROPRIOS", rotulo: "Só os próprios chamados" },
                { valor: "ORGANIZACAO", rotulo: "Os chamados das organizações em que é gestor" },
              ]}
            />
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="padrao" defaultChecked={perfil?.padrao ?? false} className="accent-primaria" />
            Perfil sugerido ao cadastrar {tipo === "AGENTE" ? "agentes" : "clientes"}
          </label>
        </div>

        {tipo === "AGENTE" && (
          <fieldset className="rounded-cartao border border-borda p-4">
            <legend className="px-1 text-sm font-semibold">Filas que este perfil acompanha</legend>
            <p className="mb-3 text-xs text-texto-secundario">
              Definem o que aparece em “Novos” e “Todos” no seletor de fila do menu. Qualquer agente abre qualquer ticket por
              busca ou link.
            </p>
            {perfil?.sistema ? (
              <p className="text-sm">Administradores acompanham todas as filas.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {equipes.map((e) => (
                  <label key={e.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="fila" value={e.id} defaultChecked={filas.has(e.id)} className="accent-primaria" />
                    {e.nome}
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}
        {tipo === "AGENTE" ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {GRUPOS_PERMISSAO.map((g) => (
              <fieldset key={g.grupo} className="rounded-cartao border border-borda p-4">
                <legend className="px-1 text-sm font-semibold">{g.grupo}</legend>
                <div className="space-y-2">
                  {g.permissoes.map((p) => {
                    const pode = permitidas.has(p.chave);
                    return (
                      <label key={p.chave} className={`flex items-start gap-2 text-sm ${pode ? "" : "text-texto-desabilitado"}`}>
                        <input
                          type="checkbox"
                          name="chave"
                          value={p.chave}
                          defaultChecked={marcadas.has(p.chave)}
                          disabled={!pode}
                          className="mt-0.5 accent-primaria"
                        />
                        <span>
                          {p.descricao}
                          {!pode && <span className="block text-xs">você não possui esta permissão</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        ) : (
          <p className="text-sm text-texto-secundario">Perfis de cliente não recebem permissões de agente; só o escopo de chamados.</p>
        )}
      </fieldset>
      {!somenteLeitura && (
        <BotaoPrimario type="submit" disabled={pendente} className="w-full md:w-auto">
          Salvar perfil
        </BotaoPrimario>
      )}
    </form>
  );
}
