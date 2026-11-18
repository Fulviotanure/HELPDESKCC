import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { banco } from "@/lib/banco";
import { listarFila } from "@/modulos/acesso/aprovacoes";
import { exigirAlgumaPermissao, type PessoaLogada } from "@/modulos/acesso/sessao";
import { formatarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { permissoesQueNaoPodeConceder } from "@/modulos/permissoes/regras";
import { AcoesAgente, AcoesCliente, AcoesNovoContato } from "./BotoesAprovacao";

export const metadata: Metadata = { title: "Aprovações" };

/** Perfis de agente que o autor pode atribuir (só os com permissões que ele tem — proteção 8). */
async function perfisAtribuiveis(autor: PessoaLogada) {
  const perfis = await banco.perfilAcesso.findMany({
    where: { tipo: "AGENTE" },
    include: { permissoes: { select: { chave: true } } },
    orderBy: { nome: "asc" },
  });
  return perfis
    .filter((p) => permissoesQueNaoPodeConceder(autor.permissoes, p.permissoes.map((x) => x.chave)).length === 0)
    .map((p) => ({ id: p.id, nome: p.nome }));
}

function Secao({ titulo, vazio, children }: { titulo: string; vazio: boolean; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {vazio ? (
        <p className="mt-2 text-sm text-texto-secundario">Nada aguardando.</p>
      ) : (
        <ul className="mt-3 divide-y divide-borda rounded-cartao border border-borda bg-superficie">{children}</ul>
      )}
    </section>
  );
}

function Linha({ nome, email, detalhe, children }: { nome: string; email: string | null; detalhe: ReactNode; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <p className="font-semibold">{nome}</p>
        <p className="text-sm text-texto-secundario">{email}</p>
        <p className="text-sm">{detalhe}</p>
      </div>
      {children}
    </li>
  );
}

async function Fila() {
  const autor = await exigirAlgumaPermissao(["pessoas.aprovar_agente", "pessoas.aprovar_cliente"]);
  const { agentes, clientes, novosContatos } = await listarFila(autor);
  const podeAgente = autor.permissoes.has("pessoas.aprovar_agente");
  const podeCadastrarEmpresa = autor.permissoes.has("organizacoes.cadastrar");
  const perfis = podeAgente ? await perfisAtribuiveis(autor) : [];

  return (
    <>
      {podeAgente && (
        <Secao titulo="Agentes aguardando aprovação" vazio={agentes.length === 0}>
          {agentes.map((a) => (
            <Linha key={a.id} nome={a.nome} email={a.email} detalhe={<>Cargo pedido: {a.perfilSolicitado?.nome ?? "—"}</>}>
              <AcoesAgente pessoaId={a.id} perfilSolicitadoId={a.perfilSolicitado?.id ?? null} perfis={perfis} />
            </Linha>
          ))}
        </Secao>
      )}
      {autor.permissoes.has("pessoas.aprovar_cliente") && (
        <>
          <Secao titulo="Clientes com empresa não cadastrada" vazio={clientes.length === 0}>
            {clientes.map((c) => (
              <Linha
                key={c.id}
                nome={c.nome}
                email={c.email}
                detalhe={
                  <>
                    {c.empresaInformada} · CNPJ {c.cnpjInformado ? formatarDocumento(c.cnpjInformado) : "—"}
                    {c.empresaCadastrada && <> · já cadastrada como {c.empresaCadastrada.nomeFantasia}</>}
                  </>
                }
              >
                <AcoesCliente
                  pessoaId={c.id}
                  rotuloAprovar={
                    c.empresaCadastrada
                      ? "Aprovar e vincular"
                      : podeCadastrarEmpresa
                        ? "Cadastrar empresa e aprovar"
                        : null
                  }
                />
              </Linha>
            ))}
          </Secao>
          <Secao titulo="Novos contatos vinculados (conferência)" vazio={novosContatos.length === 0}>
            {novosContatos.map((c) => (
              <Linha
                key={c.id}
                nome={c.nome}
                email={c.email}
                detalhe={
                  <>
                    Informou {c.empresaInformada} · vinculado a {c.vinculos.map((v) => v.organizacao.nomeFantasia).join(", ")}
                  </>
                }
              >
                <AcoesNovoContato pessoaId={c.id} />
              </Linha>
            ))}
          </Secao>
        </>
      )}
    </>
  );
}

export default function PaginaAprovacoes() {
  return (
    <main>
      <Cabecalho titulo="Aprovações de acesso" />
      <Suspense fallback={<p className="mt-4 text-sm text-texto-secundario">Carregando…</p>}>
        <Fila />
      </Suspense>
    </main>
  );
}
