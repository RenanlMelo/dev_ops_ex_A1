# Implantação — ambiente local

[Índice C4](README.md) · [Containers lógicos](02-containers.md) · [Fluxos dinâmicos](05-fluxos.md)

**Vista complementar:** implantação, não um quinto nível do C4. **Escopo:** computador local com Docker Desktop e projeto `dev_ops_af`. **Estado:** implementado, revisão 01/12/2026.

![Implantação local da FORMA](assets/d1-implantacao-local.svg)

[Abrir SVG em tamanho original](assets/d1-implantacao-local.svg) · [Fonte Mermaid](source/d1-implantacao-local.mmd)

Os blocos representam instâncias das aplicações/armazenamentos no ambiente local. As bordas mostram nós de implantação. A SPA executa no navegador; Nginx executa no Docker. `af_core` e `af_ai` compartilham um processo PostgreSQL, com bancos e usuários separados. SQLite é embutido no volume `af-models`, montado em ML API e worker.

`ollama-init` é um job transitório: prepara modelos e encerra com sucesso. Não é um servidor que deva permanecer ativo. As demais instâncias são serviços persistentes do Compose. As setas da figura mostram conexões, e não a ordem de inicialização.

## Mapeamento da implantação Implantação local e exposição

| Container / armazenamento C4 | Serviço Docker | Endereço interno / acesso no host |
|---|---|---|
| SPA Vue + entrega de arquivos/proxy Nginx | `frontend` | `frontend:80` / http://localhost:18082 |
| Core | `app` | `app:8080` / http://localhost:18080 |
| ML API | `ml` | `ml:8000`; sem porta publicada |
| AI Orchestrator | `ai` | `ai:8080`; sem porta publicada |
| Training Worker | `training-worker` | Consumidor AMQP; sem API HTTP |
| Broker | `rabbitmq` | `rabbitmq:5672`; sem porta publicada |
| Bancos Core e AI | `postgres` | `postgres:5432`; sem porta publicada |
| Geração / embeddings | `ollama` | `ollama:11434`; sem porta publicada |
| Preparação dos modelos | `ollama-init` | Job de inicialização; sem servidor próprio |
| Métricas | `prometheus` | `prometheus:9090` / http://localhost:19090 |
| Dashboards | `grafana` | `grafana:3000` / http://localhost:13002 |
| Registry / artefatos | Volume `af-models` | Montado em `/models` na ML API e no worker |

SPA e Nginx têm responsabilidades lógicas diferentes, mas pertencem ao mesmo artefato de frontend. ML API e worker são containers Docker distintos que compartilham o mesmo código/imagem de ML.

| Volume Compose | Conteúdo persistido |
|---|---|
| `af-postgres` | Bancos `af_core` e `af_ai` |
| `af-rabbit` | Estado e mensagens persistentes do RabbitMQ |
| `af-models` | Modelos joblib e registry SQLite |
| `af-ollama` | Modelos generativo e de embeddings |
| `af-prometheus` | Séries temporais |
| `af-grafana` | Estado do Grafana |

## Dependências de inicialização Ordem de inicialização

- Core aguarda PostgreSQL e RabbitMQ saudáveis; frontend aguarda o Core saudável.
- ML API inicializa/carrega um modelo; o worker aguarda ML API e RabbitMQ saudáveis **no início**. Depois de iniciado, o worker pode treinar com a ML API temporariamente parada.
- `ollama-init` aguarda Ollama, verifica os modelos e baixa apenas os faltantes. AI Orchestrator aguarda PostgreSQL e a conclusão desse job.
- Core e frontend podem iniciar antes do AI Orchestrator. Indisponibilidade temporária de IA é tratada pelas respostas/status do fluxo correspondente.

O projeto inteiro inicia com `docker compose up --build`. A identificação e as dependências acima correspondem ao [Compose implementado](../../../docker-compose.yml), à [configuração Nginx](../../../frontend/nginx.conf), à [inicialização dos bancos](../../../infra/postgres/init.sh) e ao [scrape configurado](../../../prometheus/af.yml).
