# Roteiro de apresentação da FORMA para a AF

**Projeto:** FORMA — Plataforma de Capacitação e Desenvolvimento. **Data:** 01/12/2026. **Duração planejada:** 20 minutos, incluindo demonstrações e navegação.

| Integrante | RA | Responsabilidade na apresentação |
|---|---|---|
| Renan Lara Melo | 235268 | Tech lead; avaliação de competências, identidade, consentimento e planos de Aprendizagem |
| Kevin Suzuki Scavassin | 235185 | Documentos, acompanhamento de treinamento, outbox e mensageria |
| Roberto Dutra Fernandes Filho | 235789 | Classificação ML, treinamento do modelo, RAG e agente Spring AI |

As falas abaixo seguem a sequência obrigatória de a até i. As indicações de tela e preparação não são para leitura no vídeo. Cada integrante deve explicar o código e as decisões correspondentes ao trabalho que efetivamente realizou.

## Preparação da gravação

Manter os três integrantes com câmera aberta durante toda a gravação, inclusive enquanto outra pessoa compartilha a tela. Ensaiar com cronômetro: os intervalos incluem as ações na aplicação, e não apenas a leitura das falas. A leitura em ritmo próximo de 130 palavras por minuto ocupa cerca de 13 a 14 minutos; reservar o restante para demonstrações, navegação e transições. Publicar o vídeo de 20 minutos no YouTube como não listado.

Antes de gravar, iniciar o projeto com `docker compose up --build`, aguardar o carregamento dos modelos e abrir as páginas indicadas abaixo. O download inicial e um build completo não cabem no tempo reservado à demonstração; mostrar o comando e os serviços em execução.

- [README principal em visualização renderizada](../../README.md), com os quatro níveis C4 e seus links. Para gravar pelo GitHub, publicar previamente a versão correspondente do código e da documentação.
- Aplicação em http://localhost:18082, com `professora` / `Af2026!`.
- Prometheus em http://localhost:19090/targets e Grafana em http://localhost:13002/d/af-servicos, com `admin` / `af-local-grafana`.
- [Política fictícia para o upload](exemplo-politica.txt), identificada como exemplo acadêmico.
- Editor com os arquivos indicados na seção d, sem precisar procurar nomes durante a gravação.

**Estado técnico usado neste roteiro:** há Core modular, ML API, AI Orchestrator e worker em execução. A divisão em seis serviços está aprovada, mas sua extração ainda não terminou. O Nginx faz a entrada/proxy da interface; não há Spring Cloud Gateway. O código tem contratos e separação modular, porém ainda contém dependências diretas de Spring/JPA/JDBC e não constitui uma implementação integral de arquitetura hexagonal ou Clean. As falas dos itens e, f e h explicitam esses limites. Se a implementação evoluir antes da gravação, atualizar essas falas e o C4 a partir do código final.

## Distribuição dos vinte minutos

| Intervalo | Item obrigatório | Apresentadores |
|---|---|---|
| 00:00–00:45 | a — Equipe, nome e data | Todos |
| 00:45–02:15 | b — Problema e requisitos | Todos, aproximadamente 30 s cada |
| 02:15–05:15 | c — C4 diretamente pelo README | Renan, Kevin e Roberto |
| 05:15–12:15 | d — Serviços, módulos, código e demonstração | 2 min 20 s por integrante |
| 12:15–14:00 | e — Microsserviços e gateway | Kevin |
| 14:00–15:45 | f — Arquitetura hexagonal e sua aplicação | Renan |
| 15:45–18:00 | g — Comunicação síncrona e assíncrona | Roberto e Kevin |
| 18:00–19:15 | h — Limitações | Roberto e Renan |
| 19:15–20:00 | i — Considerações finais | Todos |

## a Apresentação da equipe

**00:00–00:45. Tela:** título do projeto e nomes/RAs, com as três câmeras visíveis.

**Renan:**

> Olá! Eu sou Renan Lara Melo, RA 235268, e atuo como tech lead da equipe. Apresentamos a FORMA, Plataforma de Capacitação e Desenvolvimento, uma extensão do projeto realizado na AC1 e na AC2. Esta apresentação é de primeiro de dezembro de 2026.

**Kevin:**

> Eu sou Kevin Suzuki Scavassin, RA 235185. Minha parte nesta apresentação trata da gestão documental e do acompanhamento do treinamento com mensageria.

**Roberto:**

> Eu sou Roberto Dutra Fernandes Filho, RA 235789. Vou apresentar a classificação por machine learning, as recomendações com documentos e a orientação com agentes de inteligência artificial.

## b Problema e requisitos


**00:45–02:15. Tela:** [requisitos e divisão da equipe no README](../../README.md#requisitos-e-divisão-da-equipe).

**Renan:**

> A aplicação anterior já oferecia cursos, matrículas e gamificação. O problema da AF é ajudar o colaborador a entender suas competências e decidir o que estudar. Acrescentamos uma avaliação com pontuação calculada no servidor, histórico individual e acesso autenticado. Quando o agente consulta informações ou solicita um plano, a aplicação verifica o consentimento e registra as ações.

**Kevin:**

> Para fundamentar as recomendações, a plataforma recebe documentos institucionais ou privados em TXT e PDF. Também permite solicitar e acompanhar o treinamento do classificador. O pedido precisa continuar registrado mesmo durante uma indisponibilidade do ML. Minha divisão reúne a gestão desses documentos e o fluxo assíncrono de solicitação, publicação e acompanhamento do treinamento.

**Roberto:**

> A parte de IA reúne um classificador real de competências, recuperação de documentos para recomendações com fontes e um agente que consulta ferramentas autorizadas. Os requisitos de qualidade incluem classificação em até dois segundos para 95% das requisições no cenário de 300 usuários, isolamento dos dados e evolução independente dos serviços. A aplicação deve iniciar pelo comando Docker exigido, sem chave de API externa.

**Ação de tela:** apontar as duas entregas atribuídas a cada integrante. AF01 a AF06 são funcionalidades derivadas; o PDF original agrupa parte delas em RFs mais amplos. Não apresentar essa divisão como seis RFs originalmente numerados no PDF.

## c Arquitetura C4 diretamente pelo README

**02:15–05:15. Tela:** manter a documentação renderizada, partindo do [README](../../README.md#arquitetura-c4--níveis-1-a-4). Abrir as páginas pelos links; não substituir essa parte por slides.

### Nível 1 com Renan

**02:15–03:00. Abrir:** [contexto no estilo A](c4/apresentacao/c1.md).

> No primeiro nível mostramos uma única plataforma FORMA e seus dois papéis de negócio. O colaborador avalia competências, consulta recomendações e autoriza ferramentas. O administrador utiliza a mesma aplicação com permissões adicionais de gestão. As pessoas desenhadas não representam interfaces separadas. A operação técnica aparece na observabilidade do nível 2. Aqui mostramos os objetivos e a fronteira do sistema.

### Nível 2 com Kevin

**03:00–03:45. Abrir:** [containers no estilo A](c4/apresentacao/c2.md), começando por Aplicações e caminhos principais.

> O segundo nível mostra as aplicações e os armazenamentos. Temos a interface Vue, o Nginx, o Core Spring Boot, a API ML em FastAPI, o orquestrador Spring AI e o worker. RabbitMQ transporta o treinamento; PostgreSQL guarda o negócio e o índice vetorial em bancos separados; Ollama executa os modelos locais. Este é o estado em execução. A extração dos seis serviços de negócio está documentada como evolução aprovada.

### Nível 3 com Roberto

**03:45–04:30. Abrir:** [componentes no estilo A](c4/apresentacao/c3.md), principalmente as vistas de RAG e orientação.

> No terceiro nível ampliamos uma aplicação por vez. No orquestrador de IA, a API recebe os pedidos, o RagService recupera contexto autorizado e o GuidanceService coordena a orientação. Os adaptadores Spring AI conversam com o banco vetorial e o Ollama. No Core, os componentes de Aprendizagem continuam responsáveis pela autorização e pela persistência dos planos. Os rótulos distinguem componentes internos de chamadas de rede.

### Nível 4 com Roberto

**04:30–05:15. Abrir:** [código no estilo A](c4/apresentacao/c4.md#indexação-e-recuperação-com-fontes), vista de Indexação e recuperação com fontes. Mostrar uma vista com calma; as demais ficam disponíveis pelos links da página.

> No quarto nível ampliamos um componente identificado no terceiro nível. Na vista de RAG, RagService e seus records ficam dentro da fronteira azul. VectorStore e ChatClient são contratos externos a esse componente e aparecem em cinza. As setas indicam as solicitações feitas a cada dependência. Orientação e ferramentas têm vistas separadas, e o Core possui vistas próprias para coordenação, planos e consentimento. As assinaturas mostram parâmetros e retornos relevantes; o til indica acesso de pacote. Assim, conseguimos ligar cada responsabilidade arquitetural à implementação.

## d Serviços e módulos implementados

**05:15–12:15.** Cada integrante alterna entre aplicação e código da sua parte. O objetivo é mostrar uma operação completa e a implementação que a sustenta, sem percorrer todos os arquivos.

### Renan apresenta avaliações e autorização

**05:15–07:35. Tela:** aplicação, seção Competências; depois Orientação e planos e os arquivos indicados.

> Na avaliação, o navegador envia as alternativas escolhidas. O AfLearningService calcula os pontos no servidor, registra o histórico do usuário e solicita a classificação à API ML. O cliente não envia uma nota pronta para ser aceita.
>
> Na autorização separamos identidade e permissão de negócio. AfIdentity autentica a sessão. AfLearningConsentService verifica se aquele usuário autorizou determinada ferramenta, se o consentimento ainda está válido e se não foi revogado.
>
> O plano pertence a Aprendizagem. AfStudyPlanService valida os cursos, resolve os nomes oficiais e salva o resultado para o proprietário. AfAgentService apenas coordena a integração. Mesmo uma repetição do pedido precisa de consentimento válido; a idempotência evita duplicar a gravação, mas não ignora a autorização.

**Ações dentro do intervalo:**

1. Responder às seis questões, salvar e clicar em Ver meu nível. Mostrar o indicador de processamento e o nível classificado no histórico.
2. Abrir Orientação e planos; apontar as permissões, a opção explícita de salvar, um plano existente e a auditoria.
3. Mostrar o cálculo em [AfLearningService](../../backend/src/main/java/com/example/devopsac1/af/internal/AfLearningService.java), a política em [AfLearningConsentService](../../backend/src/main/java/com/example/devopsac1/af/internal/AfLearningConsentService.java) e a autorização da gravação em [AfStudyPlanService](../../backend/src/main/java/com/example/devopsac1/af/internal/AfStudyPlanService.java).

### Kevin apresenta documentos e solicitação de treinamento

**07:35–09:55. Tela:** Documentos, Treinar a IA e arquivos do fluxo.

> O envio de documentos valida título, formato, tamanho e visibilidade. Um colaborador pode manter documentos privados; a publicação institucional exige perfil administrativo. O conteúdo fica persistido mesmo quando o serviço de IA não consegue indexá-lo naquele momento. Nesse caso, a interface apresenta a pendência e permite tentar novamente.
>
> No treinamento, o AfTrainingService grava o job e um evento de outbox na mesma transação. A resposta ao usuário é uma confirmação do pedido, não a conclusão do treinamento. AfMessaging publica a pendência no RabbitMQ e acompanha os resultados. Isso evita perder a solicitação se o banco salvar e a comunicação com o broker falhar.
>
> O worker trata o transporte e chama o motor de treinamento apresentado pelo Roberto. O resultado atualiza o estado do pedido e suas métricas na interface. Os identificadores técnicos continuam internos à aplicação.

**Ações dentro do intervalo:**

1. Enviar a [política fictícia](exemplo-politica.txt) com visibilidade institucional e mostrar o estado Pronto para consulta. Caso a indexação demore, explicar o código enquanto aguarda.
2. Solicitar treinamento e acompanhar a atualização automática do status até exibir o resultado do pedido. Usar Verificar andamento se for necessário repetir a consulta.
3. Mostrar validações e persistência em [AfDocumentService](../../backend/src/main/java/com/example/devopsac1/af/internal/AfDocumentService.java), a transação em [AfTrainingService](../../backend/src/main/java/com/example/devopsac1/af/internal/AfTrainingService.java) e a publicação em [AfMessaging](../../backend/src/main/java/com/example/devopsac1/af/internal/AfMessaging.java).

### Roberto apresenta ML e assistente de IA

**09:55–12:15. Tela:** Recomendações, Orientação e planos e arquivos da IA.

> A classificação usa uma árvore de decisão treinada com dados sintéticos identificados como demonstração. A API recebe três pontuações, executa a inferência e retorna nível, confiança e versão. O treinamento calcula métricas em dados separados do treino e publica uma nova versão do modelo.
>
> No RAG, o texto é dividido em trechos e convertido em embeddings. A busca vetorial recupera somente documentos públicos ou pertencentes ao usuário antes de enviar o contexto ao modelo. As fontes exibidas são montadas a partir desses registros recuperados.
>
> Na orientação, Spring AI disponibiliza ferramentas de consulta. Para salvar, o usuário seleciona uma ação explícita. O modelo gera uma proposta estruturada e a ferramenta pede a gravação a Aprendizagem. Nós conferimos o resultado na lista de planos e na auditoria; uma frase produzida pelo modelo não comprova que a ação ocorreu.

**Ações dentro do intervalo:**

1. Em Recomendações, perguntar: “De acordo com a política de capacitação, quais cursos devo fazer para melhorar Java e SQL?”. Abrir um trecho recuperado.
2. Em Orientação e planos, conceder as ferramentas, marcar Criar e salvar um plano e solicitar a orientação. Mostrar os cursos confirmados e a auditoria; depois revogar o consentimento.
3. Durante o processamento local, mostrar [app.py](../../services/ml/app.py), o treinamento em [engine.py](../../services/ml/engine.py), o filtro em [RagService](../../services/ai-orchestrator/src/main/java/com/example/af/ai/RagService.java) e o workflow em [GuidanceService](../../services/ai-orchestrator/src/main/java/com/example/af/ai/GuidanceService.java). Deixar esses trechos previamente abertos e priorizar os dois últimos na navegação.

O ensaio real de RAG e plano levou aproximadamente um minuto no ambiente validado. Ensaiar esse intervalo antes da gravação e explicar o código enquanto aguarda; não apresentar um resultado anterior como se fosse a resposta de uma solicitação ainda pendente.

## e Microsserviços e gateway

**12:15–14:00. Kevin. Tela:** C2, [arquitetura de destino](arquitetura-destino.md) e [configuração Nginx](../../frontend/nginx.conf).

> A separação em serviços permite que capacidades com cargas e tecnologias diferentes evoluam de forma independente. A inferência ML usa Python e não precisa executar dentro da aplicação Java. O treinamento roda em outro processo para separar seu consumo de recursos da inferência, e a geração local fica no Ollama.
>
> A divisão de destino possui Aprendizagem, Gamificação, Documentos, ML, Assistente de IA e Identidade. Atualmente, parte dessas responsabilidades ainda está no Core modular. Não contamos cada container de infraestrutura como um microsserviço de negócio. A extração exige mover os dados e as regras para seus proprietários, além de definir os contratos.
>
> O ponto de entrada usado pelo frontend é o Nginx. Ele entrega a interface e encaminha as chamadas que começam com barra api para o Core. Hoje ele exerce um papel básico de gateway por proxy reverso. O Core chama ML e IA internamente; o Nginx ainda não distribui rotas diretamente entre os seis serviços de destino.
>
> A autorização de negócio continua nos componentes que protegem os recursos. O nome AfGateways no Java identifica os clientes HTTP de saída para ML e IA; essa classe não é o gateway de entrada da aplicação.

**Ação de tela:** apontar `location /api/` e `proxy_pass http://app:8080/`. Explicar que a porta 18080 também está publicada para acesso local ao Core. Não afirmar que há Spring Cloud Gateway, rate limiting, autenticação central no proxy ou roteamento distribuído já implementado.

## f Arquitetura hexagonal

**14:00–15:45. Renan. Tela:** contratos e implementação de matrícula; opcionalmente o teste de limites dos módulos.

> A arquitetura hexagonal separa a lógica da aplicação das formas de entrada e saída. As portas representam os contratos de interação; os adaptadores conectam HTTP, banco de dados ou serviços externos a esses contratos. O objetivo é permitir testar as regras e trocar integrações sem espalhar detalhes de infraestrutura pelo negócio.
>
> No nosso código há uma separação parcial que podemos demonstrar. EnrollmentController recebe HTTP e depende do contrato EnrollmentCommand. EnrollmentService implementa esse contrato e coordena o caso de uso. Para consultar alunos e cursos, usa contratos públicos como StudentLookup e CourseLookup, evitando acessar diretamente as implementações internas dos outros módulos.
>
> Entretanto, ainda não concluímos a arquitetura hexagonal completa: o serviço depende diretamente de um repository Spring Data, e as entidades possuem anotações JPA. O passo restante é definir portas de persistência próprias da aplicação e fazer os adaptadores JPA implementarem essas portas. Ter interfaces e pastas separadas, por si só, não elimina esse acoplamento.
>
> A separação em microsserviços trata das fronteiras entre aplicações. A arquitetura hexagonal trata da organização interna de cada aplicação. Uma decisão não substitui a outra.

**Ações de tela:** abrir [EnrollmentController](../../backend/src/main/java/com/example/devopsac1/matricula/api/EnrollmentController.java), [EnrollmentCommand](../../backend/src/main/java/com/example/devopsac1/matricula/api/EnrollmentCommand.java), [EnrollmentService](../../backend/src/main/java/com/example/devopsac1/matricula/internal/EnrollmentService.java) e [EnrollmentRepository](../../backend/src/main/java/com/example/devopsac1/matricula/internal/EnrollmentRepository.java). Apontar a dependência concreta que ainda precisa ser invertida. Não apresentar o repository Spring Data como uma porta de domínio já independente do framework.

## g Comunicações síncrona e assíncrona

**15:45–18:00. Tela:** [sequências no README da arquitetura](c4/05-fluxos.md), diagramas de classificação e treinamento.

### Roberto explica a comunicação síncrona

> Para operações interativas usamos HTTP e REST. Ao classificar uma avaliação, o Core envia somente as pontuações para a API ML e aguarda o resultado. A interface precisa desse retorno para apresentar o nível classificado. Se houver falha, a aplicação informa indisponibilidade e conserva a avaliação já salva.
>
> RAG e orientação também usam HTTP síncrono na implementação atual, mas têm um tempo de espera maior porque envolvem geração local. A interface mostra que o processamento está em andamento. O requisito de dois segundos diz respeito à classificação ML, não ao texto gerado pelo LLM. Em uma evolução, a geração pode usar streaming ou processamento com acompanhamento, conforme a experiência desejada.

### Kevin explica a comunicação assíncrona

> Para treinamento, o usuário não precisa manter a requisição aberta até o modelo ficar pronto. O Core grava o job com a outbox e responde HTTP 202. Depois, o publicador envia o evento ao RabbitMQ, o worker processa e publica o resultado. A interface consulta o estado do pedido.
>
> Essa decisão desacopla o recebimento da solicitação da execução do treino. Se o broker estiver indisponível, a outbox continua pendente e pode ser publicada depois. Como mensagens podem ser repetidas, usamos identificação do job, resultado idempotente e versões que impedem regredir um estado concluído.
>
> O worker confirma o pedido após publicar o resultado com confirmação do broker. As falhas de treinamento usam retentativas e uma fila de falhas. Isso oferece entrega pelo menos uma vez com tratamento de duplicação; não prometemos uma entrega exatamente uma vez pelo transporte.

**Ação de tela:** destacar a resposta 202 antes do processamento e a confirmação antes do ACK. Não apresentar a conclusão de curso como evento RabbitMQ já existente: hoje a gamificação da AC2 ainda é chamada dentro do Core; sua integração por eventos pertence à extração planejada.

## h Limitações

**18:00–19:15. Tela:** [verificação local](verificacao-2026-12-01.md), seguida dos targets Prometheus e do dashboard Grafana.

**Roberto:**

> Os dados de treinamento são sintéticos. As métricas demonstram o funcionamento do pipeline, mas não validam uma avaliação profissional de pessoas. O modelo generativo também pode produzir imprecisões; por isso mostramos as fontes e os nomes de cursos confirmados no catálogo. A execução em CPU e o modelo local limitam a velocidade e a concorrência das gerações.

**Renan:**

> A implantação usa um único host, e a extração dos seis serviços e o isolamento completo das camadas ainda precisam ser concluídos. No ensaio local de classificação com 300 usuários distintos e 900 requisições, o p95 foi de 762 milissegundos, sem erros. Isso não comprova capacidade em produção. Prometheus e Grafana mostram os serviços monitorados; a execução remota do Jenkins e os workflows publicados não foram validados nesta sessão.

**Ação de tela:** mostrar os três targets em UP e o dashboard. Se o resultado ao vivo divergir, explicar o estado observado em vez de repetir a fala como se fosse uma confirmação atual.

## i Considerações finais

**19:15–20:00. Tela:** README principal com o nome FORMA e as três câmeras abertas.

**Renan:**

> A FORMA amplia a aplicação de cursos com avaliação individual e ferramentas autorizadas. Mantivemos a validação e a persistência das ações sob responsabilidade do negócio, mesmo quando a proposta vem de uma IA.

**Kevin:**

> A gestão documental fornece contexto, e a mensageria permite acompanhar treinamentos sem depender de execução imediata. Os contratos e testes ajudam a verificar o comportamento quando alguma integração falha.

**Roberto:**

> Integramos classificação, recuperação documental e agentes com modelos locais. Os próximos passos são concluir a decomposição aprovada e avaliar qualidade e capacidade com dados representativos. Obrigado pela atenção.

## Referências para preparar a explicação

As referências ajudam no estudo; não precisam ser lidas durante a gravação.

- [C4 oficial](https://c4model.com/diagrams): distinção entre contexto, containers, componentes e código.
- [Microsoft sobre API gateways](https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway): entrada por proxy reverso e roteamento; recursos adicionais dependem da configuração efetivamente adotada.
- [Alistair Cockburn sobre arquitetura hexagonal](https://alistair.cockburn.us/hexagonal-architecture/): separação entre aplicação, portas e adaptadores.
- [Robert C. Martin sobre Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html): direção das dependências e independência em relação à infraestrutura.
- [Contratos e eventos do projeto](contratos.md), [responsabilidades](responsabilidades.md) e [arquitetura de destino](arquitetura-destino.md).
