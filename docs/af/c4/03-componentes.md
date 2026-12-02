# C4 — nível 3: componentes

[Índice C4](README.md) · [Anterior: containers](02-containers.md) · [Próximo: código](04-codigo.md)

**Vista:** C3. **Público:** desenvolvimento e arquitetura. **Estado:** implementado, revisão 01/12/2026.

Cada vista amplia um container, com um foco funcional explícito. Os elementos azuis estão dentro do zoom; os cinza são suas dependências de contexto. Nome, tecnologia, responsabilidade e relações estão em cada diagrama. Componentes da mesma aplicação se comunicam em processo, salvo protocolo de rede explicitamente indicado.

## 3.1 Frontend Web

![3.1 Frontend Web](assets/c3-frontend.svg)

[Abrir SVG em tamanho original](assets/c3-frontend.svg) · [Fonte Mermaid](source/c3-frontend.mmd)

A SPA contém a área AF, a área de cursos anterior, o painel de gamificação e o cliente HTTP. O token fica no estado da sessão do navegador; a autorização efetiva está no Core. `LegacyApp` é um alias de importação de `App.vue`, não um arquivo separado.

**Código:** [AfApp.vue](../../../frontend/src/AfApp.vue) · [App.vue](../../../frontend/src/App.vue) · [GamificationPanel.vue](../../../frontend/src/GamificationPanel.vue) · [api.js](../../../frontend/src/api.js)

## 3.2 Core — avaliação e consentimento

![3.2 Core — avaliação e consentimento](assets/c3-core-aprendizado.svg)

[Abrir SVG em tamanho original](assets/c3-core-aprendizado.svg) · [Fonte Mermaid](source/c3-core-aprendizado.mmd)

Esta vista foca avaliação, classificação e orientação autorizada. Identidade vem do filtro/sessão; `AfLearningConsentService` aplica a autorização de Aprendizagem. `AfLearningService` revalida leituras delegadas, e `AfStudyPlanService` autoriza e persiste os planos. `AfAgentService` apenas coordena e encaminha operações, sem acessar tabelas. O catálogo usa contrato Java público e a persistência AF usa JDBC. São componentes do Core atual, ainda não aplicações extraídas.

**Código:** [Pacote AF](../../../backend/src/main/java/com/example/devopsac1/af/internal) · [CourseCatalog](../../../backend/src/main/java/com/example/devopsac1/curso/api/CourseCatalog.java)

## 3.3 Core — documentos e treinamento

![3.3 Core — documentos e treinamento](assets/c3-core-documentos-treino.svg)

[Abrir SVG em tamanho original](assets/c3-core-documentos-treino.svg) · [Fonte Mermaid](source/c3-core-documentos-treino.mmd)

PDFBox no Core extrai texto de PDF. O documento textual e o status ficam salvos mesmo se a indexação falhar. Criação de job e outbox ocorre em transação local; o publisher só confirma entrega depois do broker. O listener aplica estados monotônicos.

**Código:** [AfDocumentService](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfDocumentService.java) · [AfTrainingService](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfTrainingService.java) · [AfMessaging](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfMessaging.java)

## 3.4 Core — módulos AC1/AC2

![3.4 Core — módulos AC1/AC2](assets/c3-core-legado.svg)

[Abrir SVG em tamanho original](assets/c3-core-legado.svg) · [Fonte Mermaid](source/c3-core-legado.mmd)

Os módulos compartilham o processo do Core, usam contratos Java públicos e mantêm seus próprios repositories JPA. Não há repository genérico compartilhado nem REST/RabbitMQ entre esses módulos. A vista seleciona as entradas de conclusão e resgate; os demais endpoints administrativos continuam implementados.

Carteira e recompensas permanecem no mesmo domínio de Gamificação. Débito e registro do resgate compartilham a transação local; a extração aprovada preservará essa fronteira e substituirá o lock atual no aluno por um lock/projeção local de Gamificação.

**Código:** [EnrollmentService](../../../backend/src/main/java/com/example/devopsac1/matricula/internal/EnrollmentService.java) · [AchievementService](../../../backend/src/main/java/com/example/devopsac1/conquista/internal/AchievementService.java) · [WalletService](../../../backend/src/main/java/com/example/devopsac1/carteira/internal/WalletService.java) · [RankingService](../../../backend/src/main/java/com/example/devopsac1/ranking/internal/RankingService.java) · [RewardService](../../../backend/src/main/java/com/example/devopsac1/recompensa/internal/RewardService.java)

## 3.5 AI Orchestrator — RAG

![3.5 AI Orchestrator — RAG](assets/c3-ai-rag.svg)

[Abrir SVG em tamanho original](assets/c3-ai-rag.svg) · [Fonte Mermaid](source/c3-ai-rag.mmd)

O serviço recebe texto já extraído, divide em chunks e usa os adapters Spring AI para embeddings e pgvector. O filtro público/proprietário é aplicado antes do chat. As fontes vêm do contexto recuperado e os IDs de cursos são conferidos contra o catálogo. Os adapters são bibliotecas configuradas, não outros serviços de rede.

**Código:** [RagService](../../../services/ai-orchestrator/src/main/java/com/example/af/ai/RagService.java) · [Configuração Spring AI](../../../services/ai-orchestrator/src/main/resources/application.properties)

## 3.6 AI Orchestrator — orientação

![3.6 AI Orchestrator — orientação](assets/c3-ai-orientacao.svg)

[Abrir SVG em tamanho original](assets/c3-ai-orientacao.svg) · [Fonte Mermaid](source/c3-ai-orientacao.mmd)

Orientação usa tool calling para consultas. Salvar exige `savePlan=true`, além do consentimento: o workflow lê dados autorizados, gera proposta estruturada e invoca a ferramenta de gravação. O modelo não escolhe a identidade do usuário nem concede permissões.

**Código:** [GuidanceService](../../../services/ai-orchestrator/src/main/java/com/example/af/ai/GuidanceService.java) · [Autenticação de serviço](../../../services/ai-orchestrator/src/main/java/com/example/af/ai/ServiceAuthentication.java)

## 3.7 ML API

![3.7 ML API](assets/c3-ml.svg)

[Abrir SVG em tamanho original](assets/c3-ml.svg) · [Fonte Mermaid](source/c3-ml.mmd)

A entrada FastAPI reúne autorização de serviço e validação Pydantic. O runtime observa a versão ativa e mantém o modelo em memória. O lifespan cria um modelo sintético inicial quando necessário. Telemetria expõe o histograma de latência.

**Código:** [app.py](../../../services/ml/app.py) · [engine.py](../../../services/ml/engine.py)

## 3.8 Training Worker

![3.8 Training Worker](assets/c3-worker.svg)

[Abrir SVG em tamanho original](assets/c3-worker.svg) · [Fonte Mermaid](source/c3-worker.mmd)

O processo mantém conexão AMQP, confirma publicação antes de ACK e controla retries/DLQ. O treinamento compartilha código com o runtime, mas roda em processo separado. O registry deduplica por job e publica resultado e versão ativa na mesma transação SQLite.

**Código:** [worker.py](../../../services/ml/worker.py) · [engine.py](../../../services/ml/engine.py)

## Componentes de terceiros

O código interno de PostgreSQL, RabbitMQ, Ollama, Nginx, Prometheus e Grafana é fornecido por terceiros. Sua integração é descrita no [nível 2](02-containers.md) e na [implantação](06-implantacao.md), com fontes de configuração no repositório.
