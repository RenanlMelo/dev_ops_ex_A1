# Vistas dinâmicas — fluxos implementados

[Índice C4](README.md) · [Código dos componentes](04-codigo.md) · [Contratos](../contratos.md)

Estes diagramas complementam C4 1–4. As chamadas do navegador passam pelo Nginx; essa passagem é abreviada para destacar as decisões de negócio. Cada requisição protegida ao Core passa por autenticação, inclusive as ferramentas chamadas pelo serviço de IA. Respostas de geração são propostas do modelo, sujeitas às validações e limitações descritas no ADR.

## A. Avaliação e classificação

```mermaid
sequenceDiagram
    actor U as Colaborador
    participant WEB as Frontend via Nginx
    participant CORE as Core
    participant DB as af_core
    participant ML as ML API
    participant REG as Registry e modelos

    U->>WEB: Responde ao questionário
    WEB->>CORE: POST /af/assessments com respostas e Bearer
    CORE->>DB: Valida sessão e identifica proprietário
    CORE->>CORE: Valida alternativas e calcula os três scores
    CORE->>DB: Persiste avaliação própria
    CORE-->>WEB: id e scores
    U->>WEB: Solicita classificação
    WEB->>CORE: POST /af/assessments/id/classification
    CORE->>DB: Consulta avaliação por id e owner_id
    CORE->>ML: POST /classifications com scores, schemaVersion e chave
    alt ML disponível
        ML->>REG: Consulta versão ativa e carrega se mudou
        ML->>ML: Predição com modelo em memória
        ML-->>CORE: level, confidence, modelVersion e synthetic
        CORE->>DB: Salva resultado da classificação
        CORE-->>WEB: Resultado real do modelo
    else ML indisponível ou timeout
        CORE-->>WEB: HTTP 503, avaliação continua salva
    end
```

`GET /af/assessments/{id}/classification` usa a mesma autorização/inferência sem persistir o resultado. Essa é a rota usada no ensaio de carga, com modelo aquecido.

## B. Documento e recomendação RAG

```mermaid
sequenceDiagram
    actor U as Usuário
    participant WEB as Frontend via Nginx
    participant CORE as Core
    participant DB as af_core
    participant AI as AI Orchestrator
    participant OLL as Ollama
    participant VEC as af_ai e pgvector

    U->>WEB: Envia TXT/PDF e visibilidade
    WEB->>CORE: POST /af/documents multipart autenticado
    CORE->>CORE: Valida tamanho/formato/permissão e extrai texto
    CORE->>DB: Persiste texto e metadados com status PENDING
    CORE->>AI: POST /documents com identidade e texto autorizados
    AI->>AI: Divide texto e gera IDs estáveis de chunks
    AI->>OLL: Embeddings dos chunks via all-minilm
    OLL-->>AI: Vetores
    AI->>VEC: Grava chunks, vetores e metadados de acesso
    AI-->>CORE: Indexação concluída
    CORE->>DB: Atualiza status para INDEXED
    CORE-->>WEB: Documento indexado

    U->>WEB: Pergunta sobre capacitação
    WEB->>CORE: POST /af/recommendations
    CORE->>DB: Obtém avaliações próprias
    CORE->>CORE: Obtém catálogo pelo contrato CourseCatalog
    CORE->>AI: Pergunta, ownerId, avaliações e catálogo
    AI->>OLL: Embedding da pergunta
    OLL-->>AI: Vetor da consulta
    AI->>VEC: Busca topK com filtro PUBLIC ou ownerId
    VEC-->>AI: Trechos autorizados
    alt Há trechos autorizados recuperados
        AI->>OLL: Gera proposta com contexto e catálogo
        OLL-->>AI: Answer e courseIds
        AI->>AI: Filtra IDs do catálogo e monta fontes recuperadas
        AI-->>CORE: Resposta, cursos e fontes
    else Nenhum trecho autorizado recuperado
        AI-->>CORE: Insuficiência de evidência e fontes vazias
    end
    CORE-->>WEB: Resposta com fontes consultáveis
```

Se a indexação ficar indisponível, o Core conserva o documento com status `PENDING`; o proprietário pode chamar `POST /af/documents/{id}/index`. A visibilidade é imutável no registro enviado nesta versão. O índice não é uma autorização alternativa ao Core: o proprietário é determinado no servidor e o filtro é aplicado antes do chat.

## C. Consentimento, orientação e plano

```mermaid
sequenceDiagram
    actor U as Colaborador
    participant WEB as Frontend via Nginx
    participant CORE as Core
    participant DB as af_core
    participant AI as GuidanceService e LearnerTools
    participant OLL as Ollama via Spring AI

    U->>WEB: Escolhe escopos e autoriza ferramentas
    WEB->>CORE: POST /af/agent-consents
    CORE->>DB: Salva consentimento próprio com validade de 30 min
    CORE-->>WEB: consentId e expiresAt
    U->>WEB: Escolhe criar e salvar plano
    WEB->>CORE: POST /af/guidance com savePlan=true
    CORE->>DB: Valida consentimento e todos os escopos necessários
    CORE->>AI: Contexto confiável, requestId e pedido
    loop Ler avaliações e catálogo
        AI->>CORE: POST /af/tools/tool com sessão, consentId e requestId
        CORE->>DB: Revalida consentimento e registra ação
        CORE-->>AI: Dados autorizados
    end
    AI->>OLL: Gera Plan estruturado a partir dos dados
    OLL-->>AI: courseIds e description
    AI->>CORE: POST /af/tools/create_plan
    CORE->>DB: Revalida identidade, consentimento e escopo
    alt Consentimento válido
        CORE->>CORE: Valida cursos no catálogo
        CORE->>DB: Salva/reutiliza plano por owner_id e request_id e audita
        CORE-->>AI: Plano persistido
        AI-->>CORE: planSaved=true e contagem de chamadas
    else Consentimento revogado, expirado ou fora do escopo
        CORE->>DB: Registra ação negada
        CORE-->>AI: HTTP 403, não grava plano
        AI-->>CORE: planSaved=false
    end
    CORE-->>WEB: Resultado, interface recarrega planos e auditoria
```

No modo `savePlan=false`, `GuidanceService` usa tool calling Spring AI para orientação com consultas. `LearnerTools.plan` impede gravação nesse modo. O token delegado nunca é incluído no prompt nem oferecido como parâmetro que o modelo possa escolher.

Revogação é uma operação explícita `DELETE /af/agent-consents/{id}`. Cada chamada posterior ao Core observa o estado atual do consentimento; uma leitura autorizada anterior não autoriza automaticamente a gravação posterior.

## D. Treinamento assíncrono

```mermaid
sequenceDiagram
    actor U as Administrador
    participant WEB as Frontend via Nginx
    participant CORE as Core
    participant DB as af_core
    participant PUB as AfMessaging
    participant MQ as RabbitMQ
    participant WORKER as Training Worker
    participant REG as Registry SQLite e artefatos

    U->>WEB: Solicita treinamento
    WEB->>CORE: POST /af/training-jobs
    CORE->>CORE: Exige ADMIN
    CORE->>DB: Transação: grava job QUEUED e evento na outbox
    DB-->>CORE: Commit da transação local
    CORE-->>WEB: HTTP 202 com id do job

    loop Enquanto evento estiver pendente
        PUB->>DB: Lê outbox pendente
        PUB->>MQ: Publica pedido persistente
        alt Broker confirma e não retorna a mensagem
            MQ-->>PUB: Publisher confirm
            PUB->>DB: Marca evento entregue
        else Broker indisponível ou falha de publicação
            PUB->>DB: Mantém pendência para próxima tentativa
        end
    end

    MQ->>WORKER: Entrega pedido com jobId
    WORKER->>MQ: Publica RUNNING versão 1
    MQ->>CORE: Entrega evento de andamento
    CORE->>DB: Atualiza se versão é maior e estado não é terminal
    WORKER->>REG: Consulta resultado idempotente do job
    WORKER->>WORKER: Treina e avalia se ainda não existe resultado
    WORKER->>REG: Persiste artefato e registra resultado e versão ativa em transação
    WORKER->>MQ: Publica SUCCEEDED versão 2 com modelo e métricas
    MQ-->>WORKER: Confirma publicação do resultado
    WORKER->>MQ: ACK do pedido original
    MQ->>CORE: Entrega resultado
    CORE->>DB: Aplica resultado sem regredir estado terminal
    WEB->>CORE: GET /af/training-jobs/id
    CORE-->>WEB: Estado e métricas persistidos
```

Se o treino falhar, o worker publica o pedido na fila de retry, com TTL de cinco segundos. Depois de três falhas efetivas de treino, publica `FAILED` e encaminha o pedido à DLQ. Falha de transporte ao publicar o resultado conserva o pedido sem ACK; uma nova entrega reutiliza o resultado do treino registrado. Na próxima classificação, a ML API observa a versão ativa no registry, sem depender de reinício.

O publisher da outbox pode repetir a publicação após um crash entre confirmação e marcação no banco. A deduplicação por job no registry e a atualização monotônica de resultados no Core tratam esse cenário. Os [contratos](../contratos.md) detalham nomes de filas, versões e payloads.
