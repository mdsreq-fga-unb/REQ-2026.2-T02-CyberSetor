# Síntese de Entregas — Unidade 4

| Data | Versão | Descrição | Autor(es) |
| :--- | :--- | :--- | :--- |
| 25/11/2026 | 1.0 | Registro da entrega final da Unidade 4: os dezenove itens pedidos pelo docente com o lugar de cada um no site, o roteiro da apresentação pelas histórias do MVP e os espaços do vídeo e do feedback final do Instituto | Maria Eduarda Marques |
| 29/11/2026 | 1.1 | Roteiro estruturado da apresentação pelas dezessete histórias do MVP e ligação às lições aprendidas da Unidade 4 | Rodrigo Henrique |
| 30/11/2026 | 1.2 | Síntese da validação final de 30/11/2026 na seção 3 | Maria Eduarda Marques |

---

## 1. Visão geral da entrega

Esta página registra a entrega final da disciplina, em 01/12/2026, no fechamento da [Sprint 6](../gestao/como-trabalhamos.md#sprints). A Unidade 4 consolida o que as unidades anteriores construíram: a Visão de Produto e Projeto atualizada pelas issues do docente, o processo de Engenharia de Requisitos aplicado, o MVP entregue e disponível para uso e a avaliação final do Instituto. As datas dos marcos estão na [seção 6.6](../visao/6-cronograma.md#66-marcos-da-disciplina).

---

## 2. Apresentação da Unidade 4

!!! warning "A incluir antes da entrega"
    Vídeo de apresentação das entregas, incorporado nesta seção, com o link direto e a duração.

A apresentação segue as histórias do MVP, uma a uma: a história e o seu ator, os critérios de aceitação, a tela que os atende no sistema e a conferência da [Definition of Done](../requisitos/9-dor-dod.md#92-definition-of-done-dod). O recorte do MVP está na [seção 10.2.6](../requisitos/10-backlog.md#1026-mvp-e-incrementos), e a ficha de cada história, com os critérios, na [seção 10.1](../requisitos/10-backlog.md#101-backlog-geral).

??? note "Roteiro estruturado da apresentação pelas histórias do MVP"
    **1. Abertura e condução do processo (ESW e ER):** contextualização rápida do ciclo completo de gestão de projetos financiados do Instituto, evidências do processo ScrumXP e da trilha de decisões de Engenharia de Requisitos de `08/09` a `12/11/2026` ([seção 4](../visao/4-estrategia-esw.md), [seção 5](../visao/5-engenharia-requisitos.md) e [seção 8.6](../requisitos/8-requisitos.md#86-pontos-em-aberto-e-auditoria-de-lacunas)).

    **2. Ciclo 1 — Instrumento, metas, prazos e versão do plano:**

    | História e ator | Critérios demonstrados | Fluxo correspondente em homologação | Situação na DoD |
    | :--- | :--- | :--- | :--- |
    | [**HU-01a**](../requisitos/10-backlog.md#hu-01a) · Diretora de Projetos | `CA-01a.1` a `CA-01a.4` | Cadastro de instrumento, anexo formal em PDF ou DOCX e cadastro de projeto | Código/CI e homologação concluídos; pontos `🔧` e modelo `S1` aguardam confirmação |
    | [**HU-01b**](../requisitos/10-backlog.md#hu-01b) · Diretora de Projetos | `CA-01b.1` a `CA-01b.5` | Cadastro de requisitos do instrumento, metas com parâmetros, rascunho e recusas | Código/CI e homologação concluídos; `CA-01b.3` (`🔧`) e ajuste por equipe (`S3`–`S5`) em validação |
    | [**HU-02a**](../requisitos/10-backlog.md#hu-02a) · Responsável de área | `CA-02a.1` a `CA-02a.4` | Atribuição de responsável, setor e prazo; lista/quadro e reabertura justificada | Código/CI e homologação concluídos; adequação por setor executor (`S3`–`S4`) em andamento |
    | [**HU-02b**](../requisitos/10-backlog.md#hu-02b) · Responsável de área | `CA-02b.1` a `CA-02b.5` | Painel de vencimentos, linha do tempo do projeto e avisos por e-mail | Código/CI e homologação concluídos; pendentes carga `RNF11`, item `🔧` e revalidação |
    | [**HU-14**](../requisitos/10-backlog.md#hu-14) · Diretora de Projetos | `CA-14.1` a `CA-14.6` | Versionamento por termo aditivo/ofício e comparativo original vs. reprogramado | Código/CI e homologação concluídos; pontos `🔧` e piloto com aditivo em validação |

    **3. Ciclo 2 — Modalidades, atividades, inscrição, direitos do titular e contas:**

    | História e ator | Critérios demonstrados | Fluxo correspondente em homologação | Situação na DoD |
    | :--- | :--- | :--- | :--- |
    | [**HU-03a**](../requisitos/10-backlog.md#hu-03a) · Coordenador pedagógico | `CA-03a.1` a `CA-03a.4` | Cadastro de modalidades próprias e atividades vinculadas às metas do projeto | Código/CI e homologação concluídos; regressão pós-reabertura e organização `S9` em acompanhamento |
    | [**HU-07b**](../requisitos/10-backlog.md#hu-07b) · Coordenador pedagógico | `CA-07b.1` a `CA-07b.4` | Configuração do formulário sem dado sensível, campo de duplicidade, link e QR Code | Conferida em homologação (`09/11`); pendente confirmar política de espera (`S10`/`S11`) |
    | [**HU-07d**](../requisitos/10-backlog.md#hu-07d) · Coordenador pedagógico | `CA-07d.1` a `CA-07d.7` | Apresentação da atividade, prazo com fuso de Brasília, WhatsApp e reabertura | Código/CI e homologação concluídos; parâmetros `🔧` e acesso móvel em validação |
    | [**HU-07a**](../requisitos/10-backlog.md#hu-07a) · Pessoa interessada | `CA-07a.1` a `CA-07a.8` | Inscrição pública via celular sem senha, responsável de menor, consentimentos e revogação | Conferida em homologação (`09/11`); imagem confirmada (`S14`), aguardando validação móvel (`S20`) |
    | [**HU-07c**](../requisitos/10-backlog.md#hu-07c) · Pessoa interessada | `CA-07c.1` a `CA-07c.6` | Vaga confirmada, posição em lista de espera, cancelamento e reinscrição | Conferida em homologação (`09/11`); aguardando confirmação de `🔧` e fila explícita (`S10`) |
    | [**HU-08**](../requisitos/10-backlog.md#hu-08) · Coordenador ou educador | `CA-08.1` a `CA-08.5` | Inscrição presencial assistida, alerta mascarado e reaproveitamento cadastral | Conferida em homologação (`09/11`); pendente confirmar campo `🔧` e aviso presencial |
    | [**HU-15a**](../requisitos/10-backlog.md#hu-15a) · Núcleo pedagógico | `CA-15a.1`, `CA-15a.2` | Busca de participante e correção de dados com motivo obrigatório em auditoria | Código/CI e homologação concluídos; validação do fluxo LGPD com o Instituto em aberto |
    | [**HU-15b**](../requisitos/10-backlog.md#hu-15b) · Núcleo pedagógico | `CA-15b.1` a `CA-15b.4` | Prévia de impacto, exclusão/anonimização seletiva e guarda de totais legais | Código/CI e homologação concluídos exceto prazo `RNF06` (`🔧`); em validação |
    | [**HU-16**](../requisitos/10-backlog.md#hu-16) · Administrador do sistema | `CA-16.1` a `CA-16.6` | Criação de contas, perfis, troca obrigatória de senha inicial e bloqueio da última conta ativa | Código/CI e homologação concluídos; transferência técnica e papéis (`S18`/`S19`) em definição |

    **4. Ciclo 3 — Relatório, PDF, planilha aberta, RNFs e encerramento:**

    | História e ator | Critérios demonstrados | Fluxo correspondente em homologação | Situação na DoD |
    | :--- | :--- | :--- | :--- |
    | [**HU-05a**](../requisitos/10-backlog.md#hu-05a) · Diretora de Projetos | `CA-05a.1`–`.3`, `.5`–`.7` | Registro de resultado (`RF43`), trava sem resultado/justificativa e retificação com trilha | Núcleo do MVP concluído e verificado (`RNF08`); índice/trava de evidências no Inc. 2; **aguarda Administrativo-Financeiro** |
    | [**HU-05b**](../requisitos/10-backlog.md#hu-05b) · Diretora de Projetos | `CA-05b.1` (1ª versão), `CA-05b.2` | Emissão do PDF diagramado após finalização com metas e justificativas | 1ª versão medida (`RNF13`, `2,13 s`); miniaturas ficam no Inc. 2; **aguarda Administrativo-Financeiro** |
    | [**HU-13**](../requisitos/10-backlog.md#hu-13) · Diretora de Projetos | `CA-13.1` (ativ./metas), `.2`–`.6` | Exportação XLSX e CSV (analítica/consolidada) com legenda, corte e sigilo por perfil | Fatia do MVP concluída em homologação; presenças entram no Inc. 3; **aguarda Administrativo-Financeiro** |

    Ao final, síntese dos requisitos não funcionais transversais, ferramentas utilizadas e lições aprendidas da Unidade 4.

---

## 3. Feedback final do Instituto

A validação final aconteceu em 30/11/2026, por videoconferência, com a demonstração de cada história do MVP no ambiente de homologação. Cada área do Instituto conferiu os critérios das suas histórias.

- **Resultado:** 14 histórias validadas, 2 com ajuste e 1 pendente. Com exceção da administração de contas, que será validada depois da implantação, o Instituto confirmou a conclusão dos requisitos do MVP.
- **O que o Instituto destacou:** o acompanhamento de prazos, comparado ao controle atual em pastas no Google Drive; o relatório em PDF com código de verificação de integridade.
- **Ajustes pedidos:** a posição na lista de espera fica visível só para a equipe; a planilha exportada precisa de melhor formatação.
- **Pedidos novos:** guardar as versões anteriores do documento formal e definir o perfil da Presidência.

O resultado de cada história está nas seções [7.3.3](../visao/7-equipe-e-cliente.md#733-avaliacoes-realizadas-e-o-que-cada-uma-cobre) e [10.2.8](../requisitos/10-backlog.md#1028-validacao-com-o-instituto). A ata está em conferência pelo Instituto.

!!! warning "A incluir antes da entrega"
    Gravação do feedback final, com a autorização de uso acadêmico do Instituto.

---

## 4. Itens da entrega

| Item pedido | Onde está |
| :--- | :--- |
| Apresentação (clareza, organização e tempo) | [Seção 2 desta página](#2-apresentacao-da-unidade-4), com o roteiro pelas histórias do MVP |
| Visão de Produto e Projeto (atualizações pelas issues) | [Visão de Produto e Projeto](../visao/index.md), seções 1 a 7, cada uma com o histórico de versões; [issues do docente da Unidade 3](https://github.com/mdsreq-fga-unb/REQ-2026.2-T02-CyberSetor/issues?q=is%3Aissue+%22%5BUnidade+3%5D%22+in%3Atitle) |
| Processo de ESW (evidências de execução) | [Seção 4](../visao/4-estrategia-esw.md) e [Como trabalhamos](../gestao/como-trabalhamos.md): [ciclo](../gestao/como-trabalhamos.md#ciclo), [sprints](../gestao/como-trabalhamos.md#sprints), [fluxo no GitHub](../gestao/como-trabalhamos.md#fluxo-no-github) e [dailies](../gestao/como-trabalhamos.md#dailies) |
| Processo de ER (evidências de execução) | [Seção 5](../visao/5-engenharia-requisitos.md) e as [atas das reuniões](../gestao/atas/index.md) |
| Rastreabilidade (atualizada) | [8.4 Matriz de rastreabilidade](../requisitos/8-requisitos.md#84-matriz-de-rastreabilidade-bidirecional) e [8.4.3 Síntese de cobertura](../requisitos/8-requisitos.md#843-sintese-de-cobertura) |
| Lista de requisitos funcionais (status atualizado) | [8.2 Requisitos funcionais](../requisitos/8-requisitos.md#82-lista-de-requisitos-funcionais-rfs), com a situação de cada requisito lida do quadro do projeto |
| Lista de requisitos não funcionais (status atualizado) | [8.3 Requisitos não funcionais](../requisitos/8-requisitos.md#83-lista-de-requisitos-nao-funcionais-rnfs), com as medições realizadas |
| Representação de requisitos (aplicação) | [Seção 5.1](../visao/5-engenharia-requisitos.md#51-atividades-e-tecnicas-de-er), com a finalidade de cada representação; [B1 — processo atual em BPMN](../requisitos/b1-bpmn-processo-atual.md); fichas das histórias na [seção 10.1](../requisitos/10-backlog.md#101-backlog-geral) |
| Verificação e validação de requisitos (estratégia e aplicação) | Estratégia na [seção 5.1](../visao/5-engenharia-requisitos.md#51-atividades-e-tecnicas-de-er) e na [seção 7.3](../visao/7-equipe-e-cliente.md#73-processo-de-validacao); aplicação na [seção 7.3.3](../visao/7-equipe-e-cliente.md#733-avaliacoes-realizadas-e-o-que-cada-uma-cobre) e na [seção 10.2.8](../requisitos/10-backlog.md#1028-validacao-com-o-instituto) |
| Organização e atualização de requisitos (estratégia e aplicação) | Estratégia na [seção 5.1](../visao/5-engenharia-requisitos.md#51-atividades-e-tecnicas-de-er); aplicação no [Histórico e evolução](../gestao/historico.md), nos [pontos em aberto da seção 8.6](../requisitos/8-requisitos.md#86-pontos-em-aberto-e-auditoria-de-lacunas) e no histórico de versões de cada página |
| DoR (definição e aplicação) | [9.1 Definition of Ready](../requisitos/9-dor-dod.md#91-definition-of-ready-dor) |
| DoD (definição e aplicação) | [9.2 Definition of Done](../requisitos/9-dor-dod.md#92-definition-of-done-dod) e a conferência em cada ficha de história do MVP, na [seção 10.1](../requisitos/10-backlog.md#101-backlog-geral) |
| Escopo do produto (atualizado) | [10.1 Backlog geral](../requisitos/10-backlog.md#101-backlog-geral), [10.2.4 Tabela consolidada](../requisitos/10-backlog.md#1024-tabela-consolidada) e o [quadro do projeto](https://github.com/orgs/mdsreq-fga-unb/projects/121) |
| MVP (status atualizado e entregue totalmente) | [10.2.6 MVP e incrementos](../requisitos/10-backlog.md#1026-mvp-e-incrementos) e [6.3 Alcance do MVP](../visao/6-cronograma.md#63-alcance-do-mvp-e-o-que-fica-fora) |
| Entrega do produto de software (disponível para uso) | Sistema em [cybersetor-web.netvitae.org](https://cybersetor-web.netvitae.org), com a API e o contrato em [cybersetor-api.netvitae.org/docs](https://cybersetor-api.netvitae.org/docs) ([ambientes do produto](../gestao/como-trabalhamos.md#ambientes-do-produto)); implantação e transferência na [seção 6.4](../visao/6-cronograma.md#64-estabilizacao-implantacao-e-transferencia) |
| Feedback final do cliente (gravação) | [Seção 3 desta página](#3-feedback-final-do-instituto) |
| Cronograma (evidências de execução) | [6.1 Calendário vigente](../visao/6-cronograma.md#61-calendario-vigente), [6.6 Marcos da disciplina](../visao/6-cronograma.md#66-marcos-da-disciplina) e as [sprints](../gestao/como-trabalhamos.md#sprints), com o plano e o resultado de cada uma |
| Site do projeto (GitHub Pages) | Este site, publicado a partir da branch `main`, com a tag da entrega |
| Vídeo de apresentação das entregas | [Seção 2 desta página](#2-apresentacao-da-unidade-4) |

---

## 5. Lições aprendidas

Registradas em [11. Lições aprendidas — Unidade 4](../licoes-aprendidas/unidade-4.md): contribuições para o aprendizado, dificuldades relatadas, pontos fortes da unidade, pontos de melhoria, tensões e contradições e o fechamento dos débitos da Unidade 3 (sujeito a eventual complemento após a Retrospectiva final da Sprint 6).
