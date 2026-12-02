# Verificação da AF

Atualização: [reinicialização e revalidação de 01/12/2026](verificacao-2026-12-01.md). Os resultados abaixo preservam a execução anterior.

Execução local em **30/11/2026**, na branch `codex/af-base`, a partir da `main` 5a57f6c. Os resultados abaixo são observações deste ambiente, não uma certificação para qualquer hardware.

## Ambiente

- Windows com Docker Desktop / engine 29.7.2, Linux containers.
- Intel Core i7-11800H, 8 núcleos / 16 threads, 15,8 GiB de RAM física.
- Docker com 16 CPUs lógicas e aproximadamente 7,6 GiB de memória disponíveis.
- Java 21, Spring Boot 4.1.1, Spring AI 2.0.3; Ollama 0.12.3 em CPU, qwen2.5:1.5b e all-minilm.
- PostgreSQL 16 + pgvector, RabbitMQ, frontend Nginx/Vue e FastAPI reais.

## Resultados

| Verificação | Resultado observado |
|---|---|
| Core `mvnw verify pmd:check` | Build aprovado, 76 testes sem falhas/erros; inclui os testes anteriores e 6 novos de segurança/workflow. JaCoCo gerado; não há afirmação de cobertura integral |
| AI Orchestrator `verify` | Build aprovado, 2 testes: filtro documental / ausência de fontes e bloqueio de gravação em orientação de leitura |
| Python / worker | 4 testes aprovados: modelo real/versões, contrato HTTP, retries e falha de confirmação sem ACK indevido; verificação executada dentro da imagem ML |
| Frontend | Build Vite e imagem Nginx aprovados; login, telas AF, plano/auditoria e cursos/gamificação conferidos no navegador |
| Inicialização | Executado Compose padrão com build, sem arquivo complementar, migração manual ou pull manual de modelo. Corrigida a inicialização do armazenamento antes da aprovação final |
| Modelos | Ambos baixados pelo init container; volume persistente. Reinício verifica se já existem antes de tentar baixar novamente |
| Classificação | Requisição atravessou Nginx → Core → FastAPI e retornou nível e versão do modelo real |
| Treinamento | Pedido 202, processamento pelo worker e estado `SUCCEEDED` com métricas/versionamento |
| ML indisponível | Consulta de classificação retornou 503; avaliação permaneceu salva; novo treinamento foi aceito |
| Broker indisponível | Novo pedido permaneceu `QUEUED`; após reinício, foi concluído sem reenvio pelo usuário |
| Consentimento | Consentimento revogado foi rejeitado com 403; testes cobrem expiração, outro usuário, escopo negado e auditoria |
| Plano | Proposta estruturada gerada pelo modelo, ferramenta de gravação autorizada executada, plano persistido e três chamadas auditadas no workflow de salvar |
| RAG | TXT indexado com embeddings; resposta trouxe trechos/documentIds do índice. Outro usuário não recuperou o documento privado |
| Observabilidade | Targets `core`, `ml`, `ai` em `UP`; dashboard Grafana `af-servicos` disponível pela API |

## Desempenho

`scripts/af_load.py` criou **300 identidades distintas**, cada uma com sessão e avaliação próprias, e enviou 300 consultas simultâneas em cada uma de três rodadas. A requisição foi `GET /af/assessments/{id}/classification`, passando pela autenticação, filtro de proprietário, banco e classificação real. Os registros sintéticos específicos dessa execução foram removidos ao final.

| Medida | Resultado |
|---|---|
| Usuários autenticados distintos | 300 |
| Concorrência | 300 |
| Requisições medidas | 900 |
| p95 | **1.302,57 ms** |
| Erros | **0** |
| Critério de p95 ≤ 2.000 ms, sem erros | Atendido neste ensaio |

O teste usa modelo aquecido e três rajadas sincronizadas. Não mede login concorrente, primeira carga de modelos, carga sustentada por horas, rede externa ou gerações LLM simultâneas. O cliente de carga estava no mesmo computador; repetir no ambiente da apresentação e em cenários representativos é necessário para estimar capacidade em produção. Houve ainda um ensaio preliminar de 300 requisições com uma única sessão (p95 1.376,66 ms); a medição de 900 requisições é a que valida identidades distintas.

## Limites e pendências de entrega

- Os dados de treinamento e a política de exemplo são sintéticos. Métricas de holdout não validam um instrumento real de avaliação de pessoas.
- Geração local é mais lenta que classificação: o ensaio completo de RAG e plano levou cerca de 56 segundos. Latência e texto variam entre execuções.
- Fontes são registros recuperados, porém o texto do modelo pode conter erros; verificar os trechos. IDs e nomes oficiais de cursos são conferidos contra o catálogo.
- Documento pendente depende de reenvio explícito da indexação. Não há worker automático para indexação documental nem edição/linhagem entre versões.
- Volume local de modelos e um host PostgreSQL são escolhas do laboratório; escala entre hosts requer registry/armazenamento externo e separação de infraestrutura.
- Jenkinsfile e GitHub Actions foram preparados; não foi executado um job remoto do Jenkins nem um workflow publicado no GitHub nesta sessão.
- As alterações permanecem locais. Ainda são necessários revisão dos integrantes, seus commits/PRs com autoria real, aprovação/merge e gravação do vídeo com câmeras abertas. A divisão dos seis requisitos derivados deve ser validada com a professora.

## Referências técnicas

[Spring AI](https://docs.spring.io/spring-ai/reference/getting-started.html), [tool calling](https://docs.spring.io/spring-ai/reference/api/tools.html), [pgvector](https://docs.spring.io/spring-ai/reference/api/vectordbs/pgvector.html), [FastAPI em Docker](https://fastapi.tiangolo.com/deployment/docker/), [Ollama em Docker](https://docs.ollama.com/docker), [ordem de inicialização do Compose](https://docs.docker.com/compose/how-tos/startup-order/).
