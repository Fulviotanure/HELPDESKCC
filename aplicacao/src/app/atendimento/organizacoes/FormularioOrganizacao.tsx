"use client";
import { useActionState } from "react";
import { Abas } from "@/componentes/Abas";
import { AreaTexto, BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado, Selecao } from "@/componentes/formulario";

type Valores = Partial<Record<string, string | boolean | null>>;

const SITUACOES = [
  { valor: "ATIVO", rotulo: "Ativo" },
  { valor: "EM_IMPLANTACAO", rotulo: "Em implantação" },
  { valor: "BLOQUEADO", rotulo: "Bloqueado" },
  { valor: "INATIVO", rotulo: "Inativo" },
];

export function FormularioOrganizacao({
  acao,
  valores,
  classificacoes,
  agentes,
  somenteLeitura,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  valores: Valores;
  classificacoes: { id: string; nome: string }[];
  agentes: { id: string; nome: string }[];
  somenteLeitura: boolean;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const e = estado.erros ?? {};
  const v = (campo: string) =>
    estado.valores?.[campo] ?? (typeof valores[campo] === "string" ? (valores[campo] as string) : "");
  const extrato =
    estado.valores?.extratoAutomatico ??
    (valores.extratoAutomatico === true ? "sim" : valores.extratoAutomatico === false ? "nao" : "");

  const grade = "grid gap-4 md:grid-cols-2";
  return (
    <form action={enviar} className="space-y-6">
      <MensagemEstado estado={estado} />
      <fieldset disabled={somenteLeitura || pendente} className="min-w-0">
        <Abas
          abas={[
            {
              id: "dados",
              rotulo: "Dados",
              conteudo: (
                <div className={grade}>
                  <Campo rotulo="Nome fantasia *" id="nomeFantasia" defaultValue={v("nomeFantasia")} erro={e.nomeFantasia} required />
                  <Campo rotulo="Razão social *" id="razaoSocial" defaultValue={v("razaoSocial")} erro={e.razaoSocial} required />
                  <Campo rotulo="CNPJ/CPF" id="cnpjCpf" defaultValue={v("cnpjCpf")} erro={e.cnpjCpf} placeholder="Com ou sem pontuação" />
                  <Selecao rotulo="Situação" id="situacao" defaultValue={v("situacao") || "ATIVO"} opcoes={SITUACOES} erro={e.situacao} />
                  <Selecao
                    rotulo="Classificação"
                    id="classificacaoId"
                    defaultValue={v("classificacaoId")}
                    vazio="—"
                    opcoes={classificacoes.map((c) => ({ valor: c.id, rotulo: c.nome }))}
                    erro={e.classificacaoId}
                  />
                  <Campo rotulo="Ramo de atividade" id="ramoAtividade" defaultValue={v("ramoAtividade")} erro={e.ramoAtividade} />
                  <Campo rotulo="Inscrição estadual" id="inscricaoEstadual" defaultValue={v("inscricaoEstadual")} erro={e.inscricaoEstadual} />
                  <Campo rotulo="Inscrição municipal" id="inscricaoMunicipal" defaultValue={v("inscricaoMunicipal")} erro={e.inscricaoMunicipal} />
                  <Campo rotulo="E-mail principal" id="emailPrincipal" type="email" defaultValue={v("emailPrincipal")} erro={e.emailPrincipal} />
                  <Campo rotulo="Telefone principal" id="telefonePrincipal" defaultValue={v("telefonePrincipal")} erro={e.telefonePrincipal} />
                  <Campo rotulo="Telefone secundário" id="telefoneSecundario" defaultValue={v("telefoneSecundario")} erro={e.telefoneSecundario} />
                  <Campo rotulo="Código de referência" id="codigoReferencia" defaultValue={v("codigoReferencia")} erro={e.codigoReferencia} />
                  <div className="md:col-span-2">
                    <AreaTexto rotulo="Observações internas (só agentes veem)" id="observacoesInternas" defaultValue={v("observacoesInternas")} erro={e.observacoesInternas} />
                  </div>
                </div>
              ),
            },
            {
              id: "endereco",
              rotulo: "Endereço",
              conteudo: (
                <div className={grade}>
                  <Campo rotulo="CEP" id="cep" defaultValue={v("cep")} erro={e.cep} inputMode="numeric" />
                  <Campo rotulo="Logradouro" id="logradouro" defaultValue={v("logradouro")} erro={e.logradouro} />
                  <Campo rotulo="Número" id="numero" defaultValue={v("numero")} erro={e.numero} />
                  <Campo rotulo="Complemento" id="complemento" defaultValue={v("complemento")} erro={e.complemento} />
                  <Campo rotulo="Bairro" id="bairro" defaultValue={v("bairro")} erro={e.bairro} />
                  <Campo rotulo="Cidade" id="cidade" defaultValue={v("cidade")} erro={e.cidade} />
                  <Campo rotulo="UF" id="uf" defaultValue={v("uf")} erro={e.uf} maxLength={2} />
                </div>
              ),
            },
            {
              id: "conciliador",
              rotulo: "Conciliador",
              conteudo: (
                <div className={grade}>
                  <Campo rotulo="Banco de dados" id="bancoDados" defaultValue={v("bancoDados")} erro={e.bancoDados} />
                  <Campo rotulo="Banco de dados 2" id="bancoDados2" defaultValue={v("bancoDados2")} erro={e.bancoDados2} />
                  <Campo rotulo="Layout do sistema contábil" id="layoutSistemaContabil" defaultValue={v("layoutSistemaContabil")} erro={e.layoutSistemaContabil} />
                  <Campo rotulo="CNPJ/CPF da empresa contábil" id="cnpjCpfEmpresaContabil" defaultValue={v("cnpjCpfEmpresaContabil")} erro={e.cnpjCpfEmpresaContabil} />
                  <Selecao
                    rotulo="Extrato automático"
                    id="extratoAutomatico"
                    defaultValue={extrato}
                    vazio="—"
                    opcoes={[
                      { valor: "sim", rotulo: "Sim" },
                      { valor: "nao", rotulo: "Não" },
                    ]}
                  />
                  <Campo rotulo="Pacote de conhecimento" id="pacoteConhecimento" defaultValue={v("pacoteConhecimento")} erro={e.pacoteConhecimento} />
                  <Selecao
                    rotulo="CS responsável"
                    id="csResponsavelId"
                    defaultValue={v("csResponsavelId")}
                    vazio="—"
                    opcoes={agentes.map((a) => ({ valor: a.id, rotulo: a.nome }))}
                    erro={e.csResponsavelId}
                  />
                  <Campo rotulo="Vendedor responsável" id="vendedorResponsavel" defaultValue={v("vendedorResponsavel")} erro={e.vendedorResponsavel} />
                  <Campo rotulo="Código de referência adicional" id="codigoReferenciaAdicional" defaultValue={v("codigoReferenciaAdicional")} erro={e.codigoReferenciaAdicional} />
                </div>
              ),
            },
          ]}
        />
      </fieldset>
      {!somenteLeitura && (
        <BotaoPrimario type="submit" disabled={pendente} className="w-full md:w-auto">
          Salvar
        </BotaoPrimario>
      )}
    </form>
  );
}
