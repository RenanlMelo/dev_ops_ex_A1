# C4 — nível 2: containers

[Índice C4](README.md) · [Anterior: contexto](01-contexto.md) · [Próximo: componentes](03-componentes.md) · [Implantação local](06-implantacao.md)

**Vista:** C2. **Escopo:** aplicações e armazenamentos da FORMA. **Público:** arquitetura, desenvolvimento e operação. **Estado:** implementado, revisão 01/12/2026.

Container C4 é uma aplicação ou armazenamento. A SPA executa no navegador; seu bundle e o proxy são entregues pelo serviço Docker `frontend`. Endereços, processos físicos, volumes e inicialização são apresentados na vista de implantação, sem alterar a decomposição lógica.

## 2.1 Visão funcional

![C2 — Containers da FORMA, visão funcional](assets/c2-funcional.svg)

[Abrir SVG em tamanho original](assets/c2-funcional.svg) · [Fonte Mermaid](source/c2-funcional.mmd)

As setas estáticas seguem **cliente/dependente → dependência**. Assim, Core e worker apontam para RabbitMQ ao publicar ou consumir. A entrega de mensagens pelo broker é mostrada nas [sequências de execução](05-fluxos.md), que têm outra finalidade.

| Container | Responsabilidade e limite |
|---|---|
| Frontend Web | Experiência do usuário e estado de apresentação; não decide autorização |
| Web Server | Entrega arquivos e encaminha `/api`; não executa regras de negócio |
| Core | Negócio, identidade, propriedade, consentimento, documentos, planos e jobs; mantém os módulos AC1/AC2 |
| ML API | Inferência do modelo ativo, sem executar o treinamento solicitado pelo usuário |
| AI Orchestrator | Indexação, RAG e orientação; ferramentas voltam ao Core para autorização |
| Training Worker | Treino, métricas de holdout, versionamento e resultado idempotente |
| Broker de treinamento | Mensageria persistente de pedidos/resultados, retry e DLQ |
| Inferência local | Chat e embeddings via Ollama, sem chave de provedor em nuvem |
| Dados de negócio | Banco `af_core`, incluindo outbox e módulos anteriores |
| Índice documental | Banco `af_ai` com pgvector, chunks e metadados de acesso |
| Registry e artefatos de ML | Resultado de jobs e versão ativa em SQLite; modelos joblib |

Core não consulta o índice vetorial diretamente. AI Orchestrator não acessa tabelas do Core: usa HTTP para as ferramentas. ML API e worker compartilham o registry e os artefatos no ambiente local; esse acoplamento de implantação e seus limites constam no ADR.

## 2.2 Visão de observabilidade

![C2 — Containers de observabilidade](assets/c2-observabilidade.svg)

[Abrir SVG em tamanho original](assets/c2-observabilidade.svg) · [Fonte Mermaid](source/c2-observabilidade.mmd)

Prometheus coleta os jobs `core`, `ai` e `ml` a cada dez segundos. Grafana consulta Prometheus. PostgreSQL, RabbitMQ e worker não têm exporters configurados; não são apresentados como targets coletados. O andamento do treino é acompanhado pelos registros do Core e pela interface.

## Fontes de implementação

[Compose](../../../docker-compose.yml) · [Nginx](../../../frontend/nginx.conf) · [API Core](../../../backend/src/main/java/com/example/devopsac1/af/internal/AfController.java) · [IA](../../../services/ai-orchestrator/src/main/java/com/example/af/ai/AiController.java) · [ML](../../../services/ml/app.py) · [Worker](../../../services/ml/worker.py) · [Scrape](../../../prometheus/af.yml)
