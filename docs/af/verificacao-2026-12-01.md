# Reinicialização e revalidação — 01/12/2026

A aplicação da AF foi reconstruída e iniciada no projeto Docker Compose `dev_ops_af`, na branch local `codex/af-base`. O ambiente e as limitações da [verificação anterior](verificacao.md) continuam aplicáveis. As alterações permanecem locais, sem commit, push ou PR nesta sessão.

## Acesso ao ambiente

| Serviço | Endereço | Acesso local de demonstração |
|---|---|---|
| Interface AF | http://localhost:18082 | `professora` ou `colaborador`, senha `Af2026!` |
| Core | http://localhost:18080/actuator/health | Saúde HTTP; operações de negócio exigem sessão |
| Prometheus | http://localhost:19090/targets | Targets Core, AI e ML |
| Grafana | http://localhost:13002/d/af-servicos | `admin`, senha `af-local-grafana` |

A porta 8082 pertence ao ambiente anterior da AC2. Os testes desta execução usaram a AF na porta 18082. ML, AI, RabbitMQ, PostgreSQL e Ollama continuam internos à rede Compose. Ao final das verificações, os dez serviços persistentes estavam em execução, com healthchecks aprovados onde definidos. O job `ollama-init` terminou com código zero, reaproveitando os modelos persistidos.

## Verificações e resultados

| Área | Evidência observada |
|---|---|
| Inicialização | `docker compose up --build -d --wait --wait-timeout 600` aprovado; `-d` e `--wait` foram opções de automação da verificação. O comando de entrega permanece `docker compose up --build` |
| Core Java | `mvnw verify pmd:check`: 76 testes aprovados, sem falhas/erros, e PMD aprovado. Após a correção dos planos, os seis testes AF e PMD foram executados novamente e aprovados |
| AI Java | `verify`: dois testes aprovados; RAG autorizado e bloqueio de gravação no modo de leitura |
| Python | Quatro testes aprovados dentro da imagem ML; modelo real, contrato HTTP e confirmação/reentrega do worker |
| Aceitação HTTP | `scripts/af_acceptance.py`: 17 verificações aprovadas, zero falhas na execução final |
| Cadastros e gamificação | Aluno, curso, matrícula, conclusão, ranking, moedas e três badges; repetição da conclusão sem crédito duplicado; resgate idempotente e saldo insuficiente rejeitado |
| Identidade e autorização | Anônimo e senha incorreta rejeitados; colaborador bloqueado nas APIs administrativas; avaliações/documentos privados de outro usuário inacessíveis; logout invalida sessão |
| Avaliação e ML | Questionário sem gabarito, respostas incompletas rejeitadas, pontuação calculada no Core, classificação real e histórico persistido |
| Documentos | TXT privado e PDF institucional extraídos/indexados com embeddings reais; formato inválido rejeitado; colaborador não publica documento institucional; reindexação idempotente |
| Consentimento e auditoria | Escopo, propriedade e revogação conferidos; ações negadas auditadas. Orientação de leitura com tool calling real aprovada na primeira rodada de aceitação |
| RAG e plano | `scripts/af_ai_smoke.py` aprovado com serviços reais: fontes acessíveis ao usuário, documento privado isolado, plano salvo, três ferramentas chamadas e nomes/IDs confirmados no catálogo. Execução de geração levou 55,73 s |
| Interface | Login/logout dos dois papéis, formulário e classificação, restrição de menus, visibilidade documental, planos/auditoria, cursos, busca, ranking, moedas, badges e recompensas conferidos no navegador |
| Observabilidade | Targets `core`, `ai`, `ml` em `UP`; dashboard Grafana `af-servicos` e datasource Prometheus disponíveis |

O primeiro ensaio de aceitação detectou uma comparação excessivamente estrita entre timestamps de resgates: Java preservava nanossegundos e PostgreSQL, microssegundos. O ID, o débito e o histórico confirmaram a idempotência. A verificação foi ajustada para comparar os campos de negócio e aceitar essa diferença de precisão; a rodada final aprovou as 17 verificações.

## Correção identificada na validação

O texto gerado para um plano podia associar um nome incorreto a um ID de curso válido. O Core agora persiste uma lista de nomes e IDs obtidos do catálogo, rejeita IDs fracionários e mantém a justificativa do modelo separada. A tela apresenta os cursos confirmados como referência e deixa a justificativa em uma seção expansível. A integração real confirmou o conteúdo persistido; a tela foi conferida após reconstruir a imagem.

Isso valida a integridade da lista de cursos selecionados; não garante a qualidade pedagógica da recomendação nem a exatidão de todo o texto gerado.

## Recuperação de falhas

`scripts/af_resilience.py --include-ai` parou e reiniciou somente serviços do Compose da AF, restaurando-os após cada cenário:

- ML indisponível: classificação retornou 503 e um novo treinamento foi aceito.
- RabbitMQ indisponível: pedido ficou `QUEUED` e concluiu depois da recuperação, sem reenvio pelo usuário.
- AI indisponível: documento permaneceu salvo como `PENDING`; RAG retornou 503; após recuperação, a reindexação explícita concluiu como `INDEXED`.

Todas as seis condições registradas no relatório de resiliência foram aprovadas. Não há reindexação automática em segundo plano.

## Desempenho local

`scripts/af_load.py` usou 300 identidades distintas, cada uma com sessão e avaliação próprias. Foram três rajadas de 300 consultas concorrentes, atravessando Nginx, autenticação, Core, banco e FastAPI:

| Medida | Resultado |
|---|---|
| Usuários / concorrência | 300 / 300 |
| Requisições | 900 |
| p95 | **762,03 ms** |
| Erros | **0** |
| Critério p95 ≤ 2.000 ms | Atendido neste ensaio |

Os registros específicos da carga foram removidos ao final. O modelo estava aquecido e o cliente rodou no mesmo computador. Não é uma medição de carga sustentada, inicialização a frio ou capacidade de geração LLM simultânea.

## Escopo e limites

Os fluxos centrais foram conferidos com serviços reais e testes negativos; isso não comprova ausência de todos os defeitos. A aceitação deixou registros sintéticos identificados no banco local, visíveis no catálogo e nos históricos. Os dados demonstrativos anteriores foram preservados.

Jenkins remoto, GitHub Actions publicado e a suíte Cypress antiga da AC2 não foram executados nesta sessão. O frontend da AF foi validado pelo build e pelas interações no navegador. Não há afirmação de 100% de cobertura. Os dados ML são sintéticos, os textos do LLM podem conter erros e o ambiente local de um único host não comprova escalabilidade em produção.

A documentação C4 passou pela geração/conferência das 18 vistas SVG, suas fontes Mermaid e referências locais. A [galeria](c4/galeria.html) complementa os [quatro níveis](c4/README.md), com implantação separada.

## Ajuste posterior das fronteiras de domínio

Após a aprovação do [ADR-002](arquitetura-destino.md), foram aplicados três ajustes no Core atual, mantendo os endpoints e dados existentes:

- `AfLearningConsentService` passou a concentrar a política e a auditoria das ferramentas de Aprendizagem; `AfIdentity` continua responsável por autenticar a sessão.
- `AfStudyPlanService` passou a validar, autorizar, persistir e consultar os planos. `AfAgentService` não acessa mais tabelas; somente coordena chamadas. Leituras delegadas também aplicam a política no componente de Aprendizagem.
- Carteira e recompensas mantêm a transação local de débito/resgate. Foi acrescentado um teste que provoca falha ao gravar o resgate após o débito e verifica o rollback das moedas.

A seleção `AfSecurityAndWorkflowTest,GamificationTransactionTest,GamificationApiTest,ModuleBoundariesTest` aprovou **18 testes**, sem falhas/erros, além do PMD. Inclui o acesso direto aos componentes de Aprendizagem sem passar pelo adaptador do agente, isolamento dos planos, rejeição de consentimento revogado mesmo para uma repetição idempotente, concorrência de resgates e rollback após falha de persistência. A suíte completa anterior não foi repetida nesta etapa.

Core e frontend foram reconstruídos e reiniciados no Compose da AF. Os testes HTTP confirmaram gravação sem escopo negada, workflow de escrita negado, ausência de mutação, leitura autorizada, revogação, auditoria e logout. Os targets Core/ML/AI permaneceram em `UP` após a reconstrução.

A integração real de IA foi repetida após o ajuste: documento indexado, fontes autorizadas, isolamento privado, três chamadas de ferramentas, plano salvo em Aprendizagem e nomes/IDs conferidos no catálogo. A execução de geração levou **59,95 s**.

O C4 foi regenerado e conferido com os novos componentes e a separação entre implantação atual e destino aprovado. Essa etapa ainda não extrai os seis serviços em aplicações/bancos independentes; o ADR-002 registra o trabalho restante.
