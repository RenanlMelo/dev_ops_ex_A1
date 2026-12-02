# AF Responsabilidades e integração

## Renan Lara Melo

Tech lead e responsável por AF01 e AF02:

- Questionário e resultados por competência, histórico do próprio usuário e telas correspondentes.
- Identidade autenticada para contas/sessões; autorização, concessão/revogação de consentimentos e auditoria pertencentes a Aprendizagem para suas ferramentas e recursos.
- Endpoints internos que aplicam as regras de acesso a cada execução de ferramenta. O modelo não concede permissões nem escolhe a identidade do usuário.
- Validação e persistência dos planos em Aprendizagem; o assistente de Roberto propõe o conteúdo e solicita a gravação autorizada.
- Coordenação dos contratos, integração das PRs e consistência da documentação C4, sem atribuir a si a implementação dos requisitos dos colegas.

## Kevin Suzuki Scavassin

Responsável por AF03 e AF04:

- Upload e consulta de documentos, validação de formato/tamanho, persistência de conteúdo imutável com UUID, visibilidade e acompanhamento da indexação. Cada novo envio é um novo registro; edição e vínculo entre revisões não fazem parte da entrega atual.
- Encaminhamento de documentos autorizados ao serviço de IA, sem implementar embeddings ou recuperação vetorial.
- Registro de solicitações de treinamento, outbox, publicação e consumo de eventos RabbitMQ, estados, retentativas e DLQ.
- Processo worker e seu transporte de mensagens, chamando o código de treinamento de Roberto. Telas de documentos e treinamento.

## Roberto Dutra Fernandes Filho

Responsável por AF05 e AF06 e pela implementação técnica de IA:

- Dataset didático identificado como tal, preparação dos atributos, treinamento real, avaliação e versionamento dos modelos.
- API FastAPI para classificação e carregamento do modelo ativo; contrato do treinador utilizado pelo worker.
- Extração/divisão dos documentos, embeddings, indexação, recuperação com filtros e recomendações com fontes reais.
- Agente Spring AI e chamadas de ferramentas limitadas ao consentimento validado no Core. Telas de classificação e orientação.
- Integração Ollama e escolha de modelos de geração/embeddings adequados ao ambiente de demonstração.

## Fronteiras importantes

| Caso | Responsável pelo fluxo de negócio | Responsável pela IA |
|---|---|---|
| Avaliar e classificar | Renan persiste a avaliação | Roberto classifica os atributos |
| Documento institucional | Kevin armazena e define a visibilidade | Roberto indexa e recupera somente conteúdo permitido |
| Orientação por agente | Renan autoriza e audita as ferramentas | Roberto orquestra o agente e gera a orientação |
| Treinamento de modelo | Kevin persiste o pedido e acompanha o processamento | Roberto executa o algoritmo e produz o modelo |

Cada integrante implementa frontend, backend e verificações proporcionais aos seus requisitos. Bibliotecas, contratos, nomes de eventos e respostas HTTP precisam ser combinados antes da integração. As rotas sugeridas estão em [contratos.md](contratos.md).

## Mapeamento com o PDF

- RF01: cadastros existentes reutilizados, sem contá-los como novos.
- RF02: AF05, apoiado pelos dados de avaliação de AF01.
- RF03: AF06, apoiado pela gestão documental de AF03.
- RF04: AF06 para coordenação do agente e AF02 para autorização/consentimento.
- RF05: AF04 para acompanhamento e AF05 para execução técnica do treinamento.

Essa é uma divisão por funcionalidades derivadas e entregas técnicas. O PDF enumera ML, RAG e agentes em três RFs distintos; reunir RAG/agentes em AF06 precisa ser distinguido de uma exigência literal de dois RFs originais por integrante.
