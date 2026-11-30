# 11. Lições aprendidas — Unidade 4

| Data | Versão | Descrição | Autor |
|---|---|---|---|
| 26/11/2026 | 1.0 | Registro das lições aprendidas das Sprints 5 e 6 para a entrega da Unidade 4, cobrindo contribuições, dificuldades, pontos fortes, melhorias, tensões e endereçamento dos débitos da Unidade 3 | Rodrigo Henrique |
| 29/11/2026 | 1.1 | Organização explícita pelos seis tópicos de retrospectiva do Plano da Unidade 4 | Rodrigo Henrique |

Durante a Unidade 4 (Sprints 5 e 6), a equipe concentrou esforços na validação em uso com o Instituto Cultural e Social No Setor em ambiente de homologação, na remodelação estrutural decorrente desse retorno e no fechamento dos apontamentos metodológicos e de rastreabilidade herdados da Unidade 3.

## 1. Contribuições para o aprendizado

- **Validação em uso em vez de demonstração passiva ([12/11/2026](../gestao/atas/2026-11-12-validacao-instituto.md)):** permitir que as representantes do Instituto testassem a homologação previamente com contas de teste revelou divergências concretas de nomenclatura operacional, divisão de metas por equipe e falha de entrada em navegadores móveis antigos, demonstrando na prática o valor da validação em contexto real frente a entrevistas e pautas fechadas.
- **Triagem estruturada de solicitações pelo valor, esforço e DoR:** submeter as vinte observações de `12/11` (`S1` a `S20`) aos critérios de escopo, legislação (MROSC/LGPD) e Definition of Ready consolidou a habilidade da equipe em negociar prioridades sem perder foco no MVP nem aceitar requisitos incompatíveis com o recorte da disciplina.
- **Engenharia de software e verificação contínua acopladas aos requisitos:** transformar critérios de aceitação e requisitos não funcionais em suítes de testes unitários, de integração por perfil, acessibilidade e compatibilidade entre navegadores fortaleceu a rastreabilidade viva entre especificação e produto entregue.

## 2. Dificuldades relatadas

- **Descompasso entre a abstração inicial do catálogo e a rotina do cliente:** o sistema organizava o fluxo central por "instrumento" e "requisitos", ao passo que as equipes do Instituto orientam o trabalho pelo "projeto", pelo número do processo SEI em conjunto com o instrumento e por "meios de aferição".
- **Acesso móvel não detectado antes do uso em campo (`S20`):** em aparelhos com versões antigas de navegador móvel, o sistema permanecia em carregamento sem orientação útil ao usuário, restringindo a validação em celular durante a sessão de `12/11/2026`.
- **Sobrecarga no fechamento simultâneo de entregas e fila de revisões:** a exigência de duas aprovações por pull request na Sprint 5 somada às correções de código, medições de RNFs e ajustes documentais da Unidade 3 gerou gargalo de vazão na virada para a Sprint 6.
- **Dependência de retorno por área competente do Instituto:** até o fechamento da homologação, a validação formal das entregas administrativo-financeiras (relatório de execução, PDF e planilhas) e a agenda do encontro presencial final dependeram de disponibilidade externa do cliente.

## 3. Pontos fortes da unidade

- **Conferência automatizada cruzada da documentação (`hooks/` e `pytest`):** a suíte de testes e scripts de validação em modo estrito garantiu consistência bidirecional entre a [seção 8](../requisitos/8-requisitos.md), as fichas e matrizes da [seção 10](../requisitos/10-backlog.md) e a linha do tempo de decisões sem regressões entre revisões paralelas.
- **Cobertura multi-camada e prevenção de regressões na reta final:** testes ponta a ponta de autorização/regras na API, regressão visual em três navegadores até `1920 px`, medições de desempenho (`RNF12` e `RNF13`), integridade documental (`RNF08`), checagens de acessibilidade (`RNF15`) e diagnóstico preventivo de navegador móvel sem suporte sustentaram ajustes rápidos com segurança.
- **Cooperação entre papéis e separação limpa de branches:** a atuação articulada de PO interno, Scrum Master e equipe nas três linhas independentes de integração (`docs-homologacao`, `api-develop` e `web-develop`) preservou histórico limpo, revisão independente e estabilidade da homologação.

## 4. Pontos de melhoria

| Ponto de melhoria | Situação observada | Encaminhamento adotado ou planejado |
| :--- | :--- | :--- |
| **Ajuste do modelo de linguagem e entrada no front-end** | Nomenclatura de "instrumento/requisitos" e agrupamento distante do uso diário (`S1`, `S3`–`S7`). | Proposta e execução da remodelação centrada em projeto e meios de aferição na Sprint 6, mantendo explícitos os pontos provisórios (`🔧`) na [seção 8.6](../requisitos/8-requisitos.md#86-pontos-em-aberto-e-auditoria-de-lacunas). |
| **Compatibilidade e acessibilidade em dispositivos móveis** | Ausência de aviso em navegadores móveis antigos (`S20`) e necessidade de fechar medições `RNF15`/`RNF16`. | Aviso imediato de navegador sem suporte e carregamento lento integrados no front-end, acompanhados de suíte de acessibilidade e regressão visual nos três navegadores suportados. |
| **Vazão do fluxo de revisão sem perder independência** | Acúmulo de PRs curtos aguardando duas aprovações durante a Sprint 5. | Ajuste formal da regra na Sprint 6 para uma aprovação por pull request por integrante independente, mantendo bloqueio contra auto-merge e pedido explícito em pontos críticos. |
| **Transparência contínua do andamento e da DoD** | Necessidade de ligar histórias ao andamento real e demonstrar evidências de conclusão história a história. | Conferência objetiva da DoD registrada em cada ficha do MVP na [seção 10.1](../requisitos/10-backlog.md#101-backlog-geral), rastreamento direto para as páginas de gestão, aba de ferramentas utilizadas e quadro público de acompanhamento. |

## 5. Tensões e contradições

- **Abrangência das solicitações de `12/11` vs. viabilidade e estabilidade do MVP:** atender imediatamente todas as vinte demandas trazidas no uso real quebraria o prazo do semestre e o foco da entrega. A equipe resolveu a tensão priorizando apenas os ajustes estruturais ligados ao fluxo essencial do MVP e ao acesso móvel, mantendo pedidos externos (guarda de notas fiscais e fornecedores) ou dependentes de nova definição fora desta versão.
- **Flexibilidade operacional desejada pelo cliente vs. proteção de dados (LGPD / `RNF05`):** solicitações por perguntas abertas livres no formulário público e visibilidade ampliada entre perfis exigiram limites explícitos contra coleta de dados sensíveis sem finalidade legal e contra exposição indevida de registros de menores e participantes.
- **Velocidade de entrega na reta final vs. rigor determinístico e revisão humana:** diante do prazo curto até `01/12/2026`, manteve-se inegociável a execução completa das checagens automatizadas (`pytest`, `mkdocs build --strict`, `pnpm verify`) e a revisão por outro integrante antes de qualquer integração.

## 6. Débitos da Unidade 3

Os débitos e apontamentos identificados na avaliação da Unidade 3 foram endereçados ao longo da Sprint 6 nas seguintes frentes:

1. **Processo de ER e rastreabilidade:** explicitação da árvore de rastreabilidade na [seção 8.4](../requisitos/8-requisitos.md), remoção de redundâncias na `8.4.3`, quadro contínuo de transformação das decisões de ER (de `08/09` a `12/11/2026`) na `8.6` e direcionamento dos links de acompanhamento das histórias diretamente para as páginas de andamento na gestão.
2. **Listas de RFs/RNFs, Backlog, DoR e DoD:** delimitação objetiva das dependências parciais (`10.1`) e alcance do MVP (`10.2.6`), ligação explícita da DoR (`9.1`) aos registros das Sprints 4 e 5 e conferência detalhada da Definition of Done nas dezessete fichas do MVP (`10.1`) com distinção entre código, homologação, critérios pós-MVP, RNFs e validações pendentes por área.
3. **Representação, V&V, organização e ferramentas:** relação explícita das representações às decisões (`5.1`), distinção de objeto e alcance por sessão nas avaliações (`7.3.3` e `10.2.8`), fotografia histórica de `17/11/2026` na Unidade 3 com mapa único de fontes vigentes e criação da aba dedicada às ferramentas utilizadas e ao uso responsável de IA.
4. **Processo de ESW, cronograma e apresentação da Unidade 4:** registro de evidências objetivas das práticas ScrumXP (`4.1`), resultados por sprint e análise de viabilidade (`6.1.1`), exposição do acompanhamento das tarefas na Sprint 6 e roteiro da apresentação final guiado pelas histórias do MVP e seus critérios na [entrega da Unidade 4](../entregas/unidade-4.md).
