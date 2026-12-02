import fs from 'node:fs/promises'
import path from 'node:path'
import { elements } from './model.mjs'

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const q = value => JSON.stringify(String(value))
const clean = value => value.replaceAll('\\', '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
const mermaidSignature = value => value.replace(/<([^<>]*)>/g, '~$1~')
function wrap(value, size = 46) {
  const lines = []; let line = ''
  for (const word of String(value).split(/\s+/)) {
    if (line && (line + ' ' + word).length > size) { lines.push(line); line = '' }
    line += (line ? ' ' : '') + word
  }
  if (line) lines.push(line)
  return lines
}

export const codeLegend = [
  'Azul + borda do componente: implementação em foco · cinza: contrato de outro componente ou biblioteca',
  'Seta contínua: associação / chamada · tracejada: dependência · direção: cliente → dependência',
  '+ público · - privado · ~ acesso de pacote · # protegido · <<record>>: tipo de dados · <<module>>: arquivo com funções',
  'Java: Map = Map<String, Object>; List sem argumento = List<Map<String, Object>>; T é o tipo genérico de execute.'
]

export async function codeView(root, mermaid, config, { reference = false } = {}) {
  const text = await fs.readFile(path.join(root, 'docs/af/c4/source', config.sourceFile), 'utf8')
  const diagram = await mermaid.mermaidAPI.getDiagramFromText(text)
  const chosen = [...diagram.db.getClasses().values()].filter(c => reference || !config.include || config.include.includes(c.id))
  const ids = chosen.map(c => c.id), focused = new Set(config.focus)
  const component = elements[config.scope]
  if (!component || component.type !== 'Componente') throw new Error('Escopo C3 inválido: ' + config.id)
  for (const id of focused) if (!ids.includes(id)) throw new Error('Código em foco ausente: ' + config.id + '/' + id)
  const relations = diagram.db.getRelations().filter(r => ids.includes(r.id1) && ids.includes(r.id2) && (reference || focused.has(r.id1) || focused.has(r.id2)))
  const members = c => {
    if (focused.has(c.id) || reference) return [...c.members, ...c.methods].map(m => clean(m.text))
    const allowed = config.contracts?.[c.id]
    return c.methods.map(m => clean(m.text)).filter(m => !m.startsWith('-') && (!allowed || allowed.some(name => new RegExp('^[+~#]?' + name + '(?:~[^~]*~)?\\(').test(m))))
  }
  const nodes = chosen.map(c => {
    const inside = focused.has(c.id)
    const sections = inside || reference ? [c.members.map(m => clean(m.text)), c.methods.map(m => clean(m.text))] : [members(c)]
    const rows = sections.filter(section => section.length).map(section => '<HR/><TR><TD ALIGN="LEFT" BALIGN="LEFT"><FONT POINT-SIZE="15">' + section.flatMap(m => wrap(m).map(esc)).join('<BR ALIGN="LEFT"/>') + '</FONT></TD></TR>').join('')
    const annotations = [...c.annotations, ...(inside ? [] : ['contexto'])]
    const heading = `<TR><TD WIDTH="280"><FONT POINT-SIZE="18"><B>${esc(c.label)}</B></FONT>${annotations.length ? '<BR/><FONT POINT-SIZE="12">' + esc('<<' + annotations.join(', ') + '>>') + '</FONT>' : ''}</TD></TR>`
    return `${q(c.id)}[shape=plain,label=<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="11" COLOR="${inside ? '#175B99' : '#98A2B3'}" BGCOLOR="${inside ? '#EFF5FB' : '#F0F2F5'}">${heading}${rows}</TABLE>>];`
  })
  const edges = relations.map(r => `${q(r.id1)} -> ${q(r.id2)}[style=${r.relation.lineType ? 'dashed' : 'solid'},label=${q(wrap(r.title || 'colabora com', 25).join('\n'))}];`)
  const boundary = `subgraph cluster_component {label=${q(component.name + '\n[Componente C3 · ' + elements[component.parent].name + ']')};fontname="Arial";fontsize=16;fontcolor="#175B99";color="#175B99";style="rounded,dashed";margin=22;${config.focus.map(q).join(';')};}`
  const declarations = selected => selected.map(c => `    class ${c.id}${c.label !== c.id ? '[' + q(c.label) + ']' : ''} {\n${c.annotations.map(a => '        <<' + a + '>>\n').join('')}${members(c).map(m => '        ' + mermaidSignature(m)).join('\n')}\n    }`).join('\n')
  const source = '---\ntitle: ' + q('C4 — Nível 4 | Código — ' + config.title) + '\n---\nclassDiagram\n    direction LR\n    %% Sistema: FORMA; container: ' + elements[component.parent].name + '; componente: ' + component.name + '\n    namespace ' + config.scope + ' {\n' + declarations(chosen.filter(c => focused.has(c.id))) + '\n    }\n' + declarations(chosen.filter(c => !focused.has(c.id))) + '\n' + relations.map(r => `    ${r.id1} ${r.relation.lineType ? '..>' : '-->'} ${r.id2} : ${r.title || 'colabora com'}`).join('\n') + '\n' + chosen.map(c => `    style ${c.id} fill:${focused.has(c.id) ? '#EFF5FB,stroke:#175B99' : '#F0F2F5,stroke:#98A2B3'}`).join('\n') + '\n    note ' + q(codeLegend.join('\n')) + '\n'
  return { ...config, level: 'C4', ids, codeEdges: relations.map(r => ({ from: r.id1, to: r.id2 })), source,
    dot: `digraph code {rankdir=LR;graph[bgcolor="white",pad="0.25",nodesep="0.55",ranksep="0.8",splines="polyline",outputorder="edgesfirst"];node[fontname="Arial",fontcolor="#334155"];edge[fontname="Arial",fontsize=14,color="#175B99",fontcolor="#334155",arrowsize="0.7"];${nodes.join('\n')}${boundary}${edges.join('\n')}}` }
}
