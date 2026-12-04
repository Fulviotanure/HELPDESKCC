// Catálogo real de serviços (D-127), passado pelo usuário em 04/12/2026: grupos na raiz e os serviços dentro deles.
// Só o nome, o lugar na árvore e a orientação (o texto "Categoria usada para…"); sem equipe responsável (quem define o
// serviço é o N1 ao pegar o ticket). Usado pela semente (catálogo vazio) e por `banco:recriar-chamados-teste -- --catalogo`.
// `assunto`: exemplo de assunto genérico para os chamados de teste daquele serviço (sem dados de cliente).

import type { banco } from "@/lib/banco";

export type ItemCatalogo = { nome: string; orientacao: string; assunto: string };
export type GrupoCatalogo = { nome: string; filhos: ItemCatalogo[] };

export const CATALOGO_SERVICOS: GrupoCatalogo[] = [
  {
    nome: "Administrativo",
    filhos: [
      { nome: "2ª via de boleto", orientacao: "Categoria usada para solicitar a 2ª via do boleto.", assunto: "Preciso da 2ª via do boleto deste mês" },
      { nome: "Alteração de dados cadastrais", orientacao: "Categoria usada para alterar dados cadastrais do contrato, como CNPJ ou endereço.", assunto: "Alterar o endereço do contrato" },
      { nome: "Cancelamento", orientacao: "Categoria usada para pedir o cancelamento do contrato.", assunto: "Pedido de cancelamento do contrato" },
      { nome: "Financeiro - dúvidas gerais", orientacao: "Categoria usada para dúvidas sobre o financeiro, incluindo a troca do e-mail que recebe o boleto.", assunto: "Trocar o e-mail que recebe o boleto" },
    ],
  },
  {
    nome: "Comercial - novos produtos/módulos",
    filhos: [
      { nome: "Adquirir novos módulos", orientacao: "Categoria usada para contratar novos módulos, como o de extrato automático.", assunto: "Quero contratar o módulo de extrato automático" },
      { nome: "Upgrade de pacote", orientacao: "Categoria usada para mudar o pacote de CNPJs contratado.", assunto: "Aumentar o pacote de CNPJs" },
    ],
  },
  {
    nome: "Layout",
    filhos: [
      { nome: "Alteração de dados do layout", orientacao: "Categoria usada para alterar informações de um layout, como o campo de data.", assunto: "Mudar o campo de data do layout" },
      { nome: "Criação de novo layout - [excel]", orientacao: "Categoria usada para criar um novo layout em formato Excel.", assunto: "Criar layout para planilha Excel do banco" },
      { nome: "Criação de novo layout - [formatos diversos]", orientacao: "Categoria usada para criar um novo layout em formato diferente de Excel.", assunto: "Criar layout para arquivo TXT" },
      { nome: "Dúvidas gerais [sobre o layout]", orientacao: "Categoria usada para dúvidas sobre o arquivo a importar, como qual código de layout usar.", assunto: "Qual código de layout usar na importação" },
      { nome: "Erros / Problemas gerais [layout]", orientacao: "Categoria usada para erros que impedem o uso do layout.", assunto: "Layout dá erro ao importar o arquivo" },
    ],
  },
  {
    nome: "Open Finance",
    filhos: [
      { nome: "Conector indisponível", orientacao: "Categoria usada para sugerir a conexão com um novo conector.", assunto: "Banco não aparece entre os conectores" },
      { nome: "Dúvidas gerais [sobre o open finance]", orientacao: "Categoria usada para dúvidas sobre o módulo, como gerar um link de conexão.", assunto: "Como gerar o link de conexão do Open Finance" },
      { nome: "Erro / Problemas de conexão", orientacao: "Categoria usada para erros ou falhas na conexão com o Open Finance.", assunto: "Conexão do Open Finance caiu" },
      { nome: "Lançamentos faltantes", orientacao: "Categoria usada para avisar que faltam lançamentos importados pelo Open Finance.", assunto: "Faltam lançamentos importados pelo Open Finance" },
    ],
  },
  {
    nome: "Sistema - diversos",
    filhos: [
      { nome: "Dúvidas gerais [sobre o sistema]", orientacao: "Categoria usada para dúvidas sobre o sistema, como o cadastro de empresas.", assunto: "Como cadastrar uma nova empresa" },
      { nome: "Erros / Problemas gerais [sistema]", orientacao: "Categoria usada para erros ou problemas que impedem o uso correto do sistema.", assunto: "Erro ao abrir a conciliação" },
      { nome: "Esqueci minha senha/usuário", orientacao: "Categoria usada para recuperar o usuário ou a senha de acesso.", assunto: "Esqueci a senha de acesso" },
      { nome: "Instalação/liberação do sistema", orientacao: "Categoria usada para instalar ou liberar o sistema na máquina.", assunto: "Liberar o sistema em uma máquina nova" },
      { nome: "Sistema inacessível", orientacao: "Categoria usada quando não é possível acessar o sistema.", assunto: "Sistema não abre" },
    ],
  },
  {
    nome: "Sucesso do cliente",
    filhos: [
      { nome: "CS - Acompanhamento", orientacao: "Categoria usada para acompanhamento pelo time de CS.", assunto: "Acompanhamento mensal do uso" },
      { nome: "Feedback (elogio, crítica etc)", orientacao: "Categoria usada para enviar feedback, seja elogio ou crítica.", assunto: "Elogio ao atendimento" },
      { nome: "Reclamação/Insatisfação", orientacao: "Categoria usada para relatar insatisfação com o produto ou o atendimento.", assunto: "Insatisfação com o tempo de resposta" },
      { nome: "Sugestão de melhorias/novos recursos", orientacao: "Categoria usada para sugerir melhorias ou novos recursos.", assunto: "Sugestão: filtro por período na conciliação" },
      { nome: "Treinamento", orientacao: "Categoria usada para solicitar treinamento no sistema.", assunto: "Treinamento para novo usuário" },
    ],
  },
];

/** Cria o catálogo (grupos e serviços, na ordem da lista). Devolve quantos serviços criou. */
export async function criarCatalogo(db: Pick<typeof banco, "servico">): Promise<number> {
  let criados = 0;
  for (const [i, grupo] of CATALOGO_SERVICOS.entries()) {
    const pai = await db.servico.create({ data: { nome: grupo.nome, ordem: i + 1 } });
    criados++;
    for (const [j, item] of grupo.filhos.entries()) {
      await db.servico.create({ data: { nome: item.nome, orientacao: item.orientacao, paiId: pai.id, ordem: j + 1 } });
      criados++;
    }
  }
  return criados;
}
