import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { instance } from '@viz-js/viz';
import { JSDOM } from 'jsdom';
import { elements, views, revision, version } from './model.mjs';
import { gallery } from './gallery.mjs';
import { referenceCodeScenes } from './code-scenes.mjs';
import { codeView, codeLegend } from './code-view.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const directory = path.resolve(here, '..');
const root = path.resolve(directory, '../../..');
const assets = path.join(directory, 'assets');
const sources = path.join(directory, 'source');
const check = process.argv.includes('--check');
const viz = await instance();
const dom = new JSDOM('<html><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { default: mermaid } = await import('mermaid');
mermaid.initialize({startOnLoad:false, securityLevel:'strict'});
await fs.mkdir(assets, {recursive:true});
await fs.mkdir(sources, {recursive:true});
const catalog = [];
const errors = [];
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const quote = s => JSON.stringify(String(s));
function wrap(s, limit = 32) {
  const lines = []; let current = '';
  for (const word of String(s).split(/\s+/)) {
    if (current && current.length + word.length + 1 > limit) { lines.push(current); current = ''; }
    current += (current ? ' ' : '') + word;
  }
  if (current) lines.push(current);
  return lines;
}
const br = s => wrap(s).map(esc).join('<BR/>');
function label(node, width = 210) {
  return `<TABLE BORDER="0" CELLBORDER="0" CELLPADDING="5"><TR><TD WIDTH="${width}"><FONT POINT-SIZE="16"><B>${br(node.name)}</B></FONT></TD></TR><TR><TD><FONT POINT-SIZE="11">[${esc(node.type)}]</FONT></TD></TR>${node.technology ? `<TR><TD><FONT POINT-SIZE="11">${br(node.technology)}</FONT></TD></TR>` : ''}<TR><TD><FONT POINT-SIZE="12">${br(node.description)}</FONT></TD></TR></TABLE>`;
}
function graph(view) {
  const common = 'graph [bgcolor="white", pad="0.25", nodesep="0.45", ranksep="0.75", splines="polyline", outputorder="edgesfirst", fontname="Arial"]; node [fontname="Arial", fontsize=14, margin="0.08,0.06", penwidth=1.1]; edge [fontname="Arial", fontsize=11, color="#5B6775", fontcolor="#334155", penwidth=1.1, arrowsize=0.7];';
  const declarations = [];
  const inScope = [];
  const outside = [];
  for (const id of view.nodes) {
    const node = elements[id];
    const focused = node.parent === view.scope || id === view.scope;
    const context = !focused && node.type !== 'Pessoa';
    const component = node.type === 'Componente';
    const fill = context ? '#E9EDF2' : component ? '#DDEBFA' : node.type === 'Pessoa' ? '#08427B' : '#1168BD';
    const foreground = context || component ? '#17324D' : '#FFFFFF';
    const shape = node.type === 'Container de dados' ? 'cylinder' : node.type === 'Pessoa' ? 'ellipse' : 'box';
    declarations.push(`${id} [shape=${shape}, style="filled", color="${context ? '#9AA7B6' : '#1C5D99'}", fillcolor="${fill}", fontcolor="${foreground}", label=<${label(node, view.level==='C1' && focused ? 340 : 210)}>];`);
    (focused && id !== view.scope ? inScope : outside).push(id);
  }
  const edges = view.edges.map(e => `${e.from} -> ${e.to} [label=${quote(wrap(e.label, 26).join('\n') + (e.technology ? '\n['+e.technology+']' : ''))}, style=${e.async ? 'dashed' : 'solid'}];`);
  let boundary = view.level === 'C1' ? '' : `subgraph cluster_scope { label=${quote(elements[view.scope].name+' · '+(view.level==='C2'?'Sistema de software':'Container'))}; labelloc="t"; labeljust="l"; fontname="Arial"; fontsize=16; fontcolor="#364152"; color="#8591A0"; style="rounded,dashed"; margin=25; ${inScope.join(';')}; }`;
  if(view.deployment) boundary = `subgraph cluster_host {label="Computador local · ambiente de desenvolvimento";fontname="Arial";fontsize=17;color="#8591A0";style="rounded,dashed"; margin=25; subgraph cluster_browser {label="Navegador · Frontend Web";color="#B5C0CD";spa;} subgraph cluster_docker {label="Docker Desktop / Linux containers · projeto dev_ops_af";fontname="Arial";fontsize=16;color="#8591A0";style="rounded,dashed";margin=25; web;core;ml;ai;worker;broker;ollama;init;prometheus;grafana;models;subgraph cluster_postgres {label="Container postgres:5432 · um processo PostgreSQL";color="#B5C0CD";coredb;vectordb;}}}`;
  const layout = view.level==='C1' ? `graph [nodesep="0.8",ranksep="0.85"]; {rank=same; ${view.nodes.filter(id=>elements[id].type==='Pessoa').join(';')};}` : '';
  return `digraph ${view.id.replaceAll('-','_')} { rankdir=${view.level==='C3'?'TB':view.direction}; ${common}\n${declarations.join('\n')}\n${boundary}\n${layout}\n${edges.join('\n')}\n}`;
}
function svgDocument(id, title, scope, dot, code = false) {
  const raw = viz.renderString(dot, {format:'svg', engine:'dot'});
  const dimension = raw.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const width = Math.max(1000, Math.ceil(dimension[2]));
  const height = Math.ceil(dimension[3]);
  const inner = raw.slice(raw.indexOf('>', raw.indexOf('<svg')) + 1, raw.lastIndexOf('</svg>'));
  if(code) {
    const totalHeight=height+300;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}" role="img" aria-labelledby="title desc"><title id="title">${esc('C4 — Nível 4 | '+title)}</title><desc id="desc">${esc(scope+'. '+codeLegend.join('. '))}</desc><rect width="100%" height="100%" fill="white"/><g font-family="Arial,sans-serif" fill="#17324D"><text x="26" y="25" font-size="14">FORMA / C4 — NÍVEL 4 / DIAGRAMA DE CÓDIGO</text><text x="26" y="58" font-size="24" font-weight="bold">${esc(title)}</text><text x="26" y="85" font-size="14">${esc(scope)} · Implementado · revisão ${revision}</text></g><g transform="translate(${(width-dimension[2])/2},108)">${inner}</g><g font-family="Arial,sans-serif" font-size="12" fill="#334155"><line x1="26" x2="${width-26}" y1="${height+130}" y2="${height+130}" stroke="#D7DEE7"/>${codeLegend.map((line,i)=>`<text x="26" y="${height+155+i*22}">${esc(line)}</text>`).join('')}<text x="26" y="${height+265}" fill="#526174">${esc(id)} · Visão de referência com colaboradores; vistas focadas em apresentacao/c4.md</text></g></svg>\n`;
  }

  const legend = code ? 'Azul: código em foco · cinza: colaborador ou biblioteca · <<module>>: arquivo Python' : id==='c1-contexto' ? 'Elipses: papéis de pessoas · bloco azul central: um único sistema · os perfis compartilham a aplicação' : 'Azul: elemento em foco · cinza: dependência fora do zoom · tipo explícito no bloco · cilindro: dados';
  const relationships = code ? 'UML: contínua = associação / chamada · tracejada = dependência · + público · - privado · ~ pacote · # protegido' : id==='c1-contexto' ? 'Setas: objetivos de uso de cada papel · diferenças de permissão não representam interfaces independentes' : 'Seta: cliente/dependente → dependência · tracejada: relação AMQP · borda tracejada: limite do escopo';
  const offset = (width-dimension[2])/2;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height+218}" viewBox="0 0 ${width} ${height+218}" role="img" aria-labelledby="title desc">
<title id="title">${esc(title)}</title><desc id="desc">${esc(scope)}. ${esc(legend)}. ${esc(relationships)}</desc>
<rect width="100%" height="100%" fill="#FFFFFF"/>
<g font-family="Arial, sans-serif" fill="#17324D"><text x="26" y="25" font-size="11" letter-spacing="2">FORMA / ARQUITETURA DE SOFTWARE</text><text x="26" y="58" font-size="24" font-weight="bold">${esc(title)}</text><text x="26" y="85" font-size="13">${esc(scope)} · Implementado · revisão ${revision} · v${version}</text></g>
<g transform="translate(${offset},108)">${inner}</g>
<g font-family="Arial, sans-serif" font-size="12" fill="#334155"><line x1="26" x2="${width-26}" y1="${height+130}" y2="${height+130}" stroke="#D7DEE7"/><text x="26" y="${height+153}">${esc(legend)}</text><text x="26" y="${height+176}">${esc(relationships)}</text><text x="26" y="${height+199}" fill="#526174">${esc(id)} · Fontes versionadas: tools/model.mjs e source/c4-codigo-*.mmd</text></g></svg>\n`;
}
function mmd(view) {
  const lines = ['---', `title: ${quote(view.title)}`, '---', `flowchart ${view.direction}`];
  for (const id of view.nodes) {
    const n=elements[id];
    const text = `${n.name}<br/>[${n.type}${n.technology?' · '+n.technology:''}]<br/>${n.description}`.replaceAll('"',"'");
    lines.push(n.type==='Container de dados' ? `  ${id}[("${text}")]` : n.type==='Pessoa' ? `  ${id}(["${text}"])` : `  ${id}["${text}"]`);
  }
  const scoped=view.nodes.filter(id=>elements[id].parent===view.scope);
  if(view.deployment) {
    lines.push('  subgraph host["Computador local · ambiente de desenvolvimento"]',
      '    subgraph browser["Navegador · Frontend Web"]','      spa','    end',
      '    subgraph docker["Docker Desktop / Linux containers · projeto dev_ops_af"]',
      ...['web','core','ml','ai','worker','broker','ollama','init','prometheus','grafana','models'].map(id=>'      '+id),
      '      subgraph postgres["Container postgres:5432 · um processo PostgreSQL"]','        coredb','        vectordb','      end','    end','  end');
  } else if(view.level!=='C1') lines.push(`  subgraph scope["${elements[view.scope].name} · ${view.level==='C2'?'Sistema de software':'Container'}"]`,...scoped.map(id=>'    '+id),'  end');
  for (const e of view.edges) lines.push(`  ${e.from} ${e.async?'-.->':'-->'}|"${e.label}${e.technology?' ['+e.technology+']':''}"| ${e.to}`);
  lines.push('  classDef focus fill:#1168BD,color:#FFFFFF,stroke:#1C5D99','  classDef component fill:#DDEBFA,color:#17324D,stroke:#1C5D99','  classDef context fill:#E9EDF2,color:#17324D,stroke:#9AA7B6','  classDef person fill:#08427B,color:#FFFFFF,stroke:#1C5D99');
  for(const id of view.nodes) {
    const node=elements[id];
    const focused=node.parent===view.scope || id===view.scope;
    lines.push(`  class ${id} ${node.type==='Pessoa'?'person':!focused?'context':node.type==='Componente'?'component':'focus'}`);
  }
  return lines.join('\n')+'\n';
}
async function output(file, content) {
  if (check) {
    let existing; try { existing=await fs.readFile(file,'utf8'); } catch { existing=''; }
    if(existing!==content) errors.push(`Gerado desatualizado: ${path.relative(root,file)}`);
  } else await fs.writeFile(file,content,'utf8');
}
for (const element of Object.values(elements)) for(const source of element.sources) {
  try { await fs.access(path.join(root,source)); } catch { errors.push(`Fonte inexistente: ${source}`); }
}
for(const view of views) {
  if(!view.title || !view.scope || !elements[view.scope]) errors.push(`Metadados ausentes: ${view.id}`);
  for(const id of view.nodes) if(!elements[id]) errors.push(`Elemento ausente: ${view.id}/${id}`);
  for(const e of view.edges) if(!e.label || !view.nodes.includes(e.from)||!view.nodes.includes(e.to)) errors.push(`Relação inválida: ${view.id}`);
  const source=mmd(view); await mermaid.parse(source);
  await output(path.join(sources,view.id+'.mmd'),source);
  await output(path.join(assets,view.id+'.svg'),svgDocument(view.id,view.title,`Escopo: ${elements[view.scope].name}`,graph(view)));
  catalog.push({id:view.id,title:view.title,level:view.level});
}

// Code-level UML has its own authored sources; images are derived, never edited.
const codeTitles=['Código — coordenação do agente','Código — outbox e mensageria','Código — indexação e RAG','Código — orientação e plano autorizado','Código — motor de ML e colaboradores','Código — funções do frontend'];
const codeScopes=['Componente Coordenação do agente / Core','Componente Mensageria de treinamento / Core','Componente Indexação e RAG / AI Orchestrator','Componente Orientação e propostas / AI Orchestrator','Componente Runtime de inferência / ML API','Componente Área da AF / Frontend Web'];
for(let index=0;index<codeTitles.length;index++) {
  const text=await fs.readFile(path.join(sources,'c4-codigo-'+(index+1)+'.mmd'),'utf8');
  await mermaid.parse(text);
  const id='c4-codigo-'+(index+1);
  const diagram=await mermaid.mermaidAPI.getDiagramFromText(text);
  let dot;
  if(text.trimStart().startsWith('classDiagram')) {
    dot=(await codeView(root,mermaid,referenceCodeScenes[index],{reference:true})).dot;
  } else {
    const defs=[...text.matchAll(/^\s*(\w+)\["([^\n]+)"\]/gm)];
    const edges=[...text.matchAll(/^\s*(\w+)\s*-->\s*(?:\|"([^"]+)"\|\s*)?(\w+)/gm)];
    const focus=new Set(['AF','LOGIN','LEARN','DOC','AGENT','TRAIN','RUN']);
    dot=`digraph code {rankdir=TB;graph[bgcolor="white",pad="0.25",nodesep="0.4",ranksep="0.7"];node[shape=box,style=filled,fontname="Arial",fontsize=13,margin="0.18"];edge[fontname="Arial",fontsize=11,color="#5B6775",fontcolor="#334155",arrowsize=0.7];${defs.map(m=>`${m[1]}[label=${quote(m[2].replaceAll('<br/>','\n'))},fillcolor="${focus.has(m[1])?'#DDEBFA':'#EDF0F4'}",color="#7E94AB"];`).join('\n')}subgraph cluster_component{label="Área da AF · Componente C3 / Frontend Web";fontname="Arial";fontsize=16;color="#175B99";style="rounded,dashed";margin=20;${[...focus].join(';')};}${edges.map(m=>`${m[1]} -> ${m[3]}[label=${quote(m[2]||'invoca / coordena')}];`).join('\n')}}`;

  }
  await output(path.join(sources,id+'.mmd'),text);
  await output(path.join(assets,id+'.svg'),svgDocument(id,codeTitles[index], 'Escopo: '+codeScopes[index],dot,true));
  catalog.push({id,title:codeTitles[index],level:'C4'});
}

// Parse all other native Mermaid views (dynamic and deployment) too.
for(const filename of [...(await fs.readdir(directory)).filter(x=>x.endsWith('.md')&&x!=='04-codigo.md'), '../arquitetura-destino.md']) {
  const content=await fs.readFile(path.join(directory,filename),'utf8');
  for(const match of content.matchAll(/^```mermaid\s*\r?\n([\s\S]*?)^```/gm)) await mermaid.parse(match[1]);
}
catalog.sort((a,b)=>['C1','C2','C3','C4','D1'].indexOf(a.level)-['C1','C2','C3','C4','D1'].indexOf(b.level));
await output(path.join(assets,'catalog.json'),JSON.stringify(catalog,null,2)+'\n');
await output(path.join(directory,'galeria.html'),gallery(catalog,revision));
if(errors.length) { console.error(errors.join('\n')); process.exitCode=1; }
else console.log(`${check?'Conferidos':'Gerados'} ${catalog.length} SVGs e fontes Mermaid; catálogo e relações válidos.`);
