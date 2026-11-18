import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { Cabecalho } from "@/componentes/atendimento/Cabecalho";
import { BotaoAcao, FormularioLinha } from "@/componentes/FormularioLinha";
import { exigirPermissao } from "@/modulos/acesso/sessao";
import { formatarDocumento } from "@/modulos/documentos/cnpj-cpf";
import { obterOrganizacao, opcoesOrganizacao } from "@/modulos/organizacoes/servico";
import { ROTULO_SITUACAO_ACESSO } from "@/modulos/pessoas/servico";
import {
  acaoAdicionarDominio,
  acaoCriarDepartamento,
  acaoExcluirDepartamento,
  acaoExcluirOrganizacao,
  acaoRemoverDominio,
  acaoSalvarOrganizacao,
} from "../acoes";
import { FormularioOrganizacao } from "../FormularioOrganizacao";

export const metadata: Metadata = { title: "Organização" };

function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-cartao border border-borda bg-superficie p-6">
      <h2 className="mb-4 text-lg font-semibold">{titulo}</h2>
      {children}
    </section>
  );
}

/** Só os campos escalares editáveis vão para o formulário (cliente). */
function camposDoFormulario(org: NonNullable<Awaited<ReturnType<typeof obterOrganizacao>>>) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { dominios, departamentos, vinculos, classificacao, csResponsavel, criadoEm, atualizadoEm, excluidoEm, ...campos } = org;
  return {
    ...campos,
    cnpjCpf: campos.cnpjCpf ? formatarDocumento(campos.cnpjCpf) : null,
    cnpjCpfEmpresaContabil: campos.cnpjCpfEmpresaContabil ? formatarDocumento(campos.cnpjCpfEmpresaContabil) : null,
  };
}

const campoLinha = "rounded-campo border border-borda bg-superficie px-3 py-2 text-sm";

async function Conteudo({ params }: { params: PageProps<"/atendimento/organizacoes/[id]">["params"] }) {
  const autor = await exigirPermissao("organizacoes.ver");
  const { id } = await params;
  const org = await obterOrganizacao(autor, id);
  if (!org) notFound();
  const { classificacoes, agentes } = await opcoesOrganizacao();
  const pode = (chave: Parameters<typeof autor.permissoes.has>[0]) => autor.permissoes.has(chave);
  const podeCadastrar = pode("organizacoes.cadastrar");

  return (
    <>
      <Cabecalho
        titulo={org.nomeFantasia}
        trilha={[{ rotulo: "Organizações", href: "/atendimento/organizacoes" }]}
        acoes={
          pode("organizacoes.excluir") && (
            <BotaoAcao
              acao={acaoExcluirOrganizacao.bind(null, org.id)}
              rotulo="Excluir organização"
              confirmar="Excluir esta organização? Ela some das listas, mas continua no histórico."
              perigo
            />
          )
        }
      />
      <div className="space-y-6">
        <Cartao titulo="Cadastro">
          <FormularioOrganizacao
            acao={acaoSalvarOrganizacao.bind(null, org.id)}
            valores={camposDoFormulario(org)}
            classificacoes={classificacoes}
            agentes={agentes}
            somenteLeitura={!podeCadastrar}
          />
        </Cartao>

        <Cartao titulo="Domínios">
          <ul className="mb-4 space-y-1 text-sm">
            {org.dominios.map((d) => (
              <li key={d.id} className="flex items-center gap-3">
                <span>{d.dominio}</span>
                {podeCadastrar && <BotaoAcao acao={acaoRemoverDominio.bind(null, d.id)} rotulo="remover" perigo />}
              </li>
            ))}
            {org.dominios.length === 0 && <li className="text-texto-secundario">Nenhum domínio.</li>}
          </ul>
          {podeCadastrar && (
            <FormularioLinha acao={acaoAdicionarDominio.bind(null, org.id)} rotuloBotao="Adicionar">
              <input name="dominio" placeholder="empresa.com.br" aria-label="Domínio" required className={campoLinha} />
            </FormularioLinha>
          )}
        </Cartao>

        {pode("departamentos.ver") && (
          <Cartao titulo="Departamentos">
            <ul className="mb-4 space-y-1 text-sm">
              {org.departamentos.map((d) => (
                <li key={d.id} className="flex items-center gap-3">
                  <span>{d.nomeFantasia}</span>
                  {pode("departamentos.excluir") && (
                    <BotaoAcao acao={acaoExcluirDepartamento.bind(null, d.id)} rotulo="excluir" confirmar="Excluir este departamento?" perigo />
                  )}
                </li>
              ))}
              {org.departamentos.length === 0 && <li className="text-texto-secundario">Nenhum departamento.</li>}
            </ul>
            {pode("departamentos.cadastrar") && (
              <FormularioLinha acao={acaoCriarDepartamento.bind(null, org.id)} rotuloBotao="Criar departamento">
                <input name="nome" placeholder="Nome do departamento" aria-label="Nome do departamento" required className={campoLinha} />
              </FormularioLinha>
            )}
          </Cartao>
        )}

        <Cartao titulo="Pessoas">
          <ul className="divide-y divide-borda text-sm">
            {org.vinculos.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link href={`/atendimento/pessoas/${v.pessoa.id}`} className="font-semibold text-link hover:underline">
                    {v.pessoa.nome}
                  </Link>{" "}
                  <span className="text-texto-secundario">{v.pessoa.email}</span>
                  {v.gestor && <span className="ml-2 rounded-campo bg-selecao px-2 py-0.5 text-xs font-semibold">Gestor</span>}
                </span>
                <span className="text-texto-secundario">{ROTULO_SITUACAO_ACESSO[v.pessoa.situacaoAcesso]}</span>
              </li>
            ))}
            {org.vinculos.length === 0 && <li className="py-2 text-texto-secundario">Nenhuma pessoa vinculada.</li>}
          </ul>
        </Cartao>
      </div>
    </>
  );
}

export default function PaginaOrganizacao(props: PageProps<"/atendimento/organizacoes/[id]">) {
  return (
    <main>
      <Suspense fallback={<p className="text-sm text-texto-secundario">Carregando…</p>}>
        <Conteudo params={props.params} />
      </Suspense>
    </main>
  );
}
