# C4 — nível 1: contexto do sistema

[Índice C4](README.md) · [Próximo: containers](02-containers.md) · [Galeria vetorial](galeria.html#c1-contexto)

**Vista:** C1. **Escopo:** sistema FORMA. **Público:** negócio, professora, integrantes e usuários. **Estado:** implementado, revisão 01/12/2026.

## Objetivo

Mostrar os dois papéis de negócio usando **uma única plataforma FORMA**. Colaborador e Administrador acessam a mesma aplicação; o perfil determina as funções e permissões disponíveis. As elipses representam pessoas em papéis diferentes, não interfaces nem aplicações separadas.

![C1 — Contexto do sistema FORMA](assets/c1-contexto.svg)

[Abrir SVG em tamanho original](assets/c1-contexto.svg) · [Fonte Mermaid](source/c1-contexto.mmd)

## Atores e limites

| Papel | Responsabilidade no uso da mesma plataforma |
|---|---|
| Colaborador | Avaliações próprias, documentos autorizados, recomendações com fontes, consentimento, orientação, planos e auditoria própria |
| Administrador de capacitação | Cadastro/consulta de cursos e colaboradores, publicação de documentos institucionais, treinamento de modelos e acesso à área anterior de cursos/gamificação |

`LEARNER` e `ADMIN` são os dois papéis implementados na API. O Administrador também acessa os fluxos de avaliação e orientação, com as mesmas verificações de propriedade e consentimento, além das funções administrativas.

## Relação com a interface e a operação

O nível 1 apresenta objetivos e relações com o sistema. A implementação da interface aparece no [nível 2](02-containers.md): há uma SPA Vue, com login compartilhado e menus condicionados ao perfil. A autorização efetiva ocorre no backend; ocultar um menu não substitui a verificação de acesso.

O Operador do ambiente fica na [vista de observabilidade do nível 2](02-containers.md#22-visão-de-observabilidade), onde consulta Grafana e Prometheus. Ele representa uma atividade de operação técnica, não um terceiro perfil de login da FORMA. Uma mesma pessoa pode administrar a capacitação e também operar o ambiente.

O sistema e seus serviços pertencem à mesma equipe AF. Ollama, ML, bancos e mensageria estão dentro da solução e aparecem no nível 2. A execução não depende de um provedor externo de LLM. GitHub, Jenkins, Canvas e YouTube atendem desenvolvimento e entrega, não os fluxos funcionais de uso.

A classificação é demonstrativa, com dados sintéticos; não foi validada como instrumento para decisões reais sobre pessoas.
