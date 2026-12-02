# ADR-002 — Seis serviços com propriedade de dados por domínio

**Estado:** arquitetura de destino aprovada pelo responsável pelo projeto em 01/12/2026; extração física ainda pendente. Substitui a decisão de manter todas as funcionalidades de negócio no Core do [ADR-001](README.md). O [C4 da implementação atual](c4/README.md) continua descrevendo os processos realmente executáveis.

## Fronteiras aprovadas

| Serviço | Responsabilidade | Dados de sua propriedade | Tecnologia prevista |
|---|---|---|---|
| Aprendizagem | Perfil do aluno, cursos, matrículas, avaliações, histórico e planos; consentimento para ferramentas sobre esses recursos | Alunos, catálogo, matrículas, avaliações, planos, consentimentos e auditoria de suas ferramentas | Spring Boot |
| Gamificação | Pontuação, ranking, badges, carteira e recompensas | Projeção dos participantes/conclusões, pontos, conquistas, lançamentos de moedas e resgates | Spring Boot |
| Documentos | Upload, extração, conteúdo original, visibilidade e acompanhamento da indexação | Documento, proprietário, conteúdo, visibilidade e estado da indexação | Spring Boot / PDFBox |
| ML | Classificação, solicitação/acompanhamento de treino, versionamento e métricas | Jobs, eventos pendentes/resultados, versões e artefatos de modelos | FastAPI / scikit-learn; worker Python da mesma capacidade |
| Assistente de IA | Indexação derivada, recuperação RAG, recomendações e coordenação do agente | Chunks, embeddings e metadados derivados necessários ao filtro de acesso | Spring Boot / Spring AI / pgvector / Ollama |
| Identidade | Contas, autenticação, sessões e papéis | Contas, credenciais e sessões | Spring Boot |

O worker é uma unidade de execução separada do serviço ML, com o mesmo domínio e seus dados. O frontend e a infraestrutura não entram na contagem dos seis serviços. Dois requisitos por integrante continuam sendo a divisão de trabalho; não exigem dois serviços por pessoa.

## Três ajustes obrigatórios

### 1. Autorizar no proprietário do recurso

Identidade comprova quem está chamando. Aprendizagem decide se uma ferramenta pode ler avaliações ou salvar planos, conferindo proprietário, escopo, validade e revogação em cada execução. Documentos decide quem pode publicar, listar ou reindexar conteúdo. O assistente não cria permissões nem usa a identidade escolhida pelo modelo.

Na implementação atual, essas responsabilidades estão em `AfLearningConsentService`, `AfLearningService`, `AfStudyPlanService` e `AfDocumentService`. Os métodos de recurso também aplicam a política quando chamados sem passar pelo adaptador do agente. Login e logout continuam em `AfIdentity`.

### 2. Manter o plano em Aprendizagem

Assistente de IA devolve uma proposta de IDs e justificativa. Com a escolha explícita `savePlan=true`, solicita a ferramenta de gravação de Aprendizagem com a identidade e o consentimento delegados. `AfStudyPlanService` autoriza, valida IDs inteiros e existentes, resolve nomes oficiais e persiste com idempotência por proprietário/requisição. Consulta de planos filtra o proprietário.

O índice vetorial pertence ao assistente; o plano persistido pertence a Aprendizagem. A ausência de falha na geração ou uma frase do modelo dizendo que salvou não comprova persistência.

### 3. Preservar carteira e recompensas juntas

Gamificação mantém débito de moedas e criação do resgate na mesma transação local. Falha de gravação do resgate precisa desfazer o débito. Solicitações repetidas não geram novos débitos e resgates concorrentes não podem deixar saldo negativo.

`RewardService.redeem` e `WalletService.debitOnce` já compartilham a transação. A extração futura deve mover carteira, recompensas, pontos, ranking, conquistas e os locks/projeções necessários em conjunto. O lock atual na tabela de aluno não pode virar uma chamada remota mantendo uma falsa transação distribuída: Gamificação precisará de um lock local de participante/carteira.

## Integração prevista

Esta figura representa o destino aprovado, ainda não o Compose atual. As setas indicam chamadas ou publicação/consumo por dependentes; as respostas REST são implícitas.

```mermaid
flowchart TB
    UI["Frontend Web"]
    ID["Identidade<br/>Contas e sessões"]
    L["Aprendizagem<br/>Cursos, avaliações, planos e consentimentos"]
    G["Gamificação<br/>Pontos, carteira e recompensas"]
    D["Documentos<br/>Conteúdo e visibilidade"]
    M["ML<br/>Classificação, jobs e worker"]
    A["Assistente de IA<br/>RAG, índice e agente"]
    MQ["RabbitMQ<br/>Eventos duráveis"]
    O["Ollama<br/>Geração e embeddings"]
    UI -->|"Login e sessão · REST"| ID
    UI -->|"Cursos, avaliações e planos · REST"| L
    UI -->|"Progresso e resgates · REST"| G
    UI -->|"Upload e documentos · REST"| D
    UI -->|"Treinamento e acompanhamento · REST"| M
    L -->|"Scores sem dados pessoais · REST"| M
    L -->|"Recomendação ou orientação · REST"| A
    A -->|"Ferramentas reautorizadas · REST"| L
    D -->|"Texto e metadados autorizados · REST"| A
    A -->|"Geração e embeddings · HTTP"| O
    L -.->|"Publica conclusão · AMQP"| MQ
    G -.->|"Consome conclusão · AMQP"| MQ
    M -.->|"Publica e consome treino/resultados · AMQP"| MQ
```

Conclusões serão publicadas após persistência via outbox transacional. Gamificação terá consumidor idempotente por matrícula/conclusão e projeção local suficiente para seu ranking, sem consultar tabelas de Aprendizagem. A confirmação de conclusão não dependerá de Gamificação disponível; pontos e moedas poderão aparecer após processamento do evento. Alterações nessa regra precisam de contrato próprio de correção/estorno.

A autenticação entre serviços precisará de um contrato verificável de identidade e revogação. Não se confiará em `ownerId` fornecido pelo navegador. O mecanismo atual de sessão local não será apresentado como uma solução distribuída já concluída.

## Propriedade da persistência

Cada serviço terá banco/usuário próprios, sem consultas cruzadas, joins entre bancos ou chaves estrangeiras de um serviço para outro. O mesmo servidor PostgreSQL pode hospedar vários bancos no laboratório. O índice do assistente é derivado do conteúdo de Documentos e preserva filtros de acesso; mudanças futuras de visibilidade/exclusão exigirão atualização idempotente do índice.

Não compartilhar entidades JPA ou repositories entre aplicações extraídas. Contratos HTTP/eventos poderão ter documentação e esquemas versionados no monorepo, mantendo os builds dos serviços independentes.

## Organização e extração incremental

O repositório continua único. As novas aplicações terão pastas e Dockerfiles próprios, com Compose na raiz. Os nomes abaixo são destinos de extração, não pastas já implementadas:

```text
services/
  learning/          # extração de Aprendizagem do backend atual
  gamification/     # carteira e recompensas migram juntas
  documents/        # conteúdo e autorização documental
  identity/         # contas e sessões
  ml/               # já contém inferência, engine e worker
  ai-orchestrator/  # já contém RAG e agente
```

1. Aplicar as fronteiras de autorização e planos dentro do código atual; manter a transação de resgate. **Implementado nesta etapa.**
2. Extrair Identidade e Documentos com armazenamento próprio, propagação confiável de identidade e migração dos dados existentes.
3. Extrair Gamificação com projeção/lock local, outbox de conclusão em Aprendizagem e consumidor idempotente.
4. Mover os jobs/outbox/consulta de treinamento para o domínio ML. O Core atual ainda contém esse acompanhamento.
5. Finalizar Aprendizagem como aplicação própria, retirar rotas/tabelas antigas após migração conferida e atualizar Compose, observabilidade, CI e C4 para a implantação extraída.

Cada extração precisa preservar os dados existentes, executar por `docker compose up --build` e passar pelos fluxos de negócio afetados antes de a documentação mudar seu estado para implementada. Nenhuma mudança de nomenclatura de pasta ou quantidade de containers substitui essas verificações.

## Referências da decisão

[Microsoft — identificar fronteiras de microsserviços](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/microservice-boundaries) e [estilo arquitetural de microsserviços](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/microservices): domínio coeso, dados privados, consistência e implantação independente orientam a decomposição.
