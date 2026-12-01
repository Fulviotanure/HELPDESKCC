"use client";
import { useActionState, useRef, useState, useTransition } from "react";
import { Abas } from "@/componentes/Abas";
import { AreaTexto, BotaoPrimario, Campo, type EstadoFormulario, MensagemEstado, Selecao } from "@/componentes/formulario";

type Valores = Partial<Record<string, string | boolean | null>>;
type Consulta = (cnpj: string) => Promise<{ dados?: Record<string, string | null>; erro?: string }>;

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
  consultarCnpj,
}: {
  acao: (estado: EstadoFormulario, dados: FormData) => Promise<EstadoFormulario>;
  valores: Valores;
  classificacoes: { id: string; nome: string }[];
  agentes: { id: string; nome: string }[];
  somenteLeitura: boolean;
  /** Consulta na Receita (BrasilAPI) para preencher o formulário (D-042). */
  consultarCnpj?: Consulta;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const formulario = useRef<HTMLFormElement>(null);
  const [consulta, setConsulta] = useState<string | null>(null);
  const [consultando, iniciar] = useTransition();
  const buscarCnpj = () =>
    iniciar(async () => {
      const form = formulario.current;
      const cnpj = (form?.elements.namedItem("cnpjCpf") as HTMLInputElement | null)?.value ?? "";
      if (!form || !consultarCnpj) return;
      const r = await consultarCnpj(cnpj);
      if (!r.dados) return setConsulta(r.erro ?? "Não foi possível consultar.");
      const marcador = form.elements.namedItem("cnpjConsultado");
      if (marcador instanceof HTMLInputElement) marcador.value = "1";
      let preenchidos = 0;
      for (const [campo, valor] of Object.entries(r.dados)) {
        const el = form.elements.namedItem(campo);
        if (valor && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
          el.value = valor;
          preenchidos++;
        }
      }
      setConsulta(`Dados da Receita Federal preenchidos (${preenchidos} campos). Confira e salve.`);
    });
  const e = estado.erros ?? {};
  const v = (campo: string) =>
    estado.valores?.[campo] ?? (typeof valores[campo] === "string" ? (valores[campo] as string) : "");
  const extrato =
    estado.valores?.extratoAutomatico ??
    (valores.extratoAutomatico === true ? "sim" : valores.extratoAutomatico === false ? "nao" : "");

  const grade = "grid gap-4 md:grid-cols-2";
  return (
    <form ref={formulario} action={enviar} className="space-y-6">
      <input type="hidden" name="cnpjConsultado" defaultValue="" />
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
                  <div>
                    <Campo rotulo="CNPJ/CPF" id="cnpjCpf" defaultValue={v("cnpjCpf")} erro={e.cnpjCpf} placeholder="Com ou sem pontuação" />
                    {consultarCnpj && !somenteLeitura && (
                      <button type="button" onClick={buscarCnpj} disabled={consultando} className="mt-1 text-sm font-semibold text-link hover:underline disabled:opacity-60">
                        {consultando ? "Consultando…" : "Buscar dados do CNPJ na Receita"}
                      </button>
                    )}
                    {consulta && <p role="status" className="mt-1 text-xs text-texto-secundario">{consulta}</p>}
                  </div>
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
                  <p className="text-sm font-semibold md:col-span-2">Receita Federal</p>
                  <Campo rotulo="Situação cadastral" id="situacaoCadastral" defaultValue={v("situacaoCadastral")} erro={e.situacaoCadastral} />
                  <Campo rotulo="Data de abertura" id="dataAbertura" type="date" defaultValue={v("dataAbertura")} erro={e.dataAbertura} />
                  <Campo rotulo="Natureza jurídica" id="naturezaJuridica" defaultValue={v("naturezaJuridica")} erro={e.naturezaJuridica} />
                  <Campo rotulo="Porte" id="porte" defaultValue={v("porte")} erro={e.porte} />
                  <div className="md:col-span-2">
                    <Campo rotulo="CNAE principal" id="cnaePrincipal" defaultValue={v("cnaePrincipal")} erro={e.cnaePrincipal} />
                  </div>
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
                  <Campo rotulo="DB: banco de dados do cliente (só o nome, nunca a senha)" id="bancoDados" defaultValue={v("bancoDados")} erro={e.bancoDados} placeholder="cont_alfa" maxLength={200} />
                  <Campo rotulo="DB 2 (opcional)" id="bancoDados2" defaultValue={v("bancoDados2")} erro={e.bancoDados2} maxLength={200} />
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
