# FORMA — Avaliação AF

> **Entrega 1 de 3:** esta branch contém avaliações, autenticação, autorizações e planos, além da base compartilhada. As telas e serviços de documentos e treinamento chegam na parte de Kevin; classificação e assistente de IA, na parte de Roberto. Docker, C4 e o roteiro abaixo descrevem a versão integrada e devem ser utilizados após integrar as três entregas.

Extensão do projeto de cursos e gamificação da AC1/AC2 para capacitação corporativa com classificação ML, recomendações RAG, agentes autorizados e treinamento assíncrono.

**Arquitetura aprovada:** seis serviços de negócio — Aprendizagem, Gamificação, Documentos, ML, Assistente de IA e Identidade — no mesmo monorepo. **Execução atual:** Core modular, ML API, AI Orchestrator e worker; a extração do Core ainda não foi concluída. Os [limites aprovados e a sequência de extração](docs/af/arquitetura-destino.md) distinguem os dois estados. Os quatro níveis C4 abaixo documentam a implementação executável atual.

## Executar

Com Docker Desktop em execução, na raiz do repositório:

```bash
docker compose up --build
```

Não é necessário instalar Java, Python ou Node na máquina, criar `.env`, executar migrações ou baixar modelos manualmente. A primeira execução precisa de internet para imagens, dependências e modelos; o download do modelo generativo tem aproximadamente 1 GB. Os modelos ficam em volume persistente. A interface e o Core podem funcionar antes de a IA terminar de iniciar.

| Serviço | Endereço / acesso |
|---|---|
| Aplicação | http://localhost:18082 |
| Core API | http://localhost:18080 |
| Prometheus | http://localhost:19090 |
| Grafana | http://localhost:13002 — `admin` / `af-local-grafana` |
| Usuário administrador de demonstração | `professora` / `Af2026!` |
| Colaborador com permissões limitadas | `colaborador` / `Af2026!` |

Também há contas `renan`, `kevin` e `roberto`, administrativas, com a mesma senha inicial. São credenciais públicas **exclusivas do laboratório**. `AF_DEMO_PASSWORD`, `AF_SERVICE_KEY` e as variáveis `AF_*_PASSWORD` permitem substituir os padrões. Senhas de bancos em volumes já inicializados precisam ser alteradas no banco, além da configuração. Não reutilize esses valores em produção.

O Compose usa o projeto `dev_ops_af`, volumes próprios e portas diferentes das usadas na AC2. Não remove dados de outros projetos. Recomenda-se uma máquina com 16 GB de RAM e pelo menos 8 GB disponíveis ao Docker para a demonstração completa com CPU. Isso é uma orientação de ambiente, não uma garantia de latência em qualquer computador.

## Roteiro de demonstração

1. Entre como `professora`. Em **Minhas habilidades**, responda ao questionário, salve e clique em **Ver meu nível**. Observe o nível indicado no histórico.
2. Em **Documentos**, envie [a política fictícia de exemplo](docs/af/exemplo-politica.txt), escolhendo **Todos os colaboradores**. Aguarde o estado **Pronto para consulta**; se ficar pendente, use **Preparar para consulta** depois de o serviço de IA iniciar.
3. Em **Recomendações**, pergunte quais cursos a política recomenda. A resposta mostra os trechos recuperados e suas fontes. Sem documentos autorizados, informa a insuficiência de evidências.
4. Em **Orientação e planos**, marque as ferramentas e autorize explicitamente. Para persistir, selecione também **Criar e salvar um plano com os cursos sugeridos**. O modelo propõe os cursos e a aplicação executa a gravação autorizada. Confira o plano e o registro de chamadas. A ação só foi persistida se aparece na lista de planos; texto do modelo isoladamente não comprova execução.
5. Use **Encerrar autorização**. Novas chamadas com esse consentimento são negadas pelo Core, inclusive quando o modelo solicita a ferramenta.
6. Em **Treinar a IA**, clique em **Iniciar treinamento** e acompanhe a atualização automática. A tela mostra a conclusão e a porcentagem de acertos; os detalhes incluem F1. A próxima análise utiliza o modelo ativo.
7. Em **Cursos e conquistas**, consulte a aplicação anterior: cursos, conclusão, ranking, moedas, conquistas e recompensas. Essa área legada é administrativa porque permite consultar dados de outros alunos.
8. Saia e entre como `colaborador` para verificar a experiência restrita. Avaliações, planos, documentos privados e auditoria são filtrados pela identidade autenticada no servidor.

## Requisitos e divisão da equipe

Os cadastros da RF01 são reutilizados da AC1/AC2. Os seis requisitos abaixo são **funcionalidades novas derivadas** dos RFs da AF; não são seis RFs numerados originalmente no PDF.

| Entrega nova | Responsável | Escopo | Relação com o PDF |
|---|---|---|---|
| AF01 | Renan Lara Melo | Questionário, pontuação no servidor e histórico individual | Dados para RF02 |
| AF02 | Renan Lara Melo — tech lead | Login, autorização, consentimento revogável e auditoria de ferramentas | Segurança e autorização da RF04 |
| AF03 | Kevin Suzuki Scavassin | Upload TXT/PDF, visibilidade, persistência e status/reenvio de indexação | Gestão documental que suporta RF03 |
| AF04 | Kevin Suzuki Scavassin | Pedidos de treinamento, outbox, RabbitMQ, acompanhamento, retries e DLQ | RF05 |
| AF05 | Roberto Dutra Fernandes Filho | Dataset, treinamento, métricas, modelos versionados e classificação FastAPI | RF02 |
| AF06 | Roberto Dutra Fernandes Filho | Spring AI, Ollama, embeddings/pgvector, RAG com fontes e agente com ferramentas | RF03 e RF04 |

Essa divisão concentra a implementação de IA em Roberto, como combinado. AF06 reúne RAG e agentes; a equivalência dessa divisão com “dois requisitos por integrante” deve ser validada com a professora. A tabela define responsabilidade de desenvolvimento/revisão/apresentação; não afirma que cada colega já fez commits desta implementação.

[Responsabilidades detalhadas](docs/af/responsabilidades.md) · [Contratos HTTP e eventos](docs/af/contratos.md) · [Decisão arquitetural e trade-offs](docs/af/README.md)

Identidade autentica contas e sessões. Aprendizagem é responsável pelos consentimentos de acesso às avaliações e aos planos; Documentos aplica propriedade e visibilidade do conteúdo. O assistente propõe o plano, e Aprendizagem autoriza, valida e persiste. Carteira e recompensas permanecem juntas em Gamificação, preservando a transação local de débito e resgate.

## Arquitetura C4 — níveis 1 a 4

A documentação completa está organizada por nível, a partir da arquitetura implementada e conferida em 01/12/2026. Cada página contém diagramas, responsabilidades, limites e referências aos arquivos de código.

| Nível | Conteúdo | Documentação |
|---|---|---|
| **1 — Contexto** | Atores, objetivos e fronteira da FORMA | [Contexto no estilo A](docs/af/c4/apresentacao/c1.md) |
| **2 — Containers** | Aplicações, gateway, dados, monitoramento e inicialização | [Containers no estilo A](docs/af/c4/apresentacao/c2.md) |
| **3 — Componentes** | Frontend; módulos e serviços do Core; IA; ML API e worker | [Componentes no estilo A](docs/af/c4/apresentacao/c3.md) |
| **4 — Código** | Classes, records, interfaces, funções e métodos críticos | [Código no estilo A](docs/af/c4/apresentacao/c4.md) |

[Galeria completa no estilo A](docs/af/c4/apresentacao/galeria.html) · [Índice C4 e rastreabilidade](docs/af/c4/README.md) · [Sequências de execução](docs/af/c4/05-fluxos.md) · [ADR e trade-offs](docs/af/README.md)

### Visão de containers

![C2 — Aplicações e caminhos principais da FORMA](docs/af/c4/apresentacao/assets/c2-aplicacoes.svg)

[Abrir SVG em tamanho original](docs/af/c4/apresentacao/assets/c2-aplicacoes.svg) · [Todos os containers, dados e monitoramento](docs/af/c4/apresentacao/c2.md) · [Implantação local](docs/af/c4/06-implantacao.md) · [Referências e critérios adotados](docs/af/c4/07-referencias.md)

O diagrama é lógico: os módulos AC1/AC2 continuam dentro do Core, enquanto ML API, AI Orchestrator e worker executam separadamente. A implantação detalha Docker, bancos compartilhando o mesmo processo PostgreSQL, volumes, portas e inicialização. Nas vistas estáticas as setas apontam do cliente/dependente para sua dependência; a entrega de mensagens aparece nas sequências.

## Comunicação: REST e RabbitMQ

**REST síncrono** atende login, cadastros, avaliação, classificação, documentos, RAG e orientação. O usuário precisa de uma resposta direta. A classificação tem timeout curto; falha do ML retorna indisponibilidade e mantém a avaliação salva. RAG/agentes têm timeout maior por usar geração local. O limite de dois segundos do enunciado se aplica à classificação, não ao tempo de geração do LLM.

**RabbitMQ assíncrono** atende treinamento: o Core responde `202` após persistir job e outbox. O publicador só marca o evento entregue após confirmação e ausência de retorno por rota inexistente. O worker confirma a mensagem após publicar o resultado, usa três tentativas e DLQ. A entrega é pelo menos uma vez; job/versionamento e atualização monotônica tratam duplicação e reordenação. Se o ML ou broker estiver indisponível, o pedido permanece salvo e pode ser processado depois.

## Três ASRs e RNFs

| ASR | Decisão aplicada | Como verificar |
|---|---|---|
| Desempenho: 95% das classificações em até 2 s com 300 usuários simultâneos | Inferência separada do treinamento; modelo em memória, árvore pequena, timeout curto | `python scripts/af_load.py`: 300 identidades distintas; relatório com p95, erros e escopo. Resultado depende do hardware e da carga |
| Disponibilidade: aceitar treinamento com ML fora do ar | Job + outbox transacional; Rabbit durável e worker independente | Parar apenas o serviço ML da AF, registrar pedido, reativar e acompanhar conclusão |
| Segurança e evolução independente | Sessões, acesso por proprietário, consentimento por ferramenta e bancos separados; contratos REST/eventos versionados | Testes negativos de autorização, filtros vetoriais e revogação; deploy separado de Core/ML/AI |

O custo operacional é reduzido com um único Compose, um host PostgreSQL com bancos isolados, modelo local pequeno e reaproveitamento do Core existente. Há mais containers e comunicação de rede que na AC2; [o ADR](docs/af/README.md) registra esse trade-off e os limites de escala da entrega local.

## Verificação e CI

```bash
# Java Core: testes antigos e novos, JaCoCo e PMD
cd backend
./mvnw clean verify pmd:check

# Java AI (a partir da raiz)
backend/mvnw -f services/ai-orchestrator/pom.xml verify

# Python (ambiente de desenvolvimento)
pip install -r services/ml/requirements-dev.txt
python -m pytest services/ml -q

# Aceitação HTTP e medição, com Compose em execução
python scripts/af_acceptance.py
python scripts/af_smoke.py --load
python scripts/af_load.py
python scripts/af_ai_smoke.py
python scripts/af_resilience.py --include-ai
```

No Windows, use `mvnw.cmd`. Os scripts de carga e resiliência usam Docker no PATH (ou `--docker` com o caminho do executável). A carga cria e remove apenas seus próprios registros sintéticos; resiliência para e reinicia somente ML/RabbitMQ deste projeto AF e, com `--include-ai`, também AI. A aceitação cria exemplos sintéticos identificados no banco local para conferir histórico, matrículas, recompensas e documentos; não limpa esses exemplos automaticamente. A opção `--with-agent` acrescenta orientação de leitura com o modelo real.

Os testes unitários de RAG usam mock do modelo para validar filtros e ausência de fontes inventadas sem depender de downloads. A validação de geração/tool calling exige também testar os serviços reais. Métricas ML vêm de holdout sintético e não comprovam acurácia em colaboradores reais. Veja a [revalidação de 01/12/2026](docs/af/verificacao-2026-12-01.md) e a [verificação anterior e suas limitações](docs/af/verificacao.md).

O GitHub Actions executa testes/builds dos serviços. O Jenkinsfile da AF valida os mesmos artefatos e permite iniciar o Compose mediante parâmetro explícito. A execução local não pressupõe que um Jenkins remoto já esteja configurado.

## Entrega e colaboração

[Roteiro de apresentação de 20 minutos](docs/af/roteiro-apresentacao.md), com nomes, RAs, falas, demonstrações e a sequência obrigatória de a até i.

Cada integrante deve desenvolver/revisar seus dois requisitos, fazer commits na própria branch e abrir PR. Renan faz a revisão técnica e aprova as PRs dos colegas; a PR do próprio tech lead precisa de revisão de outro integrante quando a proteção do GitHub impedir autoaprovação. Nenhum merge é realizado automaticamente.

Gravar vídeo de 20 minutos, publicar no YouTube como **não listado** e entregar seu link junto ao GitHub. Todos devem aparecer com câmera aberta e explicar a arquitetura e o código de sua responsabilidade. Sugestão: 2 min contexto/C4, 5 min Renan, 5 min Kevin, 5 min Roberto e 3 min Docker/testes/trade-offs. Esta implementação não substitui a apresentação individual nem produz evidência de autoria dos integrantes.

Documentação histórica: [AC1](AC1%20README.md) · [AC2](AC2%20README.md). Os comandos antigos de Compose/homologação nesses arquivos pertencem à entrega anterior; para AF utilize este README e o Compose padrão.
