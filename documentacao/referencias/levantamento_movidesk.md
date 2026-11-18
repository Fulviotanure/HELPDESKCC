# Levantamento estrutural do Movidesk

Evidência bruta que embasa a documentação central. Levantado em 11–13/11/2026 por navegação **somente leitura** na
instância de produção `conciliador-contabil2.movidesk.com`. Registra apenas estrutura e configuração — nenhum nome,
e-mail ou documento de cliente. Este é o único registro mantido (os originais foram descartados, D-018).

## Instância

- Título: "Conciliador Contábil – Central de serviços"; idioma pt-BR; entrada em `/Account/Login`.
- Cores observadas: fundo do login `#28DB89`, texto `#2B117C`, botão `#000000` (hover `#444444`), texto do botão `#FFFFFF`.
- Recursos habilitados: Kanban de chamados, upload na listagem e no Kanban, anexos em campos adicionais,
  classificação de tickets, regras dependentes em campos adicionais, relatórios personalizados, duplo fator (MFA),
  URLs pré-assinadas para anexos, base de conhecimento no ticket, gravação de áudio no chamado, tipo de chamado
  obrigatório ao salvar, limite de anexos por resposta.

## Pessoas

Cadastro único (`/Person`) com Tipo (Pessoa, Empresa, Departamento) e Perfil (Agente e/ou Cliente).
Totais: ~8,9 mil clientes, ~2,1 mil empresas, 1 departamento, ~6,8 mil pessoas, 22 agentes ativos.

Colunas da lista: Tipo, Perfil, Nome fantasia, Razão social, Classificação, E-mail, Organizações, Equipe, CPF/CNPJ,
Cidade, Estado, Perfil de acesso, Habilitado.

| Bloco | Campos |
| --- | --- |
| Principal | Tipo, Perfil, Nome (Empresa: Nome fantasia, Razão social, Ramo de atividade), Usuário, Senha, CPF (Empresa: CNPJ), Cód. Ref., Cód. Ref. Adicional, foto, Perfil de acesso, Classificação, Cargo, Superior hierárquico |
| Só agente | Equipes (várias), Perfil de gestão de clientes (Sem permissão / Administrador / Analista / Somente leitura), preferências de notificação |
| Contatos | E-mails tipados (Pessoal / Profissional / Customer Success, um principal), outros contatos com opt-in, endereços |
| Relações | Organizações (empresas ou departamentos; pode ser mais de uma) |
| Outras abas | Configurações regionais, Assinatura, Sinalizadores, Observações, Anexos |
| Campos adicionais | DB, DB_2, Layout sistema Contábil, CNPJ/CPF da empresa contábil, CS responsável, Extrato Automático, Pacote + conhecimento, Vendedor responsável |

Classificação: ATENÇÃO, CONSOLIDADO, INSATISFEITO, MATERNIDADE, PRIME, TESTANDO. Cargo: Supervisor.

## Equipes

Adm/Financeiro, Administradores, CS, Gerência, Suporte – N1, Suporte – N2, Treinadores.

## Perfis de acesso

| Perfil | Para | Padrão |
| --- | --- | --- |
| Administradores | Agente | |
| Suporte – N1 | Agente | sim |
| Suporte – N2 | Agente | |
| CS | Agente | |
| Financeiro/ADM | Agente | |
| Clientes | Cliente | sim |
| Clientes Gestores | Cliente | |

| Permissão | Administradores | CS, Financeiro/ADM, N2 | Suporte – N1 |
| --- | --- | --- | --- |
| Dados, parâmetros e assinatura da conta | sim | não | não |
| Pessoas / Empresas / Departamentos | ver, cadastrar, excluir | ver, cadastrar, excluir | Pessoas e Departamentos: ver e cadastrar; Empresas: só ver; nada de excluir |
| Cadastrar pessoas com perfil | Agente e Cliente | Agente e Cliente | só Cliente |
| Cadastrar equipes | sim | não | não |
| Cadastrar perfis de acesso | sim | sim (**não replicar**) | não |
| Regras de associação | sim | sim | não |
| Serviços, status, urgências, SLA, campos adicionais | sim | não | não |
| Base de conhecimento | sim | sim | não |
| Gatilhos, macros compartilhadas | sim | sim | não |
| Ver e editar tickets | todos | todos | todos |

| Perfil de cliente | Abrir | Ver | Campos visíveis |
| --- | --- | --- | --- |
| Clientes | em seu nome | só os seus | Serviço, Responsável, Status, Justificativa, Assunto, TAGs |
| Clientes Gestores | em seu nome | os da mesma organização | idem |

## Regras de associação

Domínio do e-mail → Perfil de acesso, Classificação, Organização. Nenhuma regra cadastrada no levantamento.
