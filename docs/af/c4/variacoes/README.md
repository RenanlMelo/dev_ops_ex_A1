# Variações visuais dos quatro níveis C4

Três alternativas para apresentar a mesma implementação da FORMA com menos informação por vista. São **12 diagramas**, quatro por alternativa. A [documentação completa](../README.md) preserva as demais responsabilidades, integrações, dados e observabilidade.

[Abrir o comparador de estilos e níveis](comparar.html) · [C4 completo](../galeria.html) · [Arquitetura de destino](../../arquitetura-destino.md)

## Comparação das alternativas

| Alternativa | Organização | Melhor uso |
|---|---|---|
| A — Apresentação | Leitura horizontal, poucos elementos e dependências laterais | Visão geral no vídeo e explicação de uma responsabilidade |
| B — Camadas | Leitura de cima para baixo, com dependências abaixo do componente principal | Explicação técnica e documentação |
| C — Um fluxo por vez | Recorte da classificação ML, do contexto até as classes | Demonstrar uma funcionalidade sem misturar RAG e treinamento |

Para o vídeo, combinar **A na visão geral** com **C ao explicar um fluxo**. A palavra “camadas” na alternativa B descreve a disposição visual; não afirma que o código já foi convertido integralmente para Clean Architecture ou arquitetura hexagonal.

## Diagramas de cada nível

| Nível | A — Apresentação | B — Camadas | C — Um fluxo por vez |
|---|---|---|---|
| C1 — Contexto | [Pessoas e plataforma](assets/a-c1.svg) | [Papéis e sistema compartilhado](assets/b-c1.svg) | [Duas pessoas e um sistema](assets/c-c1.svg) |
| C2 — Containers | [Aplicações e caminhos principais](assets/a-c2.svg) | [Dependências em camadas](assets/b-c2.svg) | [Caminho da classificação](assets/c-c2.svg) |
| C3 — Componentes | [Gravação autorizada do plano](assets/a-c3.svg) | [Responsabilidade de Aprendizagem](assets/b-c3.svg) | [Classificação dentro do Core](assets/c-c3.svg) |
| C4 — Código | [Classes de autorização e persistência](assets/a-c4.svg) | [Dependências do plano](assets/b-c4.svg) | [Classes da classificação](assets/c-c4.svg) |

No comparador, escolher um estilo e um nível. O link de tamanho original abre o SVG para ampliar sem perda de resolução. As fontes Mermaid correspondentes estão em [source](source).

## O que foi simplificado

- O C1 usa ícones de pessoa e um único sistema. Os dois papéis não representam duas interfaces; ambos usam a mesma aplicação. Operação técnica continua na observabilidade do C2.
- O C2 de A e B mostra as aplicações e o caminho de treinamento, deixando bancos e observabilidade nas vistas completas. As ferramentas que retornam da IA ao Core estão detalhadas nas vistas de orientação da documentação completa.
- O C2 de C seleciona somente os containers envolvidos na classificação e seus armazenamentos. Os outros serviços continuam existentes.
- O C3 amplia um container por vez. A e B focam a gravação de planos, com seis componentes e cinco relações. C foca quatro componentes de classificação e duas dependências externas.
- O C4 mostra apenas classes e métodos necessários ao recorte. A e B usam quatro classes/interfaces; C usa três. As assinaturas são abreviadas e remetem ao código real.

Cada seta indica uma dependência ou chamada do cliente para o destino. A disposição não é um diagrama de sequência: as respostas HTTP são implícitas e a ordem das operações aparece nas [sequências](../05-fluxos.md). Mensagens AMQP têm linha tracejada. A borda tracejada identifica o escopo; os tipos dos elementos aparecem por escrito.

As alternativas descrevem o Core modular, ML API, AI Orchestrator e worker atuais. Não representam a extração dos seis serviços como concluída.

## Reprodução

As identidades vêm do [catálogo canônico](../tools/model.mjs); posições, rótulos curtos e recortes estão em [variants-model.mjs](../tools/variants-model.mjs). O [gerador](../tools/render-variants.mjs) confere as referências, o espaço dos textos e a sintaxe Mermaid.

```powershell
cd docs/af/c4/tools
npm ci
npm run build:variations
npm run check:variations
```

São alternativas adicionais. Nenhum estilo foi aplicado como substituição definitiva dos diagramas completos.
