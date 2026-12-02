# ADR-001 — Core modular com serviços de IA e ML

**Estado:** retrato da implementação atual; decisão de destino substituída pelo [ADR-002 — seis serviços](arquitetura-destino.md), aprovado em 01/12/2026. **Contexto:** extensão da AC1/AC2, equipe de três pessoas, exigência de Spring Boot/Spring AI/FastAPI e inicialização por `docker compose up --build`.

## Decisão

Manter cadastros e gamificação existentes no Core Spring Boot e acrescentar identidade, avaliação, consentimento, gestão documental e acompanhamento de treinamento. Separar classificação em FastAPI e RAG/agentes em outra aplicação Spring Boot com Spring AI. Executar treinamento em worker Python independente da inferência, com RabbitMQ e outbox no Core. Modelos locais Ollama, sem chave de API.

O Core ainda concentra os módulos de negócio, enquanto ML e IA têm processos separados. Essa execução é descrita como um Core modular com serviços especializados, uma arquitetura híbrida. Não equivale à decomposição em seis serviços aprovada no ADR-002. A contagem de containers não comprova autonomia de domínio ou de dados.

## Alternativas e consequências

| Alternativa | Benefício | Custo / razão da decisão |
|---|---|---|
| Monólito completo | Menor operação e transações locais | Acopla runtimes e escalabilidade da IA ao negócio; não segue a orientação adotada para AF |
| Um serviço por módulo anterior | Isolamento fino de cada domínio | Exigiria reescrever transações de moedas/conquistas/recompensas e operar mais serviços sem necessidade nesta extensão |
| Core + ML + AI Orchestrator + worker | Isola runtime, carga, treinamento e evolução da IA; reaproveita AC1/AC2 | Exige contratos, timeouts, identidade propagada, mensagens duplicadas e observabilidade distribuída |
| LLM em nuvem | Menos RAM e manutenção local | Chave, conectividade, custo e dependência externa na avaliação; usuário escolheu Ollama local |

## Persistência e escala

O Core possui `af_core`; o AI Orchestrator possui `af_ai` com pgvector. Credenciais distintas e `CONNECT` restrito impedem consultas cruzadas. Compartilhar o processo PostgreSQL reduz custo do laboratório, mas mantém um ponto de falha comum. Separar os hosts de banco é uma evolução possível sem alterar contratos HTTP.

O serviço ML mantém a árvore em memória e verifica a versão ativa. O treinamento escreve um artefato temporário e faz substituição atômica; o registro SQLite publica resultado do job e versão ativa na mesma transação. Inferência e worker compartilham volume no mesmo host. Para escalar em múltiplos hosts, substituir esse volume por armazenamento de objetos e registry de modelos, fazer rollout por versão e medir novamente latência.

Ollama usa um modelo de 1,5 bilhão de parâmetros e um embedding de 384 dimensões. A configuração de uma geração por vez limita uso de RAM; gerações podem formar fila. Isso não fornece capacidade irrestrita de RAG/agentes. Em crescimento, escalar inferência generativa separadamente, aplicar cotas/backpressure e medir qualidade/latência com dados representativos.

## Consistência e falhas

- Job e outbox são gravados juntos. Publicação confirmada pode ser repetida após crash; o consumidor trata job duplicado.
- Resultados têm versões e estados terminais. Evento atrasado `RUNNING` não reverte `SUCCEEDED`.
- Worker publica com confirmação antes do ACK. Após três falhas, publica `FAILED` e encaminha o pedido à DLQ.
- Avaliação permanece salva se a classificação falhar. Documento permanece salvo com indexação pendente se a IA estiver indisponível; o usuário pode reenviar a indexação.
- Cada upload é imutável e recebe novo UUID; não há edição in-place nem vínculo automático entre revisões documentais nesta entrega.
- A inicialização do Core não depende dos modelos generativos. O primeiro download pode demorar e requer internet.

## Segurança aplicada

Identidade deriva de sessão autenticada, não de `studentId` enviado pelo navegador. Senhas usam PBKDF2 com salt e tokens aleatórios são armazenados como hash com expiração. APIs AF filtram dados por proprietário; publicação de documento institucional e manutenção de treinamento são administrativas. APIs legadas com consulta de outros alunos são restritas ao administrador no perfil AF.

Recuperação vetorial filtra `ownerId` ou visibilidade pública antes de enviar contexto ao LLM. Fontes exibidas vêm dos registros recuperados. O conteúdo gerado pode ainda conter erros; a interface permite examinar os trechos e não transforma texto do modelo em autorização.

Ferramentas permitidas: consultar avaliações do usuário, listar cursos e salvar plano. `AfIdentity` autentica a sessão; `AfLearningConsentService`, pertencente a Aprendizagem, aplica consentimento explícito, escopos, validade e revogação. `AfStudyPlanService` revalida essa permissão antes de salvar ou retornar uma gravação idempotente, valida os cursos e persiste o plano. `AfAgentService` coordena as chamadas sem acessar tabelas. Documentos aplica sua própria propriedade/visibilidade. Esses componentes ainda executam no Core, preparando a extração prevista no ADR-002. Identidade, credenciais e consentimento são contexto confiável do serviço, não argumentos que o modelo escolhe. O limite de seis chamadas reduz loops.

Orientação usa tool calling do Spring AI. Para gravação, há uma escolha explícita adicional na interface (`savePlan`). Esse caminho executa um workflow limitado: ferramentas de consulta autorizadas, proposta estruturada pelo LLM e ferramenta de gravação validada no Core. A decisão de persistir vem do usuário e não da interpretação autônoma de um modelo pequeno. Durante a validação, o modelo de 1,5B consultava os dados, mas às vezes respondia com instruções de como salvar em vez de executar a ferramenta; o workflow elimina essa dependência para a mutação, sem simular a geração do plano.

O laboratório usa HTTP local e credenciais demonstrativas. Para exposição pública: TLS, segredos externos, identidades de serviço rotacionáveis, controle de tentativas de login, gestão de contas e política de retenção devem ser tratados antes da publicação.

## Rastreabilidade

Veja [documentação C4 completa — níveis 1 a 4](c4/README.md), [requisitos e execução](../../README.md), [responsabilidades](responsabilidades.md), [contratos](contratos.md) e [resultados observados](verificacao.md). A divisão de dois requisitos derivados por integrante não deve ser confundida com seis RFs originais numerados no PDF.
