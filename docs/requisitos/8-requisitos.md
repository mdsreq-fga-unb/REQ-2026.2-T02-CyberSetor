# 8. Requisitos de Software

## Histórico de Versões

| Data | Versão | Descrição | Autor(es) |
| :---: | :---: | :--- | :--- |
| 19/09/2026 | 1.0 | Primeira versão do catálogo de requisitos | Rodrigo Henrique e Vinicius Vieira |
| 19/09/2026 | 1.1 | Requisitos de CP3 e CP5 e perguntas-chave | Maria Eduarda Marques e Daniel Batista |
| 20/09/2026 | 1.2 | Requisitos de CP2, CP4 e CP7 e registro sem conexão | Caio Flávio e Lucas Leal |
| 20/09/2026 | 1.3 | Requisitos de CP6 e CP8 e regras de prestação de contas | Caio Flávio, Lucas Leal e Vinicius Vieira |
| 20/09/2026 | 1.4 | Refinamento da CP1, notas de domínio e matriz dos gargalos | Rodrigo Henrique e Vinicius Vieira |
| 21/09/2026 | 1.5 | RNFs consolidados sob FURPS+ e Sommerville | Maria Eduarda Marques e Vinicius Vieira |
| 21/09/2026 | 1.6 | Matriz de rastreabilidade bidirecional e auditoria de lacunas | Maria Eduarda Marques e Daniel Batista |
| 21/09/2026 | 2.0 | Catálogo unificado (RF01 a RF37, RNF01 a RNF18), notas de domínio e matriz de rastreabilidade | Equipe CyberSetor |
| 21/09/2026 | 2.1 | Âncoras restauradas; tecnologia retirada dos requisitos; regras de negócio em subseção própria; rastreabilidade sem dados de sprint; valores iniciais marcados com 🔧 | Equipe CyberSetor |
| 27/09/2026 | 2.2 | RF01 e RF04 divididos; numeração contínua RF01 a RF39; redação de CP1, CP6 e CP8; matriz de rastreabilidade e regras de negócio sincronizadas | Daniel Batista e Rodrigo Henrique |
| 28/09/2026 | 2.3 | Redação de CP2, CP4 e CP7; vínculo da atividade às metas (RF09); participante não inscrito na chamada (RF16); preparação da lista para uso sem conexão (RF17); descarte de rascunho (RF33) | Caio Martins e Lucas Leal |
| 29/09/2026 | 2.4 | Aviso de vencimento com 30 dias e por e-mail (RF08, RN-03); modalidades criadas pelo Instituto (RF09, RF10); correção fora do prazo sem aprovação (RF19); trava do relatório com notificação à direção (RF35); encerramento do projeto (RN-11); justificativa para alterar registro concluído (RN-13); CP3, CP5 e RF20 reescritos; ator genérico em CP1, RF29 a RF31 e RF36; RN-07 revista; matriz pelas histórias HU-01 a HU-15; tabela de códigos provisórios retirada | Vinicius Vieira e Maria Eduarda Marques |
| 05/10/2026 | 2.5 | Seções 8.2 e 8.3 em tabelas por característica de produto e por categoria de RNF, com âncoras preservadas e ligação direta às histórias da seção 10 | Rodrigo Henrique |
| 05/10/2026 | 2.6 | Padronização verbal descrita como redução de ambiguidades, sem garantir sua ausência | Maria Eduarda Marques |
| 19/10/2026 | 2.7 | Matriz dos requisitos não funcionais: RF09 ligado a RNF02, RNF04 e RNF15 | Maria Eduarda Marques |
| 20/10/2026 | 2.8 | RF09 com o vínculo da atividade às metas; RF16 com a presença dos inscritos; RF31 e RN-09 com a mudança do período de execução; RF22 por e-mail ou CPF, conforme o formulário; documento formal em PDF ou DOCX (RF02) e planilha em XLSX ou CSV (RF38); administração de contas (RF40), cadastro de modalidades (RF41) e configuração do formulário de inscrição (RF42); matriz dos requisitos funcionais pela história dona e pelos novos critérios; matrizes dos requisitos não funcionais e das regras de negócio completadas; perfil de administração do sistema; dados mínimos da inscrição; métrica da RNF03 com sessão e bloqueio por tentativas; pontos em aberto revistos contra as validações com o Instituto | Equipe CyberSetor |
| 26/10/2026 | 2.9 | Resultado alcançado da meta (RF43, RN-14), com percentual calculado na meta quantitativa e classificação do alcance; parâmetro planejado numérico na meta quantitativa (RF04, RN-02); relatório com o resultado alcançado e aviso à direção ou à coordenação responsável (RF35, RF36); meta de marco e comparativo dos aditivos na seção 8.5.3 alinhados ao RN-14 e ao RF44; dados da atividade (RF09); comparativo das metas repactuadas (RF44) separado do versionamento (RF31); orientação de enquadramento (RF45) separada da restrição de acesso às fotos (RF34); carga horária (RN-15); métricas de cifragem e revogação de sessão com a exceção do formulário público (RNF03), de escopo por perfil (RNF04), de texto livre e anexos (RNF05), de conferência dos números do relatório (RNF08), de ambiente e massa de referência (RNF11, RNF13) e de restauração conjunta de banco e arquivos (RNF18); acessibilidade (RNF15) separada da eficiência da chamada (RNF20) e estendida a todas as telas, com os estados de carregamento, vazio e erro; portabilidade dos dados (RNF19); controle de acesso por perfil para todo o produto; regras de negócio citadas nos dois sentidos e gargalos de inscrição e de direitos do titular na matriz; RN-13 ligada ao RF06; encontros da atividade e formulários de inscrição entre os pontos em aberto; minimização de dados estendida à correção a pedido do titular, às justificativas e ao resultado alcançado (RNF05) | Vinicius Vieira |
| 30/10/2026 | 2.10 | Apresentação da inscrição (RF46), com texto, prazo com hora opcional e WhatsApp do Instituto, a partir do checkpoint com o Instituto em 29/10; RF11 passa a exibir a data, o horário e o local da atividade e a apresentação | Vinicius Vieira |
| 02/11/2026 | 2.11 | Comportamento padrão da apresentação da inscrição (RF46) entre os pontos em aberto, para a validação com o Instituto em 05/11 | Vinicius Vieira |
| 03/11/2026 | 2.12 | Lista de espera do RF15 condicionada à ativação na inscrição, valor inicial para a validação com o Instituto em 05/11 | Vinicius Vieira |
| 07/11/2026 | 2.13 | Decisões da validação com o Instituto em 29/10: cadastro existente sinalizado na lista de inscritos da inscrição pelo formulário público (RF22), acesso administrativo da coordenação de execução e da direção de projetos (seção 8.5.1), pontos em aberto de cadastro repetido e de perfis revistos; pedidos novos de avisos por e-mail e de campos personalizados e condição de rascunho da meta do registro de 08/10 entre os pontos em aberto | Rodrigo Henrique |
| 10/11/2026 | 2.14 | Pontos em aberto da primeira versão: visão do Núcleo Pedagógico, anexo do documento formal, encerramento do projeto, justificativa do aditivo e da apostila, guarda decenal e geração do relatório; validação de 05/11 adiada para a reunião da Sprint 5 | Vinicius Vieira |
| 10/11/2026 | 2.15 | RF07 ligado só ao gargalo G02 na matriz 8.4.1, como nas sínteses das seções 8.4.3 e 10.2.6; RF11 com a história dona na lista, e a HU-07d, que também o verifica, na matriz 8.4.1 | Vinicius Vieira |
| 10/11/2026 | 2.16 | RF22 com a história dona (HU-08) na lista 8.2; a HU-07a fica como verificação na matriz 8.4.1 (CA-07a.8) | Vinicius Vieira |
| 11/11/2026 | 2.17 | Requisitos das seções 8.2 e 8.3 apresentados em cartões, com história, critérios de aceitação, origem, RNF, gargalo e destino no MVP ou fora dele, compostos a cada build a partir das tabelas desta seção e da seção 10; filtro por destino e busca; matriz 8.4 em trilhas (gargalo, requisito, história e critérios), com cada código (HU, CA, RF, RNF, RN, OE, CP, gargalo e seção) levando ao ponto da documentação que o define | Maria Eduarda Marques |
| 13/11/2026 | 2.18 | Resumos no início da 8.4 e da 8.6; requisitos funcionais do RNF08 em intervalo na matriz 8.4.2 | Maria Eduarda Marques |
| 16/11/2026 | 2.19 | Remoção dos vínculos de histórias (`HU-XX`) da coluna Rastreabilidade da seção 8.2: a história dona de cada RF fica na ficha e na tabela 10.2.4, e as demais histórias da matriz 8.4.1 aparecem no cartão como "Também verificado em", sem mudar o selo (ata de 12/11, D3/A4; #187, #188) | Daniel Batista |
| 16/11/2026 | 2.20 | Citações da introdução no sistema numérico da página de Referências: diretrizes da disciplina (1), FURPS+ (13) e Sommerville (14) (ata de 12/11, D7/A10) | Maria Eduarda Marques |
| 16/11/2026 | 2.21 | Nome dos requisitos só na 8.2 e na 8.3: matrizes 8.4.1 e 8.4.2 com os códigos, sem as colunas Nome e Propriedade de Qualidade; história dona de cada RF só na ficha da história (10.1) | Vinicius Vieira |
| 16/11/2026 | 2.22 | Árvore de rastreabilidade do problema às histórias e aos requisitos não funcionais, no início da 8.4 | Vinicius Vieira |
| 16/11/2026 | 2.23 | RNF12 com as condições da medição; RNF13 coerente com a geração do PDF na primeira versão e com as miniaturas do incremento 2; massa de referência definida na 8.5.3; item 21 da 8.6 alinhado; RF09 com o horário da atividade; item 14 da 8.6 com a reunião de 12/11 realizada e os retornos em análise | Vinicius Vieira |
| 16/11/2026 | 2.24 | Cartões sem gargalo nem link de matriz; matrizes 8.4.1 a 8.4.3 e notas da 8.5 recolhidas; pontos em aberto da 8.6 agrupados por tema, com o número de cada item | Vinicius Vieira |
| 16/11/2026 | 2.25 | Notas da 8.5 em linguagem direta e títulos sem os códigos das características, com os endereços antigos mantidos; abertura da 8.4 sem repetir a definição de rastreabilidade; marcador de valor provisório nomeado como selo | Vinicius Vieira |
| 25/11/2026 | 2.26 | Relação entre requisitos e histórias na 8.1; distinção entre cobertura especificada e atendimento por recorte na 8.4.3; governança de itens provisórios e consolidação das solicitações de 12/11/2026 na 8.6 | Rodrigo Henrique |
| 26/11/2026 | 2.27 | Remoção de repetição na 8.4.3 e de termos tecnológicos na 8.6; alinhamento do item 22 à publicação da ata de 22/11/2026 | Rodrigo Henrique |
| 26/11/2026 | 2.28 | Registro do percurso contínuo de decisões de Engenharia de Requisitos (08/09 a 12/11/2026) na 8.6 | Rodrigo Henrique |
| 30/11/2026 | 2.29 | Situação da verificação de cada RNF (8.3.1): critério, condições, resultado, versão e ambiente e tratamento, com a situação também no cartão do requisito | Daniel Batista |
| 30/11/2026 | 2.30 | Ajustes da validação com o Instituto em 12/11/2026 e da proposta apresentada a ele em 30/11/2026: vocabulário da especificação e da interface (8.1); instrumento com nome, código do Instituto, número do instrumento e os tipos termo de fomento, termo de colaboração e convênio (RF01); meta sem requisito obrigatório e meios de aferição (RF04, RN-02); situação do projeto (RF47); inscrição pública que só confirma o recebimento (RF11); WhatsApp na lista de inscritos (8.5.4); ajuda na aba de relatórios (8.5.3); vaga confirmada pela equipe, com a data do contato registrada, e folha de presença (RF14, 8.5.4); comprovação na meta com vínculo à atividade opcional (RF33, RN-10); arquivos do projeto em pastas (RF48, 8.5.1); lista de metas por equipe (8.5.1); documentos fiscais como arquivo na pasta restrita (8.6, item 2); selo 🔧 retirado dos pontos fechados por fato, documento, norma ou decisão da equipe (RF22, RF42, RF46 e seção 8.6); pontos fechados e itens que continuam fora desta versão na 8.6 | Vinicius Vieira |

---

## 8.1 Introdução Metodológica

A especificação de requisitos do sistema CyberSetor orienta-se pela abordagem ágil ScrumXP combinada aos preceitos da Engenharia de Requisitos contemporânea. A declaração e a taxonomia seguem as diretrizes metodológicas da disciplina ([1](../referencias.md#ref-1)), com requisitos funcionais orientados à ação e requisitos não funcionais fundamentados no modelo **FURPS+** ([13](../referencias.md#ref-13)) e na taxonomia de **Ian Sommerville** ([14](../referencias.md#ref-14)).

A governança do catálogo adota:
- **Identificadores unívocos:** Códigos prefixados (`RFxx` e `RNFxx`; `RN-xx` para regras de negócio) em sequência única e contínua, acompanhados de âncoras explícitas para permitir rastreamento direto a partir de issues, histórias de usuário e matrizes. Os RFs estão agrupados por característica de produto; a numeração é contínua e não indica a característica.
- **Padronização verbal:** Todo requisito funcional é expresso no formato **Verbo no Infinitivo + Objeto Direto**, definindo uma única ação verificável, o que reduz ambiguidades de escopo; as que restarem são tratadas na revisão.
- **Critérios verificáveis:** Todo requisito não funcional estabelece uma métrica quantitativa numérica, passível de verificação objetiva por testes automatizados, auditoria de código ou inspeção determinística.
- **Valores iniciais:** o selo 🔧 marca o parâmetro adotado como valor inicial, sem norma ou medição que o fixe; esse valor vale para a verificação até ser confirmado com o Instituto ou recalibrado no piloto.
- **Relação entre RFs e histórias de usuário:** na seção 8, cada requisito funcional declara uma capacidade atômica verificável agrupada por característica de produto (CP1 a CP8); na [seção 10.1](10-backlog.md#101-backlog-geral), requisitos que compõem uma mesma entrega observável para um mesmo ator na mesma sprint são reunidos em uma história de usuário, preservando propriedade unívoca (cada RF pertence a uma única história dona, conferida a cada compilação do site).
- **Leitura da situação de implementação:** quando uma história reúne mais de um RF e encontra-se em andamento, o selo exibido na seção 8.2 reflete o estado agregado da história dona no quadro do projeto; um RF individual só é considerado atendido após o cumprimento integral dos critérios de aceitação que o verificam na matriz 8.4.1 e dos requisitos não funcionais aplicáveis em homologação, e não apenas pelo início da história ou pela existência de uma tela.

### Vocabulário da especificação e da interface

A especificação mantém os termos da Lei 13.019/2014; a interface usa as palavras do Instituto (RNF15). A tabela diz como cada termo aparece na tela. O selo 🔧 marca nome proposto pela equipe, a confirmar com o Instituto.

| Na especificação | Na interface | Origem |
| :--- | :--- | :--- |
| Instrumento ([RF01](#rf01)) | Projeto | Validação com o Instituto em 12/11/2026; proposta apresentada ao Instituto em 30/11/2026 |
| Projeto operacional ([RF03](#rf03)) | Parte do projeto 🔧 | Proposta apresentada ao Instituto em 30/11/2026 |
| Número do processo | Processo SEI | Validação com o Instituto em 12/11/2026 |
| Número do instrumento (campo novo) | Número do instrumento | Validação com o Instituto em 12/11/2026 |
| Requisito do instrumento ([RN-01](#rn-01)) | Exigência do instrumento 🔧 | Proposta apresentada ao Instituto em 30/11/2026 |
| Meios de aferição (antes, forma de comprovação) | Meios de aferição | Validação com o Instituto em 12/11/2026; Lei 13.019/2014, art. 22, IV |
| Tipo de aferição (antes, modalidade de aferição) | Tipo de aferição | Proposta da equipe, para não confundir com a modalidade de objeto ([RF41](#rf41)) |
| Setor executor | Equipe | Validação com o Instituto em 12/11/2026; proposta apresentada ao Instituto em 30/11/2026 |

---

## 8.2 Lista de Requisitos Funcionais (RFs)

### CP1 — Gestão de Projetos e Metas
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf01"></a>**RF01** | Cadastrar instrumento convocatório e parceria | Permitir ao usuário autorizado cadastrar os instrumentos de parceria com o poder público, com o nome e o código que o Instituto dá ao projeto, tipo, órgão concedente, número do instrumento, número do processo, valor global e vigência. | MROSC art. 16 e 42; validação com o Instituto em 12/11/2026; proposta apresentada ao Instituto em 30/11/2026 |
| <a id="rf02"></a>**RF02** | Anexar documento formal homologado de parceria | Permitir ao usuário autorizado anexar ao instrumento, em PDF ou DOCX, o documento formal que o celebra. | MROSC art. 16 e 42 |
| <a id="rf03"></a>**RF03** | Cadastrar projeto operacional | Permitir ao usuário autorizado cadastrar os projetos de um instrumento ativo, com código, título, coordenador e cronograma. | OE01 |
| <a id="rf04"></a>**RF04** | Desdobrar requisitos contratuais e metas | Permitir ao usuário autorizado desdobrar o plano de trabalho em metas, vinculadas aos requisitos do instrumento quando houver, registrando origem, indicador, parâmetro planejado (número com unidade, na meta quantitativa), periodicidade e meios de aferição. | MROSC art. 22 e 42; [RN-01](#rn-01), [RN-02](#rn-02); validação com o Instituto em 12/11/2026 |
| <a id="rf05"></a>**RF05** | Atribuir responsável e setor executor a meta | Permitir ao usuário autorizado atribuir a cada meta um responsável e o setor executor. | Decisão 3 da ata de 08/09 |
| <a id="rf06"></a>**RF06** | Fixar prazo fatal e status de meta | Permitir ao usuário autorizado definir o prazo da meta e registrar sua situação: pendente, em andamento ou concluída. | OE04; [RN-13](#rn-13) |
| <a id="rf07"></a>**RF07** | Exibir linha do tempo e painel de prazos de metas | Permitir ao usuário autorizado consultar a linha do tempo do projeto, com a vigência do instrumento, os prazos das metas e os requisitos atendidos. | OE01, OE04; [RN-01](#rn-01) |
| <a id="rf08"></a>**RF08** | Emitir alertas de proximidade e pendências de metas | Alertar os usuários autorizados, no painel do projeto e por e-mail, sobre metas com prazo próximo, vencidas sem comprovação ou sem responsável. | [RN-03](#rn-03) |
| <a id="rf47"></a>**RF47** 🔧 | Registrar a situação do instrumento | Permitir ao usuário autorizado indicar se o instrumento (na tela, o projeto) aguarda recurso, está em execução ou está travado à espera do financiador, com observação e previsão opcionais, visível a todos os perfis com acesso ao instrumento e sem bloquear registros. | OE04; validação com o Instituto em 12/11/2026 |
| <a id="rf40"></a>**RF40** | Administrar contas e perfis de acesso | Permitir à administração do sistema criar contas da equipe com um perfil de acesso, mudar o perfil, desativar a conta e redefinir a senha, sem deixar o sistema sem administrador. | Seção 8.5.1; [RNF04](#rnf04) |

### CP2 — Gestão de Atividades
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf09"></a>**RF09** | Cadastrar atividade por modalidade de objeto | Permitir ao usuário autorizado cadastrar atividade de um projeto, com título, local, data de realização, horário de início e de fim e responsável, vinculada a uma das modalidades cadastradas pelo Instituto e às metas a que contribui. | Seção 3.3.6; [RN-04](#rn-04) |
| <a id="rf10"></a>**RF10** | Parametrizar exigência de comprovação de presença | Permitir ao usuário autorizado configurar, por instrumento e modalidade, quais comprovações são obrigatórias, opcionais ou condicionais. | Seção 3.3.6; [RN-04](#rn-04) |
| <a id="rf41"></a>**RF41** | Cadastrar modalidades de objeto | Permitir ao usuário autorizado cadastrar as modalidades de objeto usadas pelo Instituto. | Seção 3.3.6; validação com o Instituto em 28/09/2026 |

### CP3 — Inscrição de Participantes
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf11"></a>**RF11** | Disponibilizar formulário público de inscrição | Permitir ao interessado se inscrever em uma atividade por formulário público no celular, sem criar conta nem senha. O formulário exibe a data, o horário e o local da atividade e, quando houver, a apresentação, o prazo e o contato do Instituto ([RF46](#rf46)). Ao enviar, a pessoa vê que a inscrição foi recebida e que o Instituto entra em contato para confirmar a vaga. | [RN-05](#rn-05), [RN-06](#rn-06); validação com o Instituto em 12/11/2026 |
| <a id="rf12"></a>**RF12** | Gerar link e QR Code de inscrição | Permitir ao usuário autorizado gerar, para cada atividade, o link e o QR Code do formulário público de inscrição. | OE02 |
| <a id="rf13"></a>**RF13** | Registrar inscrição presencial assistida | Permitir ao usuário autorizado inscrever presencialmente quem não dispõe de celular ou conectividade. | Seção 3.3.10; [RN-05](#rn-05), [RN-06](#rn-06) |
| <a id="rf14"></a>**RF14** | Limitar vagas da atividade | Limitar as inscrições confirmadas de uma atividade ao número de vagas estipulado; quando a vaga depende de confirmação da equipe, a inscrição enviada aguarda essa confirmação. | OE01, OE02; validação com o Instituto em 12/11/2026 |
| <a id="rf15"></a>**RF15** | Registrar lista de espera | Registrar as inscrições excedentes em lista de espera ordenada por ordem cronológica de chegada, quando a lista de espera estiver ativada na inscrição 🔧. | OE01, OE02 |
| <a id="rf42"></a>**RF42** | Configurar o formulário de inscrição | Permitir ao usuário autorizado definir, ao abrir a inscrição de uma atividade, os campos do formulário além dos mínimos e o campo que identifica cadastro repetido. | OE02; validação com o Instituto em 08/10/2026 |
| <a id="rf46"></a>**RF46** | Apresentar a inscrição | Permitir ao usuário autorizado informar, na inscrição de uma atividade, o texto de apresentação, o prazo de inscrição e o contato do Instituto para dúvidas, exibidos no formulário público, e encerrar as inscrições ao fim do prazo. | OE02; checkpoint com o Instituto em 29/10/2026; validação com o Instituto em 12/11/2026 |

### CP4 — Registro de Participação em Campo
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf16"></a>**RF16** | Registrar frequência em dispositivo móvel | Permitir ao usuário autorizado registrar a presença dos inscritos de uma atividade e incluir participante não inscrito, com dados mínimos de identificação para posterior regularização cadastral. | OE03, OE04 |
| <a id="rf17"></a>**RF17** | Operar registro de presença em modo offline | Permitir o registro de presenças em modo offline, armazenando os dados localmente e indicando na tela a confirmação de salvamento local até a sincronização. | Seção 3.3.3 |
| <a id="rf18"></a>**RF18** | Sincronizar presenças com reconciliação idempotente | Enviar automaticamente os registros de presença salvos localmente assim que a conexão retornar, reconciliando dados sem duplicações. | Seção 3.3.3 |
| <a id="rf19"></a>**RF19** | Registrar lançamento extemporâneo com justificativa | Permitir ao usuário autorizado lançar ou retificar frequência após a data de realização, com justificativa obrigatória e sem depender de aprovação prévia. | Seção 3.3.8; [RN-13](#rn-13) |
| <a id="rf20"></a>**RF20** | Apurar carga horária de participantes e facilitadores | Calcular a carga horária acumulada de cada participante e facilitador a partir das presenças confirmadas. | OE03, OE04; [RN-15](#rn-15) |

### CP5 — Cadastro e Histórico de Pessoas
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf21"></a>**RF21** | Consultar histórico de participação | Permitir ao usuário autorizado consultar a ficha consolidada de uma pessoa, contendo atividades e projetos dos quais participou. | OE01 |
| <a id="rf22"></a>**RF22** | Avisar cadastro repetido | Avisar o usuário autorizado quando o e-mail ou o CPF informado, conforme o campo escolhido no formulário de inscrição, coincidir com cadastro prévio, na inscrição presencial e, pela lista de inscritos, na inscrição pelo formulário público, facultando o reaproveitamento do registro existente. | OE01; validações com o Instituto em 08/10/2026 e 29/10/2026 |
| <a id="rf23"></a>**RF23** | Registrar aviso de tratamento de dados na inscrição | Registrar em cada inscrição a versão do aviso de tratamento de dados exibida ao titular, com carimbo de data e hora. | LGPD art. 7º, 8º, 9º e 14; [RN-05](#rn-05), [RN-06](#rn-06) |
| <a id="rf24"></a>**RF24** | Registrar autorização de contato | Registrar autorização opcional para recebimento de informativos e permitir sua revogação com data e canal. | Seção 3.3.5; LGPD art. 8º, §5º; [RN-05](#rn-05) |
| <a id="rf25"></a>**RF25** | Registrar autorização de uso de imagem | Registrar separadamente a anuência ou recusa ao uso institucional de imagem e sua eventual revogação, sem condicionar a participação. | Seção 3.3.4; LGPD art. 7º e 8º; [RN-05](#rn-05), [RN-12](#rn-12) |
| <a id="rf26"></a>**RF26** | Corrigir dados a pedido do titular | Permitir ao usuário autorizado retificar os dados cadastrais mediante solicitação do titular, com justificativa registrada. | Seção 3.3.9; LGPD art. 18, III |
| <a id="rf27"></a>**RF27** | Excluir ou anonimizar dados de pessoa | Permitir ao usuário autorizado excluir ou anonimizar os dados a pedido do titular ou ao término da finalidade, observando os prazos legais de guarda. | LGPD art. 16 e 18; [RN-07](#rn-07) |

### CP6 — Acompanhamento Automático de Metas
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf28"></a>**RF28** | Calcular progresso físico de metas automaticamente | Calcular o progresso e percentual atingido de cada meta contratual imediatamente após o registro de presenças confirmadas ou comprovações. | [RN-02](#rn-02), [RN-08](#rn-08), [RN-14](#rn-14) |
| <a id="rf29"></a>**RF29** | Parametrizar apuração de metas por acúmulo contínuo ou marco de entrega | Permitir ao usuário autorizado parametrizar o modelo de apuração da meta: progressão contínua cumulativa ou por entrega de marco. | Seção 2.3; [RN-08](#rn-08) |
| <a id="rf30"></a>**RF30** | Emitir alertas de risco de inexecução | Alertar no painel quando a execução de uma meta estiver 20 pontos percentuais ou mais abaixo do tempo transcorrido do período 🔧. | OE04 |
| <a id="rf31"></a>**RF31** | Versionar o plano de trabalho | Permitir ao usuário autorizado registrar termo aditivo, apostila ou mudança do período de execução como nova versão do plano de trabalho, preservando a versão anterior e os resultados já apurados. | MROSC art. 55 e 57; [RN-09](#rn-09), [RN-13](#rn-13) |
| <a id="rf43"></a>**RF43** | Registrar o resultado alcançado da meta | Permitir ao usuário autorizado registrar, para cada meta e data de referência, a descrição do resultado alcançado, a classificação do alcance (cumprida, parcialmente cumprida ou não cumprida) e, na meta quantitativa, o valor alcançado, com o percentual de cumprimento e a classificação calculados sobre o parâmetro planejado. | MROSC art. 66; [RN-14](#rn-14) |
| <a id="rf44"></a>**RF44** | Comparar metas repactuadas | Permitir ao usuário autorizado consultar, para cada meta repactuada, o previsto original, o reprogramado e o realizado. | MROSC art. 57; [RN-09](#rn-09) |

### CP7 — Repositório de Evidências e Documentação
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf32"></a>**RF32** | Anexar evidências documentais e fotográficas | Permitir ao usuário autorizado registrar arquivos comprobatórios registrando data, hora, autor e, quando autorizado pelo aparelho, coordenadas geográficas. | [RN-10](#rn-10) |
| <a id="rf33"></a>**RF33** | Vincular evidência a meta contratual | Permitir ao usuário autorizado vincular a comprovação a uma ou mais metas e, quando houver, à atividade, possibilitando descartar rascunhos para concluir a atividade. | [RN-04](#rn-04), [RN-10](#rn-10), [RN-11](#rn-11), [RN-13](#rn-13); validação com o Instituto em 12/11/2026 |
| <a id="rf34"></a>**RF34** | Restringir o acesso a fotos de prova de execução | Restringir a visualização das imagens registradas como prova de execução aos perfis de coordenação e prestação de contas. | Seção 3.3.4; LGPD art. 7º, I, e 14; [RN-12](#rn-12) |
| <a id="rf45"></a>**RF45** | Orientar o enquadramento de fotos | Exibir ao usuário autorizado, ao registrar foto comprobatória, a orientação de enquadramento que evita identificar participantes. | Seção 3.3.4; LGPD art. 14 |
| <a id="rf48"></a>**RF48** 🔧 | Guardar os arquivos do projeto em pastas | Permitir ao usuário autorizado reunir no projeto os arquivos de trabalho, organizados nas pastas que o Instituto usa. | OE05; [RN-10](#rn-10), [RN-13](#rn-13); validação com o Instituto em 12/11/2026 |

### CP8 — Relatórios e Exportação de Dados
| Identificador | Requisito | Descrição | Rastreabilidade |
| :---: | :--- | :--- | :--- |
| <a id="rf35"></a>**RF35** | Exigir justificativa prévia para metas não atingidas | Impedir a finalização do relatório enquanto houver meta parcialmente cumprida ou não cumprida sem justificativa, notificando a direção ou a coordenação responsável sem travar os registros. | MROSC art. 64; [RN-11](#rn-11) |
| <a id="rf36"></a>**RF36** | Emitir Relatório de Execução do Objeto | Permitir ao usuário autorizado gerar o relatório periódico de execução com as metas pactuadas, o resultado alcançado de cada uma (RF43), as justificativas e o índice cronológico de evidências. | MROSC art. 63 a 66; [RN-11](#rn-11), [RN-14](#rn-14) |
| <a id="rf37"></a>**RF37** | Gerar relatório diagramado em PDF | Compilar e baixar o Relatório de Execução do Objeto em PDF padronizado com cabeçalho institucional, sumário, tabelas e evidências. | Seção 2.4 |
| <a id="rf38"></a>**RF38** | Exportar dados analíticos e consolidados em planilha aberta | Permitir ao usuário autorizado exportar os dados do projeto em formato tabular aberto (XLSX e CSV), selecionando entre visão analítica ou consolidada de metas. | MROSC art. 64 |
| <a id="rf39"></a>**RF39** | Registrar trilha de auditoria das operações de prestação de contas | Gravar em trilha imutável retificações, justificativas ou emissões de relatórios oficiais com data/hora e autor. | OE04; [RN-13](#rn-13) |

---

## 8.3 Lista de Requisitos Não Funcionais (RNFs)

### Confiabilidade e Integridade
| Identificador | Requisito | Classificação (FURPS+ / Sommerville) | Descrição | Métrica Verificável |
| :---: | :--- | :--- | :--- | :--- |
| <a id="rnf01"></a>**RNF01** | Integridade transacional dos dados | Confiabilidade / Requisito de Produto | Garantir conclusão ou reversão integral de operações compostas, sem persistir estados intermediários órfãos. | 100% de reversão automática em falhas; 0 registros órfãos ou inconsistentes em testes de integração. |
| <a id="rnf02"></a>**RNF02** | Auditabilidade das alterações | Confiabilidade e Segurança / Requisito de Produto | Registrar em trilha imutável criações, alterações e exclusões lógicas com autor, data/hora e valores anteriores/posteriores. | 100% das operações de criação, alteração e exclusão lógica registradas em trilha imutável com autor, data/hora e valores anteriores/posteriores, mesmo para o perfil administrador. |
| <a id="rnf08"></a>**RNF08** | Integridade de relatórios fechados | Confiabilidade e Segurança / Requisito de Produto | Assegurar que relatórios homologados congelem os dados do ciclo, impedindo alterações retroativas sem rastro, e que os números do relatório correspondam aos registros. | 100% de correspondência entre verificação de integridade do arquivo gerado e registro na base; 0 alterações diretas no ciclo fechado; 100% de igualdade entre o relatório gerado e uma massa com resultados conhecidos (por meta: pactuado, alcançado, percentual e justificativa); relatório de versão fechada reemitido idêntico depois de novos registros no período. |
| <a id="rnf09"></a>**RNF09** | Resiliência offline e sincronização sem duplicidade | Confiabilidade e Usabilidade / Requisito de Produto | Manter funcionamento de chamadas e evidências sem rede móvel, persistindo dados locais e sincronizando sem duplicidades. | 0% de perda após corte de sinal e recarga; 0 duplicidades após 5 retransmissões do mesmo lote em testes ponta a ponta. |
| <a id="rnf18"></a>**RNF18** | Cópia de segurança e recuperação de dados | Confiabilidade / Requisito Organizacional | Manter rotinas automáticas de backup externo e fluxo testado de restauração operacional do banco e dos arquivos. | RPO máximo de 6 h e RTO de até 8 h 🔧; ensaio de restauração a cada 3 meses 🔧 e antes de cada implantação em produção, em ambiente isolado, restaurando juntos banco e arquivos (documentos formais, evidências e relatórios emitidos), com registro de data, ponto restaurado, duração, contagem de registros e abertura de uma amostra dos arquivos. |

### Segurança e Privacidade
| Identificador | Requisito | Classificação (FURPS+ / Sommerville) | Descrição | Métrica Verificável |
| :---: | :--- | :--- | :--- | :--- |
| <a id="rnf03"></a>**RNF03** | Segurança das comunicações e das sessões | Segurança / Requisito de Produto | Proteger conexões em trânsito com cifragem, rejeitar requisições sem autenticação, exceto as operações públicas do formulário de inscrição (RF11), encerrar sessões por inatividade, por duração máxima e por revogação, e bloquear tentativas repetidas de senha. | 100% das requisições servidas só por conexão cifrada, sem aceitar TLS anterior à versão 1.2; 100% de rejeição de requisições sem credencial válida fora das operações públicas do RF11; sessão encerrada após 30 min de inatividade e 8 h de duração 🔧 e invalidada no servidor ao sair, ao redefinir a senha ou ao desativar a conta, com recusa da requisição seguinte 🔧; acesso bloqueado por 15 min após 10 senhas erradas seguidas 🔧. |
| <a id="rnf04"></a>**RNF04** | Controle de acesso por perfil | Segurança / Requisito de Produto | Restringir operações e o escopo dos dados conforme as permissões da matriz de perfis da seção 8.5.1. | 100% de bloqueio, em testes de API por perfil, das operações não permitidas na matriz da seção 8.5.1 e dos registros fora do escopo do perfil; 0 consultas a nomes pelo perfil financeiro. |
| <a id="rnf05"></a>**RNF05** | Minimização de dados pessoais | Restrição de Design (+) / Requisito Externo | Limitar cadastro a dados necessários (contato e consentimentos), sem campos de dados pessoais sensíveis (LGPD art. 5º, II), e restringir texto livre e anexos que possam revelá-los à finalidade para a qual foram registrados. | 0 campos estruturados de dados sensíveis no esquema do banco e nos formulários configuráveis (CA-07b.2); 100% dos campos de texto livre e dos anexos com finalidade declarada e acesso restrito aos perfis dessa finalidade (seção 8.5.1, RN-12), conferidos em revisão de esquema e de permissões. |
| <a id="rnf06"></a>**RNF06** | Prazo de atendimento à exclusão de dados | Requisito Legal (+) / Requisito Externo | Processar pedidos de exclusão ou anonimização de dados pessoais dentro do prazo regulamentar com registro em trilha (a LGPD não fixa prazo no art. 19; o valor de 72 h é parâmetro inicial pactuado com a monitoria). | 100% dos pedidos atendidos em até 72 horas 🔧, comprovado por carimbos de data/hora na trilha de auditoria. |
| <a id="rnf10"></a>**RNF10** | Descarte de dados pessoais no aparelho | Segurança / Requisito de Produto | Limpar dados nominais do armazenamento local de aparelhos móveis imediatamente após a sincronização com o servidor. | 0 registros locais remanescentes no navegador do dispositivo após confirmação de entrega bem-sucedida. |

### Conformidade Legal (MROSC)
| Identificador | Requisito | Classificação (FURPS+ / Sommerville) | Descrição | Métrica Verificável |
| :---: | :--- | :--- | :--- | :--- |
| <a id="rnf07"></a>**RNF07** | Retenção documental decenal | Suportabilidade / Requisito Externo | Garantir guarda segura de relatórios, listas de chamada e evidências pelo prazo legal de prestação de contas (Lei 13.019/2014 art. 68). | Retenção programada para no mínimo 10 anos pós-prestação de contas, com redundância de armazenamento ativo. |

### Desempenho e Eficiência
| Identificador | Requisito | Classificação (FURPS+ / Sommerville) | Descrição | Métrica Verificável |
| :---: | :--- | :--- | :--- | :--- |
| <a id="rnf11"></a>**RNF11** | Desempenho das consultas agregadas | Desempenho / Requisito de Produto | Manter tempos de resposta ágeis nos painéis e listagens sob concorrência de acessos simultâneos. | Tempo de resposta inferior a 800 ms no percentil 95 (p95) sob carga de 50 requisições/s e CPU abaixo de 75% 🔧, medido no ambiente de homologação com a massa de referência da seção 8.5.3. |
| <a id="rnf12"></a>**RNF12** | Desempenho da inscrição pública | Desempenho / Requisito de Produto | Carregar rapidamente as páginas de inscrição do público em condições de conectividade móvel limitada. | First Contentful Paint (FCP) inferior a 2,5 s no percentil 95, sem cache, em celular com tela de 360 px e rede 4G simulada (latência de 150 ms, 1,6 Mbps de download e 750 kbps de upload). |
| <a id="rnf13"></a>**RNF13** | Desempenho da geração de relatórios | Desempenho / Requisito de Produto | Entregar o PDF oficial do relatório pronto para download sem degradar sob gerações simultâneas e alto volume de anexos. | Relatório pronto para download em menos de 5 s no percentil 95 (p95), com até 2 gerações simultâneas 🔧, medido no ambiente de homologação: na primeira versão, com o relatório sem miniaturas; com as comprovações do incremento 2, com o relatório de até 50 páginas e 100 miniaturas da massa de referência da seção 8.5.3. |
| <a id="rnf14"></a>**RNF14** | Eficiência no envio de evidências | Desempenho / Requisito de Produto | Comprimir fotos localmente no cliente antes da transmissão para preservar o plano de dados móveis do educador. | Redução média mínima de 60% no peso de fotos e tempo de upload inferior a 4 s por imagem em 4G 🔧. |

### Usabilidade, Portabilidade e Restrições
| Identificador | Requisito | Classificação (FURPS+ / Sommerville) | Descrição | Métrica Verificável |
| :---: | :--- | :--- | :--- | :--- |
| <a id="rnf15"></a>**RNF15** | Usabilidade móvel e acessibilidade | Usabilidade / Requisito de Produto | Disponibilizar interface ergonômica ao toque, legível em uso externo, acessível a usuários com menor letramento digital e que informe a situação de cada tela. | Alvos de toque de no mínimo 48x48 px; sem rolagem horizontal a partir de 360 px; 100% dos critérios aplicáveis da WCAG 2.1 nível AA; contraste mínimo de 7:1 nas telas de uso em campo (WCAG 2.1, critério 1.4.6) 🔧; em toda tela, carregamento indicado, lista vazia com o que fazer em seguida, falha de carregamento com mensagem que diz o que fazer, recusa ou falha de envio apontando o campo ou o motivo sem perder o que foi digitado e alteração simultânea por outra pessoa avisada, com a versão atual no formulário. |
| <a id="rnf16"></a>**RNF16** | Compatibilidade entre navegadores e dispositivos | Suportabilidade / Requisito de Produto | Garantir equivalência operacional e visual em desktops e dispositivos móveis nos principais navegadores web. | 0 quebras de layout ou erros de script entre 360 px e 1920 px nas duas versões estáveis mais recentes de Chromium, Firefox e WebKit 🔧, em testes de regressão visual. |
| <a id="rnf17"></a>**RNF17** | Restrição tecnológica e qualidade de código | Restrição de Implementação / Requisito Organizacional | Seguir as diretrizes da arquitetura homologada com tipagem estrita e validação estática no pipeline de CI. | 0 erros de tipagem no TypeScript estrito (`strict: true`), 0 avisos no linter e 100% de sucesso no build de produção. |
| <a id="rnf19"></a>**RNF19** | Portabilidade dos dados | Suportabilidade / Requisito Organizacional | Entregar ao Instituto, sob pedido e na transferência do sistema, cópia integral dos dados e dos arquivos em formatos abertos, sem depender da equipe de desenvolvimento nem de lançamento manual. | Cópia integral entregue em até 2 dias úteis 🔧 depois do pedido, com 100% das tabelas em CSV acompanhadas da descrição dos campos e 100% dos arquivos (documentos formais, evidências e relatórios emitidos) com o identificador do registro a que pertencem; conferida por contagem de registros contra o banco e abertura de uma amostra dos arquivos. |
| <a id="rnf20"></a>**RNF20** | Eficiência do registro de presença | Usabilidade / Requisito de Produto | Permitir ao educador concluir a chamada de uma turma sem atrasar o início da atividade. | Chamada de turma de 30 inscritos 🔧, com a inclusão de um não inscrito, concluída em até 3 min 🔧 por 4 de 5 educadores 🔧, em teste com passos definidos: abrir a atividade, marcar os presentes, incluir o não inscrito e salvar. |

### 8.3.1 Situação da verificação dos RNFs

Situação de cada requisito não funcional no incremento entregue, com o critério da métrica acima, as condições em que foi verificado, o resultado e a versão observada. As situações são quatro: **atendido**, quando o resultado cumpre toda a métrica nas condições previstas; **parcialmente atendido**, quando uma parte da métrica foi demonstrada e outra não; **ainda não avaliado**, quando a verificação ainda não foi feita, o que não significa que o requisito foi descumprido; e **não aplicável ao incremento**, quando o requisito depende de funcionalidade que fica para um incremento seguinte (seção 10.2.7). As versões são as publicadas no ambiente de homologação em 30/11/2026: API `8dc5a2f` e front `b020240`.

| RNF | Situação | Como foi verificado | Resultado | Versão e ambiente | Tratamento |
| :---: | :--- | :--- | :--- | :--- | :--- |
| [RNF01](#rnf01) | Atendido | Testes de integração da API em todo pull request, incluindo falha forçada do banco no meio de operação composta e recusa de vínculo inválido | Operação desfeita por inteiro na falha; nenhum registro órfão ou intermediário nas suítes | API `8dc5a2f`, integração contínua | — |
| [RNF02](#rnf02) | Atendido | Testes de integração de cada módulo, com criação, alteração, exclusão lógica e ações do perfil de administração | Toda operação testada grava autor, data e hora e valores anteriores e posteriores; a trilha não tem operação de alteração | API `8dc5a2f`, integração contínua | — |
| [RNF03](#rnf03) | Atendido | Testes de integração de sessão, revogação e bloqueio; conexão à homologação com TLS 1.0 a 1.3 em 30/11/2026 | TLS 1.0 e 1.1 recusados e HTTP redirecionado para HTTPS; sessão inativa não se renova; sessões revogadas ao sair, ao redefinir a senha, ao mudar o perfil e ao desativar a conta; bloqueio depois de senhas erradas seguidas | API `8dc5a2f`, integração contínua e homologação | Aviso antes de a sessão expirar, com opção de continuar ([acessibilidade da sessão](https://github.com/mdsreq-fga-unb/REQ-2026.2-T02-CyberSetor/issues/358)) |
| [RNF04](#rnf04) | Atendido | Testes de integração por perfil, contra a matriz da seção 8.5.1 | Operações não permitidas e registros fora do escopo recusados em todos os perfis testados; perfil financeiro sem acesso a nomes | API `8dc5a2f`, integração contínua | — |
| [RNF05](#rnf05) | Atendido | Revisão do esquema do banco em 30/11/2026 e testes de exportação, de trilha e de exclusão | Nenhum campo estruturado de dado sensível; texto livre fora da planilha exportada; trilha sem valores pessoais | API `8dc5a2f` | — |
| [RNF06](#rnf06) | Parcialmente atendido | Testes de integração da exclusão e da anonimização a pedido do titular | Pedido atendido e registrado na trilha com data e hora; o prazo de 72 h depende do atendimento pela equipe do Instituto e só se mede em uso | API `8dc5a2f`, integração contínua | Prazo aferido no projeto piloto |
| [RNF07](#rnf07) | Ainda não avaliado | — | A guarda por 10 anos depende do armazenamento da implantação definitiva (seção 6.4) | — | Verificação na implantação |
| [RNF08](#rnf08) | Atendido | Teste de integração com massa de resultados conhecidos: pactuado, alcançado, percentual e justificativa por meta | Relatório igual à massa; hash do PDF igual ao registrado; relatório fechado reemitido idêntico depois de novos registros; nenhuma rota altera o ciclo fechado | API `8dc5a2f`, integração contínua | — |
| [RNF09](#rnf09) | Não aplicável ao incremento | — | Depende da operação sem conexão, fora desta entrega | — | — |
| [RNF10](#rnf10) | Não aplicável ao incremento | — | Depende da operação sem conexão, fora desta entrega | — | — |
| [RNF11](#rnf11) | Ainda não avaliado | Ensaio de carga com a massa de referência da seção 8.5.3 | Medição em andamento | Homologação | [Medição pendente](https://github.com/mdsreq-fga-unb/REQ-2026.2-T02-CyberSetor/issues/336) |
| [RNF12](#rnf12) | Atendido | FCP do formulário público em celular de 360 px, sem cache, com 4G simulada | 1,78 s no pior caso, abaixo de 2,5 s | Homologação, 14/11/2026 | — |
| [RNF13](#rnf13) | Atendido | Geração do PDF do relatório da primeira versão, sem miniaturas, com 2 gerações simultâneas | 2,13 s no pior caso, abaixo de 5 s; a medição com miniaturas fica para o incremento de evidências | Homologação, 14/11/2026 | — |
| [RNF14](#rnf14) | Não aplicável ao incremento | — | Depende do envio de evidências, do incremento 2 | — | — |
| [RNF15](#rnf15) | Atendido | Testes visuais de todas as telas em 360, 1280 e 1920 px, com verificação automática da WCAG 2.1 AA e de rolagem horizontal; verificação de teclado, foco e zoom de 200% e 400% na homologação | Nenhuma violação da WCAG 2.1 AA nem rolagem horizontal; alvos de toque de 48 px; falhas de nome acessível, foco visível, texto cortado e aviso de sessão corrigidas e cobertas por testes; o contraste de 7:1 vale para as telas de campo, do incremento 3 | front `b020240`, integração contínua e homologação | [Correção das falhas](https://github.com/mdsreq-fga-unb/REQ-2026.2-T02-CyberSetor/issues/357); [aviso de sessão](https://github.com/mdsreq-fga-unb/REQ-2026.2-T02-CyberSetor/issues/358) |
| [RNF16](#rnf16) | Atendido | Testes visuais de todas as telas em Chromium, Firefox e WebKit, de 360 a 1920 px, com captura de erros de script; varredura da homologação nos três navegadores | Nenhuma quebra de layout nem erro de script | front `b020240`, integração contínua e homologação | [Acesso pelo celular](https://github.com/mdsreq-fga-unb/REQ-2026.2-T02-CyberSetor/issues/329) |
| [RNF17](#rnf17) | Atendido | Tipagem estrita, linter e build de produção em todo pull request da API e do front | Nenhum erro de tipagem, nenhum aviso do linter e build concluído | API `8dc5a2f` e front `b020240`, integração contínua | — |
| [RNF18](#rnf18) | Ainda não avaliado | Ensaio de restauração conjunta do banco e dos arquivos em ambiente isolado | Ensaio em andamento | Homologação | [Medição pendente](https://github.com/mdsreq-fga-unb/REQ-2026.2-T02-CyberSetor/issues/336) |
| [RNF19](#rnf19) | Não aplicável ao incremento | — | Verificado na transferência do sistema | — | — |
| [RNF20](#rnf20) | Não aplicável ao incremento | — | Depende do registro de presença, do incremento 3 | — | — |

---

## 8.4 Matriz de Rastreabilidade Bidirecional

A árvore parte do problema e passa pelos objetivos específicos e pelas características de produto até as histórias de usuário, com os requisitos funcionais e não funcionais de cada história. Cada código leva à sua definição.

<!-- arvore-rastreabilidade -->

**Em resumo.** A 8.4.1 liga cada requisito funcional ao gargalo, à origem e às histórias e critérios que o verificam; a 8.4.2 liga cada requisito não funcional à origem e aos requisitos funcionais; a 8.4.3 resume a cobertura por gargalo, característica e objetivo. A cobertura no MVP está na [seção 10.2.6](10-backlog.md#1026-mvp-e-incrementos).

A história dona de cada requisito funcional fica na ficha da história, na [seção 10.1](10-backlog.md#101-backlog-geral); as demais histórias da 8.4.1 apenas verificam o requisito. As três matrizes abaixo ficam recolhidas.

### 8.4.1 Matriz de Rastreabilidade dos Requisitos Funcionais (RFs)

<details class="note rq-recolhido" markdown="1">
<summary>Ver a matriz dos requisitos funcionais, por característica</summary>

#### CP1 — Gestão de Projetos e Metas (OE01; OE04)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF01** | G01 | MROSC art. 16 e 42 | HU-01a (CA-01a.1) | Total |
| **RF02** | G01 | MROSC art. 16 e 42 | HU-01a (CA-01a.2) | Total |
| **RF03** | G01 | — | HU-01a (CA-01a.3) | Total |
| **RF04** | G01 | MROSC art. 22 e 42; RN-01, RN-02 | HU-01b (CA-01b.1 a CA-01b.4) | Total |
| **RF05** | G02 | Decisão 3 da ata de 08/09 | HU-02a (CA-02a.1) | Total |
| **RF06** | G02 | RN-13 | HU-02a (CA-02a.1 a CA-02a.3) | Total |
| **RF07** | G02 | RN-01 | HU-02b (CA-02b.1) | Total |
| **RF08** | G02 | RN-03 | HU-02b (CA-02b.2 a CA-02b.4) | Total |
| **RF40** | — | Seção 8.5.1 | HU-16 (CA-16.1 a CA-16.5) | Total |
| **RF47** | G05 | — | HU-01a (CA-01a.5) | Total |

#### CP2 — Gestão de Atividades (OE01; OE04, OE06)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF09** | G03 | Seção 3.3.6; RN-04 | HU-03a (CA-03a.2, CA-03a.3) | Total |
| **RF10** | G03 | Seção 3.3.6; RN-04 | HU-03b (CA-03b.1 a CA-03b.4) | Total |
| **RF41** | G03 | Seção 3.3.6 | HU-03a (CA-03a.1) | Total |

#### CP3 — Inscrição de Participantes (OE02; OE01)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF11** | G03, G04 | RN-05, RN-06 | HU-07a (CA-07a.1, CA-07a.2, CA-07a.4); HU-07d (CA-07d.2) | Total |
| **RF12** | G03 | — | HU-07b (CA-07b.3) | Total |
| **RF13** | G03 | Seção 3.3.10; RN-05, RN-06 | HU-08 (CA-08.1) | Total |
| **RF14** | G03 | — | HU-07c (CA-07c.1, CA-07c.3, CA-07c.9); HU-07b (CA-07b.1) | Total |
| **RF15** | G03 | — | HU-07c (CA-07c.1, CA-07c.2) | Total |
| **RF42** | G04 | Seção 8.5.4; RNF05 | HU-07b (CA-07b.1, CA-07b.2) | Total |
| **RF46** | G03 | — | HU-07d (CA-07d.1 a CA-07d.7) | Total |

#### CP4 — Registro de Participação em Campo (OE03; OE04)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF16** | G03 | — | HU-09a (CA-09a.1, CA-09a.2) | Total |
| **RF17** | G03 | Seção 3.3.3 | HU-09b (CA-09b.1 a CA-09b.3) | Total |
| **RF18** | G03 | Seção 3.3.3 | HU-12 (CA-12.1 a CA-12.5) | Total |
| **RF19** | G03 | Seção 3.3.8; RN-13 | HU-10 (CA-10.1 a CA-10.5) | Total |
| **RF20** | G03 | RN-15 | HU-06 (CA-06.6) | Total |

#### CP5 — Cadastro e Histórico de Pessoas (OE01; OE03, OE06)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF21** | G04 | — | HU-06 (CA-06.1, CA-06.5) | Total |
| **RF22** | G04 | — | HU-07a (CA-07a.8); HU-08 (CA-08.3) | Total |
| **RF23** | G04 | LGPD art. 7º, 8º, 9º e 14; Seção 2.6; RN-05, RN-06 | HU-07a (CA-07a.3) | Total |
| **RF24** | G04 | Seção 3.3.5; LGPD art. 8º, §5º; RN-05 | HU-07a (CA-07a.5, CA-07a.6); HU-06 (CA-06.4) | Total |
| **RF25** | G04 | Seção 3.3.4; LGPD art. 7º e 8º, §5º; RN-05, RN-12 | HU-07a (CA-07a.5, CA-07a.6) | Total |
| **RF26** | G04 | Seção 3.3.9; LGPD art. 18, III | HU-15a (CA-15a.1) | Total |
| **RF27** | G04 | Seção 3.3.9; LGPD art. 16, I, e 18, IV e VI; RN-07 | HU-15b (CA-15b.1 a CA-15b.3) | Total |

#### CP6 — Acompanhamento Automático de Metas (OE04; OE01)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF28** | G05 | RN-02, RN-08, RN-14 | HU-11 (CA-11.1, CA-11.2, CA-11.6) | Total |
| **RF29** | G05 | Seção 2.3; RN-08 | HU-11 (CA-11.3, CA-11.5) | Total |
| **RF30** | G05 | — | HU-11 (CA-11.4) | Parcial |
| **RF31** | G05 | MROSC art. 55 e 57; RN-09, RN-13 | HU-14 (CA-14.1, CA-14.2, CA-14.4, CA-14.5) | Total |
| **RF43** | G06 | MROSC art. 66; RN-14 | HU-05a (CA-05a.1, CA-05a.6) | Total |
| **RF44** | G05 | MROSC art. 57; RN-09 | HU-14 (CA-14.3) | Total |

#### CP7 — Repositório de Evidências e Documentação (OE05; OE06)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF32** | G03 | RN-10 | HU-04a (CA-04a.1, CA-04a.2) | Total |
| **RF33** | G03 | RN-04, RN-10, RN-11, RN-13 | HU-04a (CA-04a.1, CA-04a.3 a CA-04a.5); HU-04c (CA-04c.2, CA-04c.4) | Total |
| **RF34** | G03 | Seção 3.3.4; LGPD art. 7º, I, e 14; RN-12 | HU-04b (CA-04b.1) | Total |
| **RF45** | G03 | Seção 3.3.4; LGPD art. 14 | HU-04b (CA-04b.2) | Total |
| **RF48** | G03 | RN-10, RN-13 | HU-04c (CA-04c.1 a CA-04c.6) | Total |

#### CP8 — Relatórios e Exportação de Dados (OE06; OE04, OE05)
| Requisito | Gargalo BPMN | Norma / Mitigação | História derivada | Cobertura |
| :--- | :---: | :--- | :--- | :---: |
| **RF35** | G06 | MROSC art. 64, §1º; RN-11 | HU-05a (CA-05a.2) | Total |
| **RF36** | G06 | MROSC art. 63 a 66; RN-11, RN-14 | HU-05a (CA-05a.1, CA-05a.4); HU-04a (CA-04a.6) | Total |
| **RF37** | G06 | Seção 2.4 | HU-05b (CA-05b.1); HU-04a (CA-04a.6) | Total |
| **RF38** | G06 | MROSC art. 64 | HU-13 (CA-13.1 a CA-13.5); HU-09a (CA-09a.3) | Total |
| **RF39** | G06 | RN-13 | HU-05a (CA-05a.3, CA-05a.5) | Total |

</details>

### 8.4.2 Matriz de Rastreabilidade dos Requisitos Não Funcionais (RNFs)

<details class="note rq-recolhido" markdown="1">
<summary>Ver a matriz dos requisitos não funcionais</summary>

| RNF | Origem (Decisão, Risco Ético ou Norma) | Requisitos Funcionais Relacionados |
| :--- | :--- | :--- |
| **RNF01** | HU-01b (CA-01b.3) | RF04, RF18 |
| **RNF02** | Seção 3.3.9 | RF01 a RF06, RF09 a RF11, RF13, RF19, RF26, RF27, RF31 a RF33, RF38 a RF43, RF46, RF47, RF48 |
| **RNF03** | Seções 3.3.1 e 3.3.2; NIST SP 800-52 Rev. 2 | *Transversal (Todos os RFs)* |
| **RNF04** | Seção 3.5 (visibilidade por perfil); matriz da seção 8.5.1 | *Transversal (Todos os RFs, exceto as operações públicas do formulário de inscrição do RF11)* |
| **RNF05** | LGPD art. 5º, II; Restrição HU-06 | RF11, RF13, RF19, RF21, RF26, RF32 a RF35, RF38, RF42, RF43, RF48 |
| **RNF06** | LGPD art. 18 | RF27 |
| **RNF07** | MROSC art. 68 | RF32, RF36 |
| **RNF08** | MROSC art. 63 a 66 | RF31, RF35 a RF37, RF43 |
| **RNF09** | Seção 3.3.3 | RF16 a RF19, RF32 |
| **RNF10** | Seções 3.3.1 e 3.3.2 | RF17, RF18, RF32 |
| **RNF11** | OE04 | RF07, RF08, RF28 |
| **RNF12** | OE02 | RF11, RF12, RF46 |
| **RNF13** | OE06 | RF36, RF37 |
| **RNF14** | Seção 3.3.1 | RF32 |
| **RNF15** | Seção 3.3.10 | *Transversal (Todos os RFs com tela)* |
| **RNF16** | Seção 2.4 | *Transversal (Todos os RFs)* |
| **RNF17** | Seção 2.4 | *Transversal (Todos os RFs)* |
| **RNF18** | Seção 2.6 | *Transversal (Todos os RFs)* |
| **RNF19** | Alinhamento de 15/09/2026 e levantamento presencial de 21/09/2026; Seção 2.5 | *Transversal (Todos os RFs)* |
| **RNF20** | Seção 3.3.10 | RF16 |

</details>

### 8.4.3 Síntese de Cobertura

<details class="note rq-recolhido" markdown="1">
<summary>Ver a cobertura por gargalo, característica e objetivo</summary>

#### Cobertura dos Gargalos do Modelo BPMN (B1)

A coluna **Situação** indica apenas se o catálogo completo especifica requisitos funcionais para o gargalo (`Total`) ou deixa parte dele fora do catálogo (`Parcial`). Ela não significa atendimento imediato pelo MVP: por exemplo, **G03** possui especificação total no catálogo, mas atendimento parcial no MVP porque evidências e presença em campo pertencem a incrementos posteriores. O detalhamento por incremento está na [seção 10.2.6](10-backlog.md#1026-mvp-e-incrementos).

| Gargalo | Descrição do Gargalo do Processo Atual | Requisitos Cobertos | Situação |
| :---: | :--- | :--- | :---: |
| **G01** | Destrinchamento manual de editais e instrumentos | RF01, RF02, RF03, RF04 | **Total** |
| **G02** | Demandas e prazos descentralizados sem responsável | RF05, RF06, RF07, RF08 | **Parcial** |
| **G03** | Listas em papel, chamadas manuais e fotos dispersas | RF09 a RF20, RF32 a RF34, RF41, RF45, RF46, RF48 | **Total** |
| **G04** | Dados pessoais desprotegidos em celulares (LGPD) | RF11, RF21 a RF27, RF42 | **Total** |
| **G05** | Ausência de visão unificada para a Presidência | RF28 a RF31, RF44, RF47 | **Parcial** |
| **G06** | Risco de glosa e insegurança na prestação de contas | RF35 a RF39, RF43 | **Total** |

G02: o controle interno de chamados não tem RF. G05: o painel da Presidência não tem RF; a situação do instrumento (RF47) dá a todos a visão de projeto travado.

A cobertura no MVP e nos incrementos está na [seção 10.2.6](10-backlog.md#1026-mvp-e-incrementos).

#### Cobertura das Características de Produto (CPs) e Objetivos Específicos (OEs)
| CP | Nome da Característica | Requisitos | Objetivos Específicos |
| :---: | :--- | :---: | :--- |
| **CP1** | Gestão de projetos e metas | RF01 a RF08, RF40, RF47 | OE01; OE04 |
| **CP2** | Gestão de atividades | RF09, RF10, RF41 | OE01; OE04, OE06 |
| **CP3** | Inscrição de participantes | RF11 a RF15, RF42, RF46 | OE02; OE01 |
| **CP4** | Registro de participação em campo | RF16 a RF20 | OE03; OE04 |
| **CP5** | Cadastro e histórico de pessoas | RF21 a RF27 | OE01; OE03, OE06 |
| **CP6** | Acompanhamento automático de metas | RF28 a RF31, RF43, RF44 | OE04; OE01 |
| **CP7** | Repositório de evidências e documentação | RF32 a RF34, RF45, RF48 | OE05; OE06 |
| **CP8** | Relatórios e exportação de dados | RF35 a RF39 | OE06; OE04, OE05 |

</details>

---

## 8.5 Notas de Domínio e Perguntas-Chave Operacionais

<a id="851-perfis-de-acesso-e-permissoes-cp1-e-transversal"></a>

### 8.5.1 Perfis de Acesso e Permissões

??? note "Ver a matriz de perfis e as regras de acesso"
    A matriz mostra o que cada perfil pode fazer com cada tipo de dado e é a base do controle de acesso do RNF04:

    | Perfil de Usuário | Instrumentos, Projetos e Metas | Dados Nominais de Participantes | Presença e Evidências | Relatórios Oficiais |
    | :--- | :--- | :--- | :--- | :--- |
    | **Presidência e Gestão de Projetos** | Cria, edita e reprograma | Sem acesso à base cadastral completa | Consulta consolidados | Gera e emite |
    | **Núcleo Pedagógico e Educadores** | Consulta todos, com o filtro da própria equipe ligado por padrão | Acessa fichas para mediação pedagógica | Registra e retifica | Consulta |
    | **Administrativo-Financeiro** | Consulta | Bloqueado (apenas totais numéricos) | Consulta consolidados | Consulta |
    | **Órgão Concedente e Auditoria** | Sem acesso direto | Sem acesso à base de pessoas | Evidências vinculadas à prestação | Acesso restrito ao período de análise |
    | **Administração do sistema** 🔧 | Sem acesso; administra contas e perfis (RF40) | Sem acesso | Sem acesso | Sem acesso |

    - **Acesso administrativo:** a coordenação da equipe de execução e a direção de projetos têm o perfil de Presidência e Gestão de Projetos, e a Presidência e a gestão de projetos formam um setor conjunto (validação com o Instituto em 29/10/2026).
    - **Encerramento do projeto:** só a coordenação da equipe de execução encerra o projeto, depois de ver as comprovações pendentes (RN-11).
    - **Trava do relatório:** a liberação do relatório retido por meta sem justificativa é pedida à direção ou à coordenação responsável, que é notificada (RF35).
    - **Campos obrigatórios do instrumento:** tipo de instrumento, órgão concedente, número do processo administrativo, valor global (R$), datas de celebração e de vigência, com anexo obrigatório do documento formal homologado em PDF ou DOCX (RF02). Nome, código do Instituto e número do instrumento são opcionais; o código, quando informado, é único no Instituto (RF01).
    - **Situação do instrumento:** a gestão marca se o instrumento aguarda recurso, está em execução ou está travado; todos os perfis com acesso ao instrumento a veem, e a mudança fica na trilha (RF47).
    - **Metas descritivas:** na meta qualitativa ou de marco, o parâmetro numérico é opcional e os meios de aferição passam a ser o critério de verificação obrigatório (RF04).
    - **Arquivos do projeto:** ficam em seis pastas: Comunicação, Documentos de gestão, Execução técnica, Fluxo de caixa, Monitoramento e Documentação (RF48). A pasta Fluxo de caixa só é vista, recebe arquivos e tem arquivos removidos pelo Administrativo-Financeiro, pela Presidência e Gestão de Projetos e pela administração do sistema. As demais pastas são vistas pela Presidência e Gestão de Projetos, pelo Núcleo Pedagógico e pelo Administrativo-Financeiro e recebem e têm arquivos removidos pela Presidência e Gestão de Projetos e pelo Núcleo Pedagógico.
    - **Metas por equipe:** a lista de metas do projeto pode ser vista por equipe, com as metas sem equipe à parte (CA-02a.1).

<a id="852-campo-presenca-e-evidencias-cp2-cp4-e-cp7"></a>

### 8.5.2 Campo, Presença e Evidências

??? note "Ver as notas de campo, presença e evidências"
    - **Presença registrada sem conexão:** cada marcação feita no aparelho recebe um identificador que não muda e se liga à pessoa, ao encontro e à data. O servidor só acrescenta registros, nunca os sobrescreve, e reconhece a mesma marcação enviada mais de uma vez, sem duplicá-la.
    - **Comprovação exigida por modalidade:**
      * *Oficina formativa contínua:* diário de classe digital, com chamada nominal auditável e carga horária apurada.
      * *Evento aberto ou ação de acolhimento no SCS:* fotografias panorâmicas com a localização registrada, contagem estimada do público e relato curto de quem conduziu, sem exigir CPF, para não excluir ninguém 🔧.
    - **Lançamento extemporâneo:** quando o educador não consegue lançar no dia, o sistema aceita o registro depois, marcado como extemporâneo (RF19), com justificativa obrigatória e com a data e a hora do lançamento, para a coordenação pedagógica conferir.

<a id="853-apuracao-de-metas-e-relatorios-mrosc-cp6-e-cp8"></a>

### 8.5.3 Apuração de Metas e Relatórios MROSC

??? note "Ver as notas de apuração e relatórios"
    - **Cálculo por tipo de meta:**
      * *Meta quantitativa cumulativa:* percentual do realizado (soma de presenças ou de horas) sobre o pactuado.
      * *Meta de marco único:* cumprida ou não cumprida, sem percentual contínuo (CA-11.3); a evidência formal comprova a entrega.
    - **Massa de referência:** massa sintética gerada por script, com o volume de um ano no limite superior das estimativas da seção 1.4: 6 projetos ativos, com os seus instrumentos e metas; 20 atividades por mês (240 no ano); 800 inscrições por mês (9.600 no ano), com as presenças correspondentes; e 3.000 evidências (1.500 por semestre). É a base das medições de desempenho (RNF11, RNF13) e da conferência dos números do relatório (RNF08), e é recalibrada com os dados do projeto piloto. Cada medição registra a versão medida, a configuração do servidor e as condições do ensaio.
    - **Origem do valor alcançado:** no primeiro recorte, o valor alcançado é registrado com data de referência (RF43); quando a apuração automática entra (RF28), ela passa a preencher o valor das metas cuja fonte são presenças e evidências registradas no sistema (RN-08, RN-14). No alto da aba de relatórios, o sistema explica que os números vêm do resultado registrado em cada meta até o fim do período e como registrá-lo (CA-05a.8).
    - **Termos aditivos:** o sistema não sobrescreve o que foi pactuado. Cada termo aditivo aprovado cria uma nova versão do plano de trabalho, e cada meta repactuada pode ser consultada com o previsto original, o reprogramado e o realizado (RF44).

<a id="854-inscricao-pessoas-e-lgpd-cp3-e-cp5"></a>

### 8.5.4 Inscrição, Pessoas e LGPD

??? note "Ver as notas de inscrição, pessoas e LGPD"
    - **Dados mínimos coletados:** nome, telefone, data de nascimento (ou faixa etária) e consentimentos. E-mail e CPF entram quando o formulário de inscrição os pede (RF42), por exigência do instrumento ou para identificar cadastro repetido (RF22), com o e-mail como padrão. Nenhum dado sensível estruturado (RNF05).
    - **Contato com os inscritos:** na lista de inscritos, o telefone abre a conversa no WhatsApp com uma mensagem pronta, que a equipe pode editar antes de enviar, e a data do contato fica registrada ao abrir a conversa ou à mão (CA-07c.7). É um link para o aplicativo, sem integração com o serviço de mensagens.
    - **Vaga confirmada pela equipe:** na configuração da inscrição, a opção de a equipe confirmar a vaga vem ligada nas inscrições novas (CA-07b.1). Com ela, toda inscrição aguarda a confirmação, sem limite e mesmo com vaga livre; a equipe confirma até o número de vagas, pode desfazer a confirmação, e a confirmação automática da lista de espera não age (RF14, CA-07c.1, CA-07c.3).
    - **Folha de presença:** a lista de inscritos confirmados da atividade pode ser impressa como folha de presença, para assinatura (CA-07c.9).
    - **Consentimento de menores de idade:** para participantes com menos de 18 anos, o formulário identifica o responsável legal (RN-06), que concede em nome do menor os consentimentos de contato e de uso de imagem (RN-05; LGPD, art. 14).
    - **Autorização de imagem à parte:** a autorização de uso institucional e de divulgação da imagem é pedida separadamente e é opcional (RF25). Recusar não impede a inscrição nem a participação na atividade.

---

## 8.6 Pontos em Aberto e Auditoria de Lacunas

**Em resumo.** Vinte e três pontos: lacunas sem requisito funcional (itens 1, 2, 15 e 19), regras de domínio a definir (3 a 9), valores e parâmetros a confirmar (10 a 14, 16 a 18 e 20), limitações da primeira versão (21), retorno consolidado da validação de 12/11/2026 (22) e pedidos dessa validação que ficam fora desta versão (23). Os itens 10, 14 e 17 foram fechados pelas respostas da validação de 12/11/2026 e ficam registrados com a origem. Os marcados com 🔧 têm valor inicial em uso até a confirmação com o Instituto. Cada grupo abaixo mantém o número do item.

??? note "Governança dos comportamentos provisórios relevantes (🔧): responsável, confirmação e impacto"
    | Ponto provisório (🔧) | Comportamento inicial em uso | Responsável pela confirmação | Momento previsto | Impacto em implementação e testes |
    | :--- | :--- | :--- | :--- | :--- |
    | **RF47 e CA-01a.5** (situação do instrumento) | Três situações (aguardando recurso, em execução, travado), marcadas pela gestão, com observação e previsão opcionais | Direção e gestão de projetos | Projeto piloto | Situação exibida na lista e no projeto, sem bloquear registros |
    | **Vocabulário da interface** (parte do projeto; exigência do instrumento) | Nomes propostos pela equipe na tela | Gestão de projetos | Projeto piloto | Só rótulos de tela; sem efeito nas regras |
    | **CA-01b.3 e RN-02** (rascunho da meta) | Meta quantitativa sem parâmetro planejado numérico e meios de aferição permanece como rascunho | Núcleo Pedagógico e Diretoria de Projetos | Validação de Sprint 6 | Regra de transição de rascunho para ativa e filtros no relatório e no painel |
    | **RF15 e CA-07b.1** (opções da lista de espera) | Lista de espera e confirmação automática ativadas por padrão na inscrição; nas inscrições novas, a vaga confirmada pela equipe vem ligada e a confirmação automática não age | Núcleo Pedagógico | Projeto piloto | Fluxo de status da inscrição, contagem de confirmados e testes do formulário público |
    | **RF48 e HU-04c** (arquivos do projeto e comprovação na meta) | Seis pastas, com Fluxo de caixa restrita; PDF, DOCX, JPG e PNG até 20 MB | Direção, Núcleo Pedagógico e Administrativo-Financeiro | Projeto piloto | Permissão por pasta, validação do tipo e do tamanho do arquivo e contagem das comprovações na meta |
    | **CA-07d.1** (tamanho da apresentação da inscrição) | Limite de 2.000 caracteres | Núcleo Pedagógico | Validação de Sprint 6 | Regras de validação do formulário público e de reabertura após vencimento |
    | **RF40 e HU-16** (administração e contas individuais) | Conta por pessoa e perfil técnico de administração do sistema | Direção e responsável técnico na transferência | Definição de transferência (seção 6.4) | Políticas de criação de contas e revisão de matriz de permissões (seção 8.5.1) |
    | **Valores herdados 🔧** (`HU-03b`, `HU-04c`, `HU-05b`, `HU-07c`, `HU-09a`, `HU-15a`, `HU-15b`, `HU-16`) | Valor de negócio proposto pela equipe com base na história de origem | Instituto (por área competente) | Validação da Sprint 6 e fechamento do piloto | Reordenação eventual de incrementos posteriores; sem bloqueio de testes automatizados |

??? note "Percurso das decisões de Engenharia de Requisitos: da observação à implementação e validação"
    | Marco / interação | Decisão ou achado de Engenharia de Requisitos | Transformação em requisito / especificação | Efeito em implementação e validação |
    | :--- | :--- | :--- | :--- |
    | **08/09 e 15/09 · Visitas iniciais e alinhamento** | Mapeamento das rotinas do ciclo de projetos, dor central no controle de metas e prazos e restrições de uso em campo. | Estruturação da Visão do Produto, modelagem do processo atual ([Anexo B1](b1-bpmn-processo-atual.md)), catálogo inicial de `RF`/`RNF` e histórias do MVP. | Base para priorização dos incrementos iniciais e validação contínua de aderência ao fluxo do Instituto. |
    | **21/09 · Reunião presencial no Instituto** | Detalhamento do vínculo entre instrumento, metas, atividades e inscrições e necessidade de coleta rápida pelo celular. | Formalização das regras de negócio `RN-01` a `RN-07`, critérios de aceitação testáveis (`CA-*`) e requisitos do formulário público com QR Code. | Orientou o Incremento 1 e permitiu verificação objetiva dos primeiros fluxos publicados em homologação. |
    | **28/09 e 08/10 · Validações do MVP** | Retornos operacionais sobre duplicidade de inscritos, autorização de imagem, prazos de metas e ajustes nos relatórios. | Revisão de critérios do catálogo, inclusão de novos requisitos (`RF42` a `RF46`) e sinalização transparente de pontos provisórios (`🔧`). | Gerou ajustes incrementais nos ciclos seguintes e novas baterias de testes unitários, de contrato e de interface. |
    | **29/10 · Checkpoint com o Instituto** | Confirmação de demandas ligadas a exportação de relatórios/presenças, prorrogação por termo aditivo e prévia documental. | Refinamento de `HU-05a`, `HU-13` e `HU-14` com critérios explícitos e amarração na matriz de rastreabilidade (`8.4`). | Implementação entregue nos incrementos 2 e 3 com cobertura automatizada e evidência vinculada às histórias. |
    | **12/11 · Validação em uso com o Instituto** | Ensaio guiado em homologação identificou vinte observações (`S1` a `S20`) de terminologia, agrupamento por projeto/SEI e acesso móvel. | Triagem por valor de negócio, esforço e DoR em planejamento da equipe, separando ajustes do escopo vigente, pendências de confirmação e itens fora desta versão. | Direcionou a remodelação prioritária na Sprint 6, acompanhada de testes e nova validação prevista antes da entrega final. |

??? note "Consolidação das solicitações da validação de 12/11/2026 (item 22)"
    A validação em uso de 12/11/2026 registrou vinte solicitações e observações (`S1` a `S20`), remetidas pela própria ata à avaliação de valor, esforço e Definition of Ready pela equipe. Enquanto a ata da Planning de 22/11/2026 segue em publicação no [índice de reuniões](../gestao/atas/index.md), o encaminhamento registrado é:

    - **Na versão de 30/11/2026:** o projeto como referência na tela, com nome, código do Instituto, número do instrumento e processo SEI, e os meios de aferição na meta (`S1`, `S6`; RF01, RF04 e o vocabulário da 8.1); modalidades e equipes reunidas em "Cadastros" (`S9`); o telefone na lista de inscritos abrindo o WhatsApp (`S12`, CA-07c.7); a situação do projeto, com o travado visível a todos (`S17`, RF47); e a inscrição pública que só confirma o recebimento e diz que o Instituto confirma a vaga (CA-07a.2); a vaga confirmada pela equipe, com a data do contato registrada (`S10`, `S12`; RF14, CA-07c.3, CA-07c.7); a comprovação anexada à meta e os arquivos do projeto em pastas (`S5`, `S7`, `S15`; HU-04c, RF48); a lista de metas vista por equipe (`S3`, `S4`; CA-02a.1); e a folha de presença com os confirmados (CA-07c.9).
    - **Em tratamento na Sprint 6:** correção do acesso pelo celular (`S20`).
    - **Fora desta versão (item 23):** etapas dentro da meta, aviso a quem recebe a meta, coordenador opcional e equipe editando as próprias metas (`S3`, `S4`).
    - **Comportamento existente confirmado em 12/11:** opção de autorização de uso de imagem e voz visível por inscrito na lista (`S14`).
    - **Aguardando consolidação na ata de 22/11 ou fora desta versão:**
      * *Fora do escopo por pertencerem à rotina administrativo-financeira (seção 2.6 e item 2 desta seção):* cadastro único de fornecedores e prestadores (`S16`); as notas fiscais (`S15`) entram só como arquivo na pasta Fluxo de caixa (RF48).
      * *Condicionadas à especificação e política de dados (item 15 desta seção e RNF05):* perguntas personalizadas no formulário (`S13`, observando vedação a dados sensíveis sem finalidade específica), avisos em lista de espera (`S11`) e ficha de transparência institucional (`S2`).
      * *Demais itens da triagem (`S8`, `S18`, `S19`):* envio externo por terceiros (`S8`), visão enxuta de captação (`S18`) e consulta à trilha de alterações (`S19`, cujos registros já integram o RNF02) ficam fora desta versão (item 23).

??? note "Lacunas sem requisito funcional (itens 1, 2, 15 e 19)"
    - **1. Gargalos G02 e G05:** o controle interno de ordens de serviço (G02), levantado como demanda candidata no alinhamento de 15/09/2026, e o painel consolidado da Presidência (G05), que depende dos cadastros e registros operacionais segundo o levantamento presencial de 21/09/2026, não têm requisito funcional nesta versão.
    - **2. Matriz de Aquisição:** confirmada no levantamento presencial de 21/09/2026 como elemento a modelar no lugar da digitação manual, não tem requisito funcional; o controle financeiro e orçamentário está fora desta versão (seção 2). Desde 30/11/2026, os documentos fiscais entram como arquivo do projeto, na pasta restrita Fluxo de caixa (RF48), sem valores nem conciliação; o controle financeiro continua fora.
    - **15. Pedidos da validação de 29/10/2026, a especificar 🔧:** avisos automáticos por e-mail sobre a inscrição e o início das atividades, com antecedência configurável, e recuperação de senha por e-mail; campos personalizados no formulário de inscrição (múltipla escolha, texto e anexo), a partir do modelo de formulário que o Instituto vai enviar. Os dados de acessibilidade, de mobilidade e de neurodivergência que o Instituto quer conhecer antes das oficinas são dados pessoais sensíveis (LGPD, art. 11): só entram no formulário com finalidade definida e consentimento específico, o que hoje a recusa de campo sensível impede (CA-07b.2, RNF05). Os avisos por WhatsApp são avaliados depois do e-mail.
    - **19. Encerramento do projeto:** a RN-11 e a seção 8.5.1 tratam do encerramento pela coordenação da equipe de execução, que não tem requisito funcional nem critério de aceitação no MVP.

??? note "Regras de domínio a definir (itens 3, 4, 5, 6, 7, 8 e 9)"
    - **3. Meta e etapa:** não está definido se a meta é cobrada pelo objetivo inteiro ou por etapa do plano de trabalho, o que afeta o RF04 e o cadastro das metas.
    - **4. Encontros e recorrência da atividade 🔧:** não está definido se a oficina contínua é uma atividade com vários encontros ou uma atividade por encontro, nem se os encontros se repetem por semana; a resposta afeta o cadastro da atividade (RF09), a chamada (RF16) e a duração considerada na carga horária (RF20, RN-15).
    - **5. Alteração do período de execução:** os prazos das metas fora da nova vigência são sinalizados para revisão, sem mudança automática (CA-14.5), porque o extrato de prorrogação de ofício publicado no Diário Oficial da União muda só a vigência e não toca o plano de trabalho (documento analisado em 06/10/2026); a data da prestação de contas final depois da prorrogação está a definir.
    - **6. Repetição do aviso de vencimento (RN-03):** a repetição do aviso depois do alerta de 30 dias, enquanto a meta não é concluída, está a definir.
    - **7. Trava do relatório por pendência administrativo-financeira (RF35):** aplicação da exigência de justificativa a pendências da área administrativo-financeira, a confirmar com essa área; a solução não inclui controle financeiro.
    - **8. Cadastro repetido e confirmação da inscrição:** o registro da validação de 08/10/2026 trazia o cadastro repetido como aviso em um trecho e como bloqueio em outro. Na validação de 29/10/2026 ficou o aviso, sem bloqueio: os cadastros de participantes são mantidos, e a inscrição pelo formulário público com e-mail ou CPF de cadastro existente aparece com indicador na lista de inscritos, sem mostrar o cadastro existente a quem se inscreve (RF22, CA-07a.8). O campo que identifica a repetição é escolhido no formulário (RF42), com o e-mail como padrão: o formulário de inscrição do Instituto exige e-mail e não pede CPF, e o plano de trabalho analisado em 06/10/2026 exige CPF. O e-mail de confirmação na inscrição presencial, do registro de 08/10, passa aos avisos por e-mail pedidos em 29/10 (item 15). O registro de 08/10 também fala em inscrição vinculada aos formulários que o Instituto já utiliza; este documento adota formulário próprio configurável (RF42), que reproduz os campos desses formulários, e o modelo de formulário do Instituto é aguardado para os campos personalizados (item 15).
    - **9. Inscrição de menores:** os campos do responsável legal e as faixas etárias usadas pelo Instituto estão a definir (RN-06, seção 8.5.4).

??? note "Valores e parâmetros a confirmar (itens 10, 11, 12, 13, 14, 16, 17, 18 e 20)"
    - **10. Cadastro do instrumento (fechado):** na validação com o Instituto em 12/11/2026, o código do projeto passou a ser a numeração do próprio Instituto, única no Instituto e guardada no instrumento, como na matriz de aquisições do Instituto (CA-01a.1); o código da parte do projeto continua único dentro do instrumento (CA-01a.3); o número de processo repetível é aceito (CA-01a.1); e o número na plataforma do financiador é o número do instrumento, campo próprio ao lado do processo SEI (RF01). Resta a obrigatoriedade do anexo do documento formal (item 18).
    - **11. Perfis e contas 🔧:** desde a validação de 29/10/2026, a coordenação da equipe de execução, que encerra o projeto (RN-11), usa o perfil de Presidência e Gestão de Projetos (seção 8.5.1); seguem a definir o perfil do coordenador contratado pelo projeto; perfil de administração do sistema (seção 8.5.1); o e-mail institucional compartilhado por várias pessoas frente a uma conta por pessoa (RF40); visibilidade das fotos de prova de execução por perfil (CA-04b.1); valor de negócio da HU-15 e da HU-16. As regras de conta (CA-16.1 a CA-16.3), troca de senha no primeiro acesso e mudança de perfil imediata, são prática de segurança e ficam como decisão da equipe.
    - **12. Valores a confirmar com o Instituto 🔧:** limiar de risco de meta e se ele é fixo ou definido por meta (RF30, CA-11.4); comprovações iniciais de cada modalidade, inclusive a dispensa de CPF na ação de acolhimento (RN-04, seção 8.5.2); prazo de atendimento aos pedidos do titular (RNF06); classes de alcance da meta e uso do valor alcançado no relatório (RN-14); prazo de entrega da cópia integral dos dados (RNF19).
    - **13. Parâmetros técnicos a verificar 🔧:** duração e inatividade da sessão e bloqueio por tentativas (RNF03), observando no piloto se o encerramento por inatividade atrapalha oficinas longas; latências, carga e gerações simultâneas (RNF11, RNF13, RNF14); contraste nas telas de campo (RNF15); versões de navegador (RNF16); RTO e frequência do ensaio de restauração (RNF18), sendo o RPO de 6 h o informado no alinhamento de 15/09/2026; tamanho da turma e tempo da chamada (RNF20).
    - **14. Apresentação da inscrição (RF46) (fechado):** na validação com o Instituto em 12/11/2026, o descritivo na página da inscrição substitui o envio à parte, como no formulário do Instituto, e o contato para dúvidas é o WhatsApp do Instituto, por onde passa todo o contato com os inscritos; o valor de negócio, herdado da HU-07, fica confirmado. Reabrir a inscrição com o prazo vencido pede prazo novo (CA-07d.7) e o prazo vai até a data da atividade, como teto (CA-07d.4), por decisão da equipe. Segue como valor inicial só o limite de 2.000 caracteres da apresentação (CA-07d.1) 🔧.
    - **16. Condição de rascunho da meta 🔧:** o registro da validação de 08/10/2026 cita o indicador e as datas de início e de fim como condição para a meta sair do rascunho; este documento exige também os meios de aferição e, na meta quantitativa, o parâmetro planejado com unidade (RN-02, CA-01b.3), a confirmar com o Instituto.
    - **17. Visão do Núcleo Pedagógico (fechado):** na validação com o Instituto em 12/11/2026, o Núcleo vê todos os instrumentos e projetos, com o filtro da própria equipe ligado por padrão, como a primeira versão já faz; a matriz da seção 8.5.1 foi ajustada.
    - **18. Anexo do documento formal 🔧:** a seção 8.5.1 exige o anexo do documento formal no instrumento; a primeira versão permite cadastrar o projeto antes do anexo. A confirmar com o Instituto (item 10).
    - **20. Justificativa do aditivo e da apostila 🔧:** a RN-13 pede justificativa para alterar o plano de trabalho; no MVP, o documento de origem (termo aditivo, apostila ou ofício) é tratado como a justificativa (CA-14.4, CA-14.6). A confirmar com o Instituto.

??? note "Limitações da primeira versão (item 21)"
    - **21. Guarda decenal e geração do relatório:** a guarda de dez anos (RNF07) depende do ambiente de produção, ainda não definido; e a primeira versão gera o PDF do relatório na própria requisição, uma única vez por versão fechada, e reaproveita o arquivo nas consultas seguintes; a geração fora da requisição volta a ser avaliada quando o relatório trouxer as miniaturas do incremento 2 (RNF13).

??? note "Fora desta versão (item 23)"
    - **23. Pedidos da validação com o Instituto em 12/11/2026 que ficam fora desta versão.** Registrados em 12/11/2026. A versão de 30/11/2026 trouxe a vaga confirmada pela equipe, a comprovação na meta e os arquivos do projeto, a lista de metas por equipe e a folha de presença; ficam fora:
      * *Etapas dentro da meta*, pedidas pelo Núcleo Pedagógico e pela área administrativo-financeira: mudam a estrutura da meta e a regra de rascunho (itens 3 e 16).
      * *Aviso por e-mail a quem recebe a meta, coordenador do projeto opcional e equipe criando e editando as próprias metas*, pedidos pelo Núcleo Pedagógico e pela área administrativo-financeira: mudam os avisos (RN-03), o cadastro do projeto (RF03) e a matriz de perfis (seção 8.5.1, item 11); mais de uma equipe por meta também fica fora.
      * *Comprovações de cada meta listadas na prévia e no PDF do relatório*, o índice cronológico do CA-05a.1: depende da comprovação na meta (HU-04c), já entregue, e entra no relatório depois.
      * *E-mail à pessoa inscrita quando a inscrição é recebida, confirmada ou cancelada*, pedido pelo Núcleo Pedagógico: nesta versão, a equipe fala com a pessoa pelo WhatsApp (CA-07c.7) e registra a data do contato.
      * *Acesso de parceiro externo para enviar comprovação, com aprovação da execução*, pedido pelo Núcleo Pedagógico e pela área administrativo-financeira: exige perfil externo e vínculo com o projeto que não existem.
      * *Banco de prestadores e fornecedores e acompanhamento da captação*, pedidos pela área administrativo-financeira e pelo Núcleo Pedagógico: fora do ciclo coberto pelo produto (seção 2.6).
      * *Perguntas próprias e imagem de capa no formulário de inscrição*, pedidas pelo Núcleo Pedagógico: dependem da especificação dos campos personalizados (item 15).
      * *Agenda em calendário, metas geradas a partir do PDF do plano de trabalho, consulta à trilha pela direção e o encontro da atividade como registro próprio*: sem requisito nesta versão; a trilha continua gravada (RNF02) e os encontros seguem no item 4.

---

## 8.7 Regras de Negócio

Regras que condicionam o comportamento descrito nos requisitos funcionais. Cada regra tem origem declarada; o selo 🔧 marca valor inicial pendente de confirmação (seção 8.1).

| ID | Regra | Origem | Requisitos relacionados |
| :---: | :--- | :--- | :---: |
| <a id="rn-01"></a>**RN-01** | Requisito do instrumento e meta do plano de trabalho são registros distintos, relacionados entre si: uma meta pode atender a mais de um requisito e um requisito pode exigir mais de uma meta. | Seção 2.3 (CP1); Lei 13.019/2014, art. 22 | RF04, RF07 |
| <a id="rn-02"></a>**RN-02** | Meta sem indicador, meios de aferição, prazo ou, na meta quantitativa, parâmetro planejado numérico com unidade permanece como rascunho e não entra na apuração nem no relatório. | Lei 13.019/2014, art. 22, II e III | RF04, RF28 |
| <a id="rn-03"></a>**RN-03** | O alerta de vencimento de meta é emitido automaticamente 30 dias antes do prazo, e o usuário autorizado pode registrar na própria meta avisos adicionais; os alertas são enviados por e-mail. | Validação com o Instituto em 28/09/2026 | RF08 |
| <a id="rn-04"></a>**RN-04** | As comprovações exigidas de uma atividade são configuradas por instrumento e modalidade, e a atividade guarda a versão vigente no momento do cadastro. Configuração inicial 🔧: chamada nominal com assiduidade para oficinas formativas contínuas; contagem agregada e anônima, sem CPF, para ações de acolhimento e eventos de rua. | Seção 3.3.6; Seção 2.6 | RF09, RF10, RF33 |
| <a id="rn-05"></a>**RN-05** | A inscrição não é condicionada a consentimento para os dados exigidos pela execução da parceria e pela prestação de contas; o consentimento é registrado apenas para contato e uso de imagem. | LGPD, art. 7º, I e II; Seção 2.6 | RF11, RF13, RF23 a RF25 |
| <a id="rn-06"></a>**RN-06** | Para pessoa menor de idade, o registro de inscrição identifica o responsável legal. | LGPD, art. 14 | RF11, RF13, RF23 |
| <a id="rn-07"></a>**RN-07** | Ao término da finalidade ou a pedido do titular, registro sob guarda legal é preservado com acesso restrito até o fim do prazo de guarda; dado que compõe total já reportado a financiador permanece só como agregado; os demais dados pessoais são eliminados. | LGPD, art. 16, I; Lei 13.019/2014, art. 68 | RF27, RNF07 |
| <a id="rn-08"></a>**RN-08** | O progresso de uma meta é apurado exclusivamente pela regra de apuração e pelas fontes definidas na própria meta, e o sistema exibe os registros que compõem o valor apurado. | Seção 2.3 (CP6) | RF28, RF29 |
| <a id="rn-09"></a>**RN-09** | Repactuação por termo aditivo ou apostila, ou mudança do período de execução por ofício, gera nova versão do plano de trabalho, preservando a pactuação original e seus resultados. | Lei 13.019/2014, art. 55 e 57; validação com o Instituto em 28/09 e 08/10/2026 | RF31, RF44 |
| <a id="rn-10"></a>**RN-10** | Arquivo anexado é rascunho até ser vinculado a pelo menos uma meta; o vínculo com a atividade é opcional; rascunho não compõe o índice de comprovações. | Seção 2.3 (relatório com índice de evidências por meta) | RF32, RF33 |
| <a id="rn-11"></a>**RN-11** | O encerramento de uma atividade e a geração do relatório final exigem que não haja rascunho pendente de vinculação ou descarte. Comprovação que não pode mais ser produzida não impede o encerramento do projeto: a meta sem comprovação continua visível como pendente, e só a coordenação da equipe de execução encerra o projeto. | Seção 2.3; Lei 13.019/2014, arts. 63 a 66; validação com o Instituto em 28/09/2026 | RF33, RF35, RF36 |
| <a id="rn-12"></a>**RN-12** | Imagem de prova de execução e material de divulgação são registros distintos: a prova fica restrita aos perfis de coordenação e prestação de contas, não é publicada automaticamente e só é reutilizada para divulgação com autorização registrada. | Seção 3.3.4; LGPD, art. 7º, I, e art. 14 | RF25, RF34 |
| <a id="rn-13"></a>**RN-13** | Alteração de registro já concluído (meta ou plano de trabalho, presença de atividade realizada, evidência vinculada ou relatório finalizado) exige justificativa registrada, visível às demais áreas, e não depende de aprovação. | Validação com o Instituto em 28/09/2026 | RF06, RF19, RF31, RF33, RF39 |
| <a id="rn-14"></a>**RN-14** | O percentual de cumprimento da meta quantitativa é calculado, nunca informado: valor alcançado dividido pelo parâmetro planejado, na mesma unidade, sem teto de 100%; a classificação parte do percentual: cumprida a partir de 100%, não cumprida em 0% e parcialmente cumprida entre os dois 🔧. Meta qualitativa e meta de marco não têm percentual: o alcance é a classificação, informada com a descrição do resultado, e a meta de marco é só cumprida ou não cumprida 🔧. Enquanto a meta não tem apuração automática (RF28, RF29), o valor alcançado é registrado pelo usuário autorizado, com a data de referência; com a apuração automática, vale o valor apurado (RN-08). | MROSC art. 66, que pede o comparativo entre metas e resultados; regulamentos da União (Decreto 8.726/2016, art. 55) e do DF (Decreto 37.843/2016, art. 60 e 61) | RF28, RF36, RF43 |
| <a id="rn-15"></a>**RN-15** | A carga horária de uma pessoa é a soma da duração dos encontros com presença confirmada; presença parcial não conta; encontros no mesmo horário contam uma vez; a atuação como facilitador é somada separadamente da participação. Valores iniciais 🔧, que dependem da definição dos encontros da atividade (seção 8.6). | OE03, OE04 | RF20 |
