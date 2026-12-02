# C4 — nível 4: código

[Índice C4](README.md) · [Anterior: componentes](03-componentes.md) · [Complemento: fluxos](05-fluxos.md)

Cada vista amplia **um componente do nível 3** com classes, records, interfaces, módulos e funções existentes. A borda delimita o componente em foco; elementos cinza são colaboradores fora dessa implementação. As [vistas de apresentação por componente](apresentacao/c4.md) mantêm a separação entre coordenação, planos, consentimento, treinamento e ferramentas.

As imagens são geradas das fontes Mermaid. Os métodos de negócio Java exibem tipos dos parâmetros relevantes; tipos genéricos extensos são abreviados na legenda: `Map` significa `Map<String, Object>` e `List` sem argumento significa `List<Map<String, Object>>`. Contratos de biblioteca e funções Python/JavaScript continuam resumidos. `+` indica público, `-` privado, `~` acesso de pacote e `#` protegido. Os métodos de pacote conferidos permanecem com `~`; a documentação não altera sua visibilidade no código.

## 4.1 Core — coordenação do agente e colaboradores

![C4 — Código, vista 1](assets/c4-codigo-1.svg)

[Abrir SVG em tamanho original](assets/c4-codigo-1.svg) · [Fonte Mermaid](source/c4-codigo-1.mmd)

O componente em foco é **Coordenação do agente**, implementado por `AfAgentService`. Avaliação, planos, consentimento, catálogo e persistência são componentes colaboradores do Core, não classes internas desse componente. As relações descrevem o que o chamador solicita ao destino.

Ampliações próprias: [coordenação](apresentacao/c4.md#coordenação-do-agente), [planos](apresentacao/c4.md#planos-de-aprendizagem) e [consentimento e auditoria](apresentacao/c4.md#consentimento-e-auditoria).

`User` é `AfIdentity.User`. O gabarito permanece em `AfLearningService`, e a consulta de avaliação exige `id` e `owner_id`. O filtro vincula o usuário autenticado à requisição. `AfAgentService.tool` valida a credencial do serviço e encaminha a operação, sem acessar tabelas. `AfLearningService.delegatedRead` e `AfStudyPlanService.create` aplicam `AfLearningConsentService.execute` no proprietário do recurso: consentimento, proprietário, prazo, escopo e auditoria. A gravação valida cursos e usa a restrição única `(owner_id, request_id)` para idempotência. Uma repetição também precisa de consentimento ainda válido.

IDs devem ser inteiros e existir no catálogo. O conteúdo salvo inclui os IDs e os nomes oficiais dos cursos consultados pelo Core. A interface mostra essa lista como referência, separada da justificativa textual do modelo. Planos antigos sem os nomes persistidos consultam o catálogo atual para resolver seus IDs.

As tabelas AF são acessadas via JDBC em `AfStore`; não existem classes JPA `AssessmentEntity`, `ConsentEntity` ou `StudyPlanEntity` nesta implementação. Os módulos anteriores mantêm suas entidades/repositories JPA.

Fontes: [AfSecurityFilter](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfSecurityFilter.java), [AfIdentity](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfIdentity.java), [AfLearningService](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfLearningService.java), [AfAgentService](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfAgentService.java), [AfGateways](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfGateways.java), [AfStore](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfStore.java), [CourseCatalog](../../../backend/src/main/java/com/example/devopsac1/curso/api/CourseCatalog.java).

Autorização e planos: [AfLearningConsentService](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfLearningConsentService.java) · [AfStudyPlanService](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfStudyPlanService.java).

## 4.2 Core — publicação da outbox e resultados

![C4 — Código, vista 2](assets/c4-codigo-2.svg)

[Abrir SVG em tamanho original](assets/c4-codigo-2.svg) · [Fonte Mermaid](source/c4-codigo-2.mmd)

O foco desta vista é **Mensageria de treinamento**, implementada por `AfMessaging`. [Pedidos e resultados de treinamento](apresentacao/c4.md#pedidos-e-resultados-de-treinamento) amplia separadamente `AfTrainingService`; gravar o pedido e publicar a mensagem são responsabilidades distintas.

`create` e `result` de `AfTrainingService` usam `@Transactional`. `AfMessaging.publish` é agendado a cada três segundos por padrão e lê até vinte pendências. Marca `af_outbox.delivered=true` somente após confirmação positiva e ausência de retorno por falha de roteamento. O método listener `result(Message)` decodifica JSON e chama `AfTrainingService.result(Map)`.

O resultado é aplicado por atualização SQL condicional: a versão recebida precisa ser maior e o job não pode estar terminal. Isso impede regressão por eventos duplicados ou fora de ordem. Não há afirmação de exactly-once no RabbitMQ.

Fontes: [AfController](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfController.java), [AfTrainingService](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfTrainingService.java), [AfMessaging](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfMessaging.java).

## 4.3 AI Orchestrator — indexação e RAG

![C4 — Código, vista 3](assets/c4-codigo-3.svg)

[Abrir SVG em tamanho original](assets/c4-codigo-3.svg) · [Fonte Mermaid](source/c4-codigo-3.mmd)


`InputDocument`, `Request` e `Answer` são records internos de `RagService`. O catálogo é representado pelo record interno `Course(id, name)`.

`index` cria chunks de até 800 caracteres, com avanço de 650 caracteres e identificadores determinísticos por documento/chunk, e usa `VectorStore.add`. A geração dos embeddings é executada pelo adapter Spring AI/Ollama; não é um cálculo simulado no Core.

`recommend` usa `topK=4`, limiar de similaridade 0,15 e filtro `visibility == 'PUBLIC'` ou `ownerId` igual ao UUID do usuário autenticado. Sem contexto recuperado, retorna insuficiência de evidência sem chamar o chat. Com contexto, gera `Answer`, limita a três IDs válidos do catálogo e monta as fontes a partir dos `Document` recuperados, não do texto inventado pelo modelo.

Fonte: [RagService.java](../../../services/ai-orchestrator/src/main/java/com/example/af/ai/RagService.java).

## 4.4 AI Orchestrator — orientação e plano autorizado

![C4 — Código, vista 4](assets/c4-codigo-4.svg)

[Abrir SVG em tamanho original](assets/c4-codigo-4.svg) · [Fonte Mermaid](source/c4-codigo-4.mmd)


Os records e `LearnerTools` são tipos internos de `GuidanceService`. O contexto contém credenciais delegadas; não entra como texto de prompt nem como argumento escolhido pelo modelo.

A fronteira desta vista amplia **Orientação e propostas**, com `GuidanceService`, `Request` e `Plan`. `LearnerTools` representa o componente **Ferramentas** do C3, mesmo sendo declarado como classe Java interna; sua implementação tem [vista própria](apresentacao/c4.md#ferramentas-autorizadas-do-agente).

| Método Java | Alias `@Tool` | Endpoint do Core |
|---|---|---|
| `assessments()` | `read_assessments` | `/af/tools/read_assessments` |
| `courses()` | `list_courses` | `/af/tools/list_courses` |
| `plan(courseIds, description)` | `create_plan` | `/af/tools/create_plan` |

Sem `savePlan`, o fluxo usa `.tools(tools)` para orientação e bloqueia a ferramenta de gravação. Com `savePlan`, o workflow chama leituras autorizadas, gera `Plan` com `.entity(Plan.class)` e invoca `plan`. `saved` só é marcado após resposta HTTP bem-sucedida do Core. O adaptador limita a seis invocações HTTP por contexto; o Core revalida cada uma.

Fonte: [GuidanceService.java](../../../services/ai-orchestrator/src/main/java/com/example/af/ai/GuidanceService.java).

## 4.5 ML API, worker e engine compartilhado

O diagrama usa `<<module>>` para arquivos Python e lista suas funções. `app_py`, `worker_py` e `engine_py` são identificadores de desenho, **não classes Python criadas no projeto**.

![C4 — Código, vista 5](assets/c4-codigo-5.svg)

[Abrir SVG em tamanho original](assets/c4-codigo-5.svg) · [Fonte Mermaid](source/c4-codigo-5.mmd)


| Função / trecho | Comportamento implementado |
|---|---|
| `app.authorized` | Compara chave de serviço antes da classificação |
| `Scores` / `Classification` | Validam versão 1, atributos obrigatórios finitos em 0–100 e rejeitam campos extras |
| `engine.initialize` | Inicializa o registry e treina `bootstrap-v1` se ainda não há modelo ativo |
| `engine.train` | Adquire lock de arquivo, verifica job já concluído, cria 2.400 exemplos sintéticos e separa 25% para holdout |
| `DecisionTreeClassifier.fit` | Treina árvore com profundidade máxima 9 e folha mínima 5; calcula acurácia e macro-F1 no holdout |
| Persistência em `train` | Escreve joblib temporário, aplica `os.replace` e grava resultado do job/versão ativa na mesma transação SQLite |
| `engine.current` | Consulta o registry e só recarrega o artefato se a versão mudou |
| `engine.classify` | Usa `predict` e `predict_proba`; retorna nível, confiança, versão e indicação de dados sintéticos |
| `worker.consume` | Valida pedido, publica `RUNNING`, treina e publica `SUCCEEDED` antes do ACK; falha de treino usa retry/DLQ |
| Publicação de resultado | Falha de transporte após treino não vira falha de treino: a mensagem fica sem ACK para redelivery e reutilização do resultado |

Os mesmos módulos estão disponíveis nas imagens ML API e worker, mas os dois containers executam comandos/processos diferentes. Não há chamada HTTP de treinamento da ML API pelo worker.

Fontes: [app.py](../../../services/ml/app.py), [worker.py](../../../services/ml/worker.py), [engine.py](../../../services/ml/engine.py), [Dockerfile ML](../../../services/ml/Dockerfile).

## 4.6 Frontend — funções e componentes Vue

![C4 — Código, vista 6](assets/c4-codigo-6.svg)

[Abrir SVG em tamanho original](assets/c4-codigo-6.svg) · [Fonte Mermaid](source/c4-codigo-6.mmd)


O alias `LegacyApp` em `AfApp.vue` aponta para `App.vue`; não existe um arquivo `LegacyApp.vue`. `App.vue` renderiza `GamificationPanel.vue`. Esses componentes reutilizam o mesmo cliente HTTP com Bearer. A interface pode restringir botões/seções por papel, mas o Core aplica a autorização de cada operação.

Fontes: [main.js](../../../frontend/src/main.js), [AfApp.vue](../../../frontend/src/AfApp.vue), [api.js](../../../frontend/src/api.js), [App.vue](../../../frontend/src/App.vue), [GamificationPanel.vue](../../../frontend/src/GamificationPanel.vue).

## Conferência com o código

Esta é uma documentação manual das dependências e dos pontos críticos, não uma engenharia reversa exaustiva. Os [testes de limites de módulos](../../../backend/src/test/java/com/example/devopsac1/architecture/ModuleBoundariesTest.java), [testes AF](../../../backend/src/test/java/com/example/devopsac1/af/internal/AfSecurityAndWorkflowTest.java), [testes de IA](../../../services/ai-orchestrator/src/test/java/com/example/af/ai) e [testes Python](../../../services/ml/test_ml.py) apoiam os comportamentos documentados. Mudanças nesses elementos devem atualizar a vista correspondente.
