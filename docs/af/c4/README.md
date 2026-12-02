# C4 — arquitetura implementada da FORMA

Esta documentação descreve a versão local da AF, conferida em **01/12/2026** contra o código e o [Docker Compose](../../../docker-compose.yml). Os níveis usam a mesma fronteira de sistema e os mesmos nomes; cada nível aprofunda o anterior.

A [arquitetura de destino com seis serviços](../arquitetura-destino.md) foi aprovada separadamente. O Core ainda não foi extraído; os diagramas desta seção mostram os processos atuais e os novos componentes de autorização/planos de Aprendizagem dentro dele.

**Versão visual principal:** [C4 completo no estilo A — Apresentação](apresentacao/README.md), com [galeria navegável](apresentacao/galeria.html), [C1](apresentacao/c1.md), [C2](apresentacao/c2.md), [C3](apresentacao/c3.md) e [C4](apresentacao/c4.md). As 35 vistas dividem o conteúdo por responsabilidade e cobrem os elementos e relações do modelo de referência. As páginas abaixo preservam a explicação técnica detalhada.

## Navegação pelos quatro níveis

| Nível | Pergunta respondida | Diagramas e conteúdo |
|---|---|---|
| [1 — Contexto](01-contexto.md) | Quem utiliza o sistema e para quê? | Colaborador e administrador usando a mesma FORMA; operação técnica detalhada na observabilidade do nível 2 |
| [2 — Containers](02-containers.md) | Quais aplicações e armazenamentos formam o sistema? | Frontend no navegador, Nginx, Core, ML API, AI Orchestrator, worker, bancos, RabbitMQ, Ollama e observabilidade |
| [3 — Componentes](03-componentes.md) | Como cada aplicação está organizada internamente? | Frontend; módulos anteriores e componentes AF do Core; IA; ML API e worker |
| [4 — Código](04-codigo.md) | Quais classes, interfaces, funções e métodos implementam os componentes críticos? | UML de autorização/avaliação, outbox, RAG e orientação; módulos/funções Python; código Vue |

[Abra a galeria de diagramas](galeria.html) para navegar pelas 18 vistas, ajustar o zoom e abrir cada SVG ou fonte Mermaid. Os SVGs têm texto selecionável, título, escopo, revisão e legenda; podem ser ampliados sem perder resolução.

[Compare três variações visuais dos níveis 1 a 4](variacoes/comparar.html). As alternativas de apresentação, camadas e recorte por fluxo usam menos elementos por vista; os limites e as diferenças estão no [guia de variações](variacoes/README.md).

[Fluxos de execução](05-fluxos.md) complementa os quatro níveis com sequências de classificação, RAG, orientação/plano e treinamento. [Implantação local](06-implantacao.md) mostra processos, portas e volumes do Docker Compose. São vistas adicionais, não níveis 5 e 6 do C4.

## Como ler

- **Nível 1:** atores e sistema; sem bibliotecas, endpoints ou bancos internos.
- **Nível 2:** aplicações e armazenamentos; relações identificam o uso e a tecnologia de comunicação.
- **Nível 3:** um container por vista. Elementos fora de sua fronteira são dependências desse container.
- **Nível 4:** um componente do C3 em foco, delimitado por uma borda. Classes, records, módulos e funções de sua implementação ficam em azul; contratos de outros componentes e bibliotecas ficam em cinza, fora dessa fronteira. Diagramas não pretendem reproduzir todos os getters, DTOs ou classes de infraestrutura.

Elipses indicam pessoas ou papéis; retângulos, sistemas, aplicações ou componentes conforme o rótulo; cilindros, armazenamento. Nas vistas estáticas, a seta vai do cliente/dependente para a dependência e descreve seu uso. Tracejado nas relações identifica AMQP; na borda, o limite do escopo. Respostas HTTP são implícitas. As sequências mostram mensagens e retornos em ordem temporal. Em UML, associação e dependência mostram colaboração entre elementos, não tráfego de rede.

Azul identifica o elemento em foco e cinza identifica dependências fora daquele zoom. Cinza não significa outra empresa. Tipos e responsabilidades aparecem por escrito: as cores são uma escolha visual deste projeto, sem significado obrigatório no C4. O operador representa quem acompanha o ambiente; não é um terceiro papel de autorização da aplicação.

**Container C4 é uma aplicação ou armazenamento, não necessariamente um container Docker.** A SPA Vue executa no navegador; seu bundle e o proxy são servidos pelo único container Docker `frontend`. Os bancos `af_core` e `af_ai` são armazenamentos distintos dentro do mesmo processo PostgreSQL. SQLite é um arquivo embutido no volume de modelos, não um servidor adicional.

## Decisões refletidas nos diagramas

1. O Core continua responsável pelo negócio e contém os módulos de cursos, alunos, matrículas e gamificação da AC1/AC2. Esses módulos se comunicam em processo por contratos Java.
2. ML API e AI Orchestrator são aplicações separadas do Core, com APIs de rede. O worker tem processo separado da inferência, embora use a mesma imagem Python.
3. Cadastro, avaliação e consultas interativas usam REST. Treinamento usa outbox e mensagens RabbitMQ com entrega pelo menos uma vez e tratamento de duplicação.
4. Somente o Core decide identidade, propriedade e permissões de negócio. O serviço de IA consulta ferramentas pelo Core, com consentimento e credencial delegada.
5. IA generativa e embeddings são locais, via Ollama. Não há dependência de uma API de LLM em nuvem.
6. Persistência de negócio, índice vetorial e modelos têm responsabilidades separadas. Compartilhar infraestrutura física reduz o custo do laboratório e limita escala/isolamento entre hosts.

## Rastreabilidade

| Funcionalidade | Container principal | Componentes / código de referência |
|---|---|---|
| Cadastros, cursos e gamificação — RF01 reutilizada | Core | Módulos `aluno`, `curso`, `matricula`, `ranking`, `conquista`, `carteira`, `recompensa` |
| Avaliação e classificação — AF01 / AF05 / RF02 | Core e ML API | `AfLearningService`, `AfGateways`, `app.py`, `engine.py` |
| Documentos e recomendações — AF03 / AF06 / RF03 | Core e AI Orchestrator | `AfDocumentService`, `RagService`, `VectorStore` |
| Consentimento, planos e orientação — AF02 / AF06 / RF04 | Core e AI Orchestrator | `AfLearningConsentService`, `AfStudyPlanService`, `AfAgentService`, `GuidanceService`, `LearnerTools` |
| Solicitação e acompanhamento de treinamento — AF04 / AF05 / RF05 | Core e Training Worker | `AfTrainingService`, `AfMessaging`, `worker.py`, `engine.train` |

A divisão em AF01–AF06 é a divisão de funcionalidades derivadas já descrita no [README principal](../../../README.md#requisitos-e-divisão-da-equipe), não uma renumeração dos RFs originais.

## Limites da fotografia atual

O Compose local está em execução; Core, ML e AI estão sendo coletados pelo Prometheus. O job `ollama-init` conclui e encerra após preparar os modelos. Jenkins e GitHub Actions são mecanismos de CI preparados no repositório e não fazem parte dos processos de execução mostrados aqui. Kubernetes, gateway de descoberta, armazenamento de objetos, autenticação externa e serviços separados para cada módulo legado não estão presentes nesta implementação.

[ADR e trade-offs](../README.md) · [Contratos HTTP e eventos](../contratos.md) · [Verificação executada](../verificacao.md) · [Responsabilidades](../responsabilidades.md)

## Fontes e reprodução

O catálogo [tools/model.mjs](tools/model.mjs) mantém identidades, tipos, tecnologias, responsabilidades, relações e referências ao código usados nos níveis 1–3 e na implantação. Os seis diagramas de código têm fontes autorais em [source](source). O modelo é mantido explicitamente e conferido contra o código; não há descoberta automática da arquitetura.

Para reproduzir os SVGs e a galeria, com Node.js disponível:

```powershell
cd docs/af/c4/tools
npm ci
npm run build
npm run check
```

São dependências exclusivas da documentação. A execução da aplicação continua usando apenas `docker compose up --build`. O comando `check` valida referências aos arquivos do projeto, relações, sintaxe Mermaid e igualdade dos artefatos gerados com suas fontes.

## Referência da notação

Estrutura baseada no modelo C4: [contexto](https://c4model.com/diagrams/system-context), [containers](https://c4model.com/diagrams/container), [componentes](https://c4model.com/diagrams/component) e [código](https://c4model.com/diagrams/code). [Referências e critérios aplicados](07-referencias.md) registra as fontes oficiais e os exemplos públicos de Structurizr, Spotify e Microsoft que orientaram a revisão.
