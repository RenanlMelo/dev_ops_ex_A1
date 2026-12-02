# Referências e critérios de arquitetura

[Índice C4](README.md) · [Galeria](galeria.html) · [Implantação](06-implantacao.md)

Pesquisa realizada em **01/12/2026**, com fontes primárias. A notação segue o C4 oficial; os exemplos organizacionais ajudam a escolher práticas de comunicação e manutenção. Não existe uma única aparência visual obrigatória compartilhada por todas as grandes empresas.

## Exemplos examinados

| Referência | Por que é útil | Aplicação na FORMA |
|---|---|---|
| [Exemplo oficial do Structurizr](https://docs.structurizr.com/example), com vistas de [contexto](https://docs.structurizr.com/example/system-context-diagram), [containers](https://docs.structurizr.com/example/container-diagram) e [componentes](https://docs.structurizr.com/example/component-diagram) | Exemplo didático do mesmo sistema em diferentes ampliações. O banco do exemplo é fictício; não é evidência de uma arquitetura bancária em produção | Mesmos nomes/identificadores entre vistas, fronteiras explícitas e foco progressivo |
| [Spotify Engineering — Software Visualization: Challenge, Accepted](https://engineering.atspotify.com/2022/07/software-visualization-challenge-accepted) | Relato de uso de princípios C4 em uma organização grande, com metadados compartilhados e diagramas navegáveis | Catálogo estrutural único, fontes versionadas e galeria. Spotify adapta a taxonomia ao próprio modelo; a AF conserva os quatro níveis C4 pedidos |
| [Microsoft Azure Well-Architected — Architecture design diagrams](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/design-diagrams) | Orientações sobre clareza, consistência, contexto, acessibilidade e separação de vistas | Título, escopo, revisão, legenda, setas direcionais e implantação em página própria |
| [University of Cambridge — Standard architecture diagrams](https://guidebook.devops.uis.cam.ac.uk/standards/standard-architecture-diagrams/) | Exemplos institucionais de padrões publicados como SVG e referência explícita ao vocabulário C4 | Versões vetoriais originais, que podem ser ampliadas e incluídas no README ou apresentação |

Os desenhos da FORMA foram produzidos para este repositório; não são cópias das imagens dessas organizações. As paletas azul/cinza são uma escolha editorial do projeto, e não uma exigência ou certificação do C4.

## Critérios oficiais aplicados

A [notação oficial](https://c4model.com/diagrams/notation) pede que o leitor reconheça tipo, responsabilidade e tecnologia dos elementos, além da intenção das relações. Por isso cada SVG contém título, escopo, revisão e legenda, e cada relação estrutural tem rótulo. A [checklist oficial](https://c4model.com/diagrams/checklist) orientou a conferência de nomes, limites, setas e legibilidade.

### Separação de abstrações

- C1 contém pessoas e o sistema, sem bancos ou serviços internos.
- C2 contém aplicações e armazenamentos lógicos, incluindo a SPA executada no navegador.
- C3 amplia uma aplicação por vez e identifica suas dependências de contexto.
- C4 seleciona código crítico e colaboradores reais, sem inventar novas classes ou serviços.
- [Implantação](https://c4model.com/diagrams/deployment) é complementar: mapeia as aplicações para processos Docker, host, portas e volumes. Não é um quinto nível C4.

Como os serviços pertencem à mesma equipe e produto, a FORMA tem uma única fronteira de sistema; sua decomposição aparece em containers. Esse enquadramento segue a [discussão oficial de microsserviços](https://c4model.com/abstractions/microservices).

### Semântica das setas

Nas vistas estruturais, a seta parte do cliente/dependente e aponta para a dependência. Portanto, consumidores e publicadores apontam para o broker; a linha não tenta representar a entrega de cada mensagem. Nas [sequências](05-fluxos.md), as setas representam mensagens e retornos em ordem temporal. A distinção evita misturar duas leituras na mesma figura.

### Tecnologia e implantação

Não foram acrescentados serviços de descoberta, Kubernetes, armazenamento em nuvem, gateway externo ou exporters inexistentes. `af_core` e `af_ai` são bancos separados no mesmo PostgreSQL local. O registry SQLite é um arquivo compartilhado com os artefatos, não um servidor. Os módulos AC1/AC2 permanecem no Core.

## Manutenção dos diagramas

- [tools/model.mjs](tools/model.mjs): catálogo canônico de elementos, tecnologias, responsabilidades e vistas C1–C3/implantação.
- [source](source): Mermaid exportado das vistas e fontes autorais de código C4.
- [tools/render.mjs](tools/render.mjs): valida referências e relações, analisa Mermaid e gera SVG com Graphviz.
- [assets](assets): imagens derivadas; não editar manualmente.
- [galeria.html](galeria.html): navegação local pelas vistas, com ajuste à tela e abertura do SVG original.

Na pasta `docs/af/c4/tools`, executar `npm ci`, seguido de `npm run build`. `npm run check` detecta fontes inválidas ou arquivos gerados desatualizados. Essas dependências são exclusivas da documentação e não são necessárias para `docker compose up --build`.

## Evidência e limites de validação

O gerador confere existência das fontes, referências de elementos e rótulos de relações. Mermaid valida a sintaxe; Graphviz produz SVG com metadados e texto selecionável. A revisão visual inspeciona amostras dos quatro níveis. A fidelidade semântica é conferida contra código/Compose, não inferida apenas porque um diagrama compila.

O catálogo é manual e versionável: mudanças no código ou na implantação precisam atualizar as fontes e ser revisadas. Isso melhora consistência, mas não garante descoberta automática de toda alteração arquitetural. A execução funcional é registrada separadamente em [verificação](../verificacao.md).
