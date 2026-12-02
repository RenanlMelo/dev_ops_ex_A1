# C4 completo da FORMA no estilo A

Versão de apresentação da implementação atual, revisão 2026-12-01. Os quatro níveis usam a mesma identidade dos elementos e fontes do projeto. A arquitetura de destino com seis serviços continua [documentada separadamente](../../arquitetura-destino.md).

[Abrir a galeria completa](galeria.html) · [Índice de referência](../README.md)

| Nível | Conteúdo | Vistas |
|---|---|---|
| [C1 — Contexto](c1.md) | Duas pessoas em papéis de negócio e uma plataforma | 1 |
| [C2 — Containers](c2.md) | Aplicações, gateway, persistência, monitoramento e inicialização | 5 |
| [C3 — Componentes](c3.md) | Frontend, Core, cursos, gamificação, IA, inferência e worker | 18 |
| [C4 — Código](c4.md) | Classes, records, módulos e funções críticas reais | 11 |

## Como apresentar

Começar pelo contexto, depois abrir aplicações e caminhos principais do C2. Mostrar persistência e monitoramento em vistas próprias. No C3 escolher o container e a responsabilidade discutida. No C4 ampliar um componente desse caso e distinguir sua implementação dos contratos colaboradores. A galeria mostra uma vista por vez, com opções de ajuste à tela, tamanho original, SVG e fonte Mermaid.

O nível 1 representa Colaborador e Administrador como pessoas usando a mesma aplicação. Operador é uma atividade técnica apresentada na observabilidade do nível 2.

## Escopo de completude

As vistas C2 e C3 cobrem todos os elementos e pares de relações do modelo estrutural de referência, distribuídos por responsabilidade. O C4 preserva os tipos e relações dos diagramas de código selecionados no projeto; não pretende listar cada classe, getter ou método da base. Os contratos de banco, a implantação e as sequências permanecem nas [páginas de referência](../README.md).

Os bancos af_core e af_ai compartilham o servidor PostgreSQL local com credenciais separadas. O worker pertence à capacidade de ML e usa o registry compartilhado. Os módulos de negócio ainda executam no Core; esta documentação não apresenta a extração de seis serviços como concluída.

## Fontes e reprodução

[Gerador desta versão](../tools/presentation.mjs) · [Catálogo estrutural](../tools/model.mjs) · [Fontes vetoriais](assets) · [Mermaid](source)

```powershell
cd docs/af/c4/tools
npm ci
npm run build:presentation
npm run check:presentation
```

A conferência compara os artefatos com as fontes e verifica a cobertura do modelo. As variantes anteriores continuam em [comparação de estilos](../variacoes/comparar.html).
