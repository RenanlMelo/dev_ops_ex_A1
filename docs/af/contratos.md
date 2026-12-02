# Contratos implementados — AF

O navegador chama `/api`, encaminhado pelo Nginx ao Core. Nas rotas abaixo, omite-se esse prefixo. Autenticação usa `Authorization: Bearer <token>`. O usuário e o proprietário são determinados no servidor; IDs de outro usuário não concedem acesso.

Identidade autentica a sessão. A política de Aprendizagem (`AfLearningConsentService`) autoriza cada ferramenta sobre avaliações/catálogo/planos; `AfStudyPlanService` valida e persiste o plano. `AfAgentService` somente coordena a integração. Documentos aplica sua própria propriedade e visibilidade. As rotas públicas permanecem compatíveis nesta etapa; a [extração dos seis serviços](arquitetura-destino.md) ainda não foi concluída.

## HTTP do Core

| Método / rota | Corpo ou observação |
|---|---|
| POST `/af/login` | `{ "username": "professora", "password": "Af2026!" }`; retorna token e user |
| POST `/af/logout` | Invalida sessão atual |
| GET `/af/me` | Identidade e papel da sessão |
| GET `/af/courses` | Catálogo reutilizado do módulo de cursos |
| GET `/af/questionnaires/current` | Lista de `{id, competence, text, options}`; sem gabarito |
| POST `/af/assessments` | `{ "answers": {"java-1":0,"java-2":1,"sql-1":2,"sql-2":0,"devops-1":1,"devops-2":2} }`; índices começam em zero |
| GET `/af/assessments` | Até 100 avaliações do próprio usuário, mais recentes primeiro |
| POST `/af/assessments/{id}/classification` | Classifica e persiste resultado/versionamento |
| GET `/af/assessments/{id}/classification` | Classificação sem escrita, usada também no teste de carga |
| GET `/af/documents` | Documentos próprios e institucionais públicos |
| POST `/af/documents` | Multipart `title`, `visibility` (`PRIVATE` / `PUBLIC`) e `file` TXT/PDF; somente admin publica documento institucional |
| POST `/af/documents/{id}/index` | Proprietário reenvia documento pendente; chunks têm IDs estáveis |
| POST `/af/recommendations` | `{ "question": "Quais cursos a política recomenda?" }`; retorna `answer`, `courseIds`, `sources` |
| POST `/af/agent-consents` | `{ "scopes": ["read_assessments","list_courses","create_plan"] }`; retorna id e validade de 30 min |
| DELETE `/af/agent-consents/{id}` | Revoga concessão própria |
| POST `/af/guidance` | `{ "consentId": "uuid", "question": "Consulte e salve um plano...", "savePlan": true }`; retorna resposta e número de chamadas. `savePlan` ausente/false habilita apenas orientação |
| GET `/af/study-plans` | Planos do próprio usuário; `content` contém JSON com `courseIds`, `courses: [{id,name}]` confirmados no catálogo e `description` gerada pelo modelo |
| GET `/af/audit` | Até 100 chamadas permitidas/negadas do próprio usuário |
| POST `/af/training-jobs` | Admin: responde **202**, `{ "id": "uuid", "status": "QUEUED" }` após transação local |
| GET `/af/training-jobs` | Pedidos do administrador autenticado |
| GET `/af/training-jobs/{id}` | Estado, resultado, métricas e versão; filtra proprietário |

Erros AF retornam `{ "message": "..." }` com 400/401/403/404/503 conforme validação, identidade, permissão, existência ou indisponibilidade. Arquivos acima do limite são rejeitados pela camada HTTP. Não se retorna resultado simulado quando o ML/LLM falha.

## Core → FastAPI

`POST /classifications`, autenticado com `X-AF-Service-Key`, sem nome ou identificação pessoal:

```json
{ "schemaVersion": 1, "scores": { "java": 50, "sql": 100, "devops": 0 } }
```

Resposta: `level`, `modelVersion`, `confidence`, `datasetVersion` e `synthetic`. Os três atributos são obrigatórios, finitos e limitados a 0–100. Modelo inicial é treinado automaticamente na inicialização do serviço. O Core mantém a avaliação mesmo se o classificador ficar indisponível.

## Core ↔ AI Orchestrator

- `POST /documents`: `id`, `ownerId`, `title`, `visibility`, `text`; serviço de IA divide e indexa o conteúdo.
- `POST /recommendations`: `ownerId`, `question`, `courses`, `assessments`. O proprietário é enviado pelo Core autenticado. Recuperação aplica filtro público/proprietário. `sources` contém `documentId`, `title`, `chunk`, `excerpt` de registros realmente recuperados.
- `POST /guidance`: `authorization`, `consentId`, `requestId`, `question`, `savePlan`. A credencial delegada só fica no contexto do serviço; não é incluída no prompt nem nos argumentos disponíveis ao modelo. Orientação usa tool calling Spring AI; salvar usa um workflow limitado: lê avaliações/catálogo autorizados, gera proposta estruturada com o modelo e chama a ferramenta de gravação. O modelo não decide autorizar a mutação.
- Ferramentas chamam `POST /af/tools/{tool}` no Core com `Authorization`, `X-AF-Service-Key`, `X-Consent-Id`, `X-Request-Id`. `create_plan` recebe `courseIds` e `description`. Identidade, escopo, validade e revogação são verificados novamente em cada chamada. O Core rejeita IDs fracionários ou inexistentes e persiste os nomes oficiais selecionados em `courses`. A interface usa essa lista como referência; a justificativa gerada fica separada e pode conter imprecisões. Planos anteriores sem `courses` resolvem os IDs pelo catálogo atual.

AI e ML não possuem portas publicadas no host. O Core não consulta diretamente tabelas do banco de vetores; AI não consulta tabelas do Core. O segredo compartilhado é adequado ao laboratório interno; produção requer gestão/rotação de identidades de serviço e TLS.

## RabbitMQ

Exchange direto durável: `af.training`.

| Routing key | Fila | Uso |
|---|---|---|
| `request` | `af.training.requests` | Pedido de treinamento |
| `retry` | `af.training.retry` | TTL de 5 segundos e retorno à fila de pedidos |
| `result` | `af.training.results` | Eventos de andamento/conclusão |
| `dead` | `af.training.dead` | Pedidos inválidos ou tentativas esgotadas |

Pedido: `{eventId, jobId, schemaVersion:1, datasetVersion:"synthetic-v1"}`. Não inclui dados pessoais. Worker publica `{eventId, jobId, status, version}`: `RUNNING` versão 1; `SUCCEEDED` ou `FAILED` versão 2. Conclusão inclui modelo, origem sintética, tamanhos do treino/holdout e métricas; falha inclui mensagem operacional sem dados sensíveis.

Mensagens persistentes, confirmação de publicação e ACK manual. Job + outbox são atômicos no Core. Falha após confirmação e antes da marcação da outbox pode gerar duplicação. O registry do worker deduplica por job; eventos usam UUID determinístico; atualização do Core só aceita versão maior e nunca reverte estado terminal. Não há promessa de exactly-once no transporte.
