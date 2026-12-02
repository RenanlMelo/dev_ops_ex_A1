import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {elements, revision} from './model.mjs';
import {styles,variants,compact,classes} from './variants-model.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../..');
const directory=path.join(root,'docs/af/c4/variacoes');
const check=process.argv.includes('--check');
const errors=[];
const extraElements={};
export function addElements(values){Object.assign(extraElements,values);}
export const renderErrors=errors;
const dom=new JSDOM('<html><body></body></html>');
globalThis.window=dom.window;globalThis.document=dom.window.document;
const {default:mermaid}=await import('mermaid');
mermaid.initialize({startOnLoad:false,securityLevel:'strict'});
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const wrap=(value,limit)=>{
  const lines=[];let line='';
  for(const word of String(value).split(/\s+/)){
    if(line && (line+' '+word).length>limit){lines.push(line);line='';}
    if(word.length>limit){if(line){lines.push(line);line='';}for(let i=0;i<word.length;i+=limit)lines.push(word.slice(i,i+limit));}
    else line+=(line?' ':'')+word;
  }
  if(line)lines.push(line);return lines;
};
const lines=(text,x,y,size=16,max=30,anchor='middle',weight=400,color='#334155',family='Arial, sans-serif')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${color}">${wrap(text,max).map((line,i)=>`<tspan x="${x}" dy="${i?size*1.25:0}">${esc(line)}</tspan>`).join('')}</text>`;
export function data(id){if(extraElements[id])return extraElements[id];if(classes[id])return classes[id];if(!elements[id])throw new Error('Unknown identity '+id);return {...elements[id],...(compact[id]||{})};}

function nodeMarkup(n,v,color){
  const item=data(n.id),center=n.x+n.w/2;
  if(item.type==='Pessoa')return `<g><circle cx="${center}" cy="${n.y+24}" r="18" fill="${color}"/><path d="M ${center-38} ${n.y+81} Q ${center-38} ${n.y+49} ${center} ${n.y+49} Q ${center+38} ${n.y+49} ${center+38} ${n.y+81} Z" fill="${color}"/>${lines(item.name,center,n.y+110,22,25,'middle',600)}${lines('[Pessoa · papel de usuário]',center,n.y+136,14,40)}${lines(item.description,center,n.y+160,16,38)}</g>`;
  const code=Array.isArray(item.methods),outside=v.level==='C3' && item.parent!==(v.scope||'core');
  const fill=outside?'#F0F2F5':v.style==='camadas'?'#FFFFFF':'#EFF5FB';
  let svg=`<g><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${code||v.style==='camadas'?2:9}" fill="${fill}" stroke="${outside?'#98A2B3':color}" stroke-width="1.4"/>`;
  if(code){
    svg+=lines(item.name,center,n.y+28,18,32,'middle',600)+lines('['+item.type+']',center,n.y+49,13,40);
    svg+=`<line x1="${n.x}" x2="${n.x+n.w}" y1="${n.y+63}" y2="${n.y+63}" stroke="#AAB8C7"/>`;
    let y=n.y+88;
    for(const method of item.methods){for(const line of wrap(method,32)){svg+=lines(line,n.x+13,y,14,50,'start',400,'#243B53','Consolas, monospace');y+=19;}}
    if(y>n.y+n.h+2)errors.push('Class text exceeds its box: '+v.id+'/'+n.id);
  }else{
    const max=Math.floor((n.w-22)/10.5),names=wrap(item.name,max);
    svg+=lines(item.name,center,n.y+28,20,max,'middle',600);
    const typeY=n.y+28+(names.length-1)*25+22;
    const technology=v.level==='C3'?item.technology?.split(' / ')[0]:item.technology;
    const type='['+item.type+']'+(technology?' · '+technology:'');
    const types=wrap(type,Math.floor((n.w-20)/7));
    svg+=lines(type,center,typeY,13,Math.floor((n.w-20)/7));
    const bodyY=typeY+(types.length-1)*16.25+23;
    const descriptions=wrap(item.description,Math.floor((n.w-24)/8));
    svg+=lines(item.description,center,bodyY,16,Math.floor((n.w-24)/8));
    if(bodyY+(descriptions.length-1)*20>n.y+n.h-6)errors.push('Node text exceeds its box: '+v.id+'/'+n.id);
  }
  return svg+'</g>';
}
function edgeMarkup(edge,v,color,index){
  const [x,y]=edge.labelAt,words=wrap(edge.label,edge.label.includes('(')?22:11);
  if(edge.protocol)words.push(...wrap('['+edge.protocol+']',13));
  const width=Math.max(...words.map(x=>x.length))*6.7+12,height=words.length*19+10;
  const line=`<polyline points="${edge.points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.6" ${edge.protocol==='AMQP'?'stroke-dasharray="6 4"':''} marker-end="url(#arrow)"/>`;
  const label=`<g aria-label="${esc(edge.label+(edge.protocol?' '+edge.protocol:''))}"><rect x="${x-width/2}" y="${y-height/2}" width="${width}" height="${height}" rx="3" fill="#FFFFFF"/>${words.map((word,i)=>lines(word,x,y-height/2+18+i*19,14,80)).join('')}</g>`;
  return {line,label};
}
export function render(v){
  const style=styles.find(x=>x.id===v.style),color=style.color;
  const edges=v.edges.map((e,i)=>edgeMarkup(e,v,color,i));
  let boundary='';
  if(v.boundary){const [x,y,w,h,title]=v.boundary;boundary=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="none" stroke="#B6C2CF" stroke-width="1.2" stroke-dasharray="7 5"/>${lines(title,v.style==='camadas'?x+w-14:x+14,y+23,14,100,v.style==='camadas'?'end':'start')}`;}
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${v.width}" height="${v.height}" viewBox="0 0 ${v.width} ${v.height}" role="img" aria-labelledby="title description"><title id="title">${esc(v.level+' — '+v.title)}</title><desc id="description">${esc(v.subtitle+'. '+v.note)}</desc><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${color}"/></marker></defs><rect width="100%" height="100%" fill="#FFFFFF"/>${lines('FORMA / '+style.name+' / '+v.level,30,30,14,100,'start',600,color)}${lines(v.title,30,67,28,100,'start',600,'#17324D')}${lines(v.subtitle+' · Implementação atual · '+revision,30,94,15,120,'start')}${boundary}${edges.map(e=>e.line).join('')}${v.nodes.map(n=>nodeMarkup(n,v,color)).join('')}${edges.map(e=>e.label).join('')}<line x1="30" x2="${v.width-30}" y1="${v.height-64}" y2="${v.height-64}" stroke="#D8E0E8"/>${lines(v.note,30,v.height-43,13,150,'start')}${lines(v.level==='C4'?'Setas: chamadas / dependências entre classes · + público · ~ pacote · - privado':'Setas: cliente → dependência · tracejado: AMQP · borda tracejada: escopo · operador técnico: C2 de observabilidade',30,v.height-19,13,170,'start')}</svg>\n`;
}
export function source(v){
  if(v.level==='C4'){
    return 'classDiagram\n    direction '+(v.style==='camadas'?'TB':'LR')+'\n'+v.nodes.map(n=>`    class ${n.id}["${data(n.id).name}"] {\n${data(n.id).type.startsWith('Interface')?'        <<interface>>\n':data(n.id).type.includes('Python')?'        <<module>>\n':''}${data(n.id).methods.map(method=>'        '+method).join('\n')}\n    }`).join('\n')+'\n'+v.edges.map(e=>`    ${e.from} --> ${e.to} : ${e.label}`).join('\n')+'\n';
  }
  let content='---\ntitle: '+JSON.stringify(v.title)+'\n---\nflowchart '+(v.style==='camadas'?'TB':'LR')+'\n';
  for(const n of v.nodes){const d=data(n.id),label=`${d.name}<br/>[${d.type}${d.technology?' · '+d.technology:''}]<br/>${d.description}`;content+=`    ${n.id}["${label}"]\n`;}
  if(v.boundary){const nodes=v.nodes.filter(n=>v.level!=='C3'||data(n.id).parent===(v.scope||'core')).map(n=>'        '+n.id).join('\n');content+=`    subgraph scope["${v.boundary[4]}"]\n${nodes}\n    end\n`;}
  for(const e of v.edges)content+=`    ${e.from} ${e.protocol==='AMQP'?'-.->':'-->'}|"${e.label}${e.protocol?' ['+e.protocol+']':''}"| ${e.to}\n`;
  return content;
}
async function output(file,content){const target=path.join(directory,file);if(check){let old='';try{old=await fs.readFile(target,'utf8');}catch{}if(old!==content)errors.push('Generated variant is outdated: '+file);}else await fs.writeFile(target,content,'utf8');}
export const checkMermaid=content=>mermaid.parse(content);
if(path.resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
await fs.mkdir(path.join(directory,'assets'),{recursive:true});await fs.mkdir(path.join(directory,'source'),{recursive:true});
for(const view of variants){
  for(const n of view.nodes){const d=data(n.id);if(n.x<0||n.y<0||n.x+n.w>view.width||n.y+n.h>view.height-64)errors.push('Box exceeds canvas: '+view.id+'/'+n.id);for(const source of d.sources||[d.source]){if(source)await fs.access(path.join(root,source));}}
  for(const edge of view.edges)if(!view.nodes.some(n=>n.id===edge.from)||!view.nodes.some(n=>n.id===edge.to))errors.push('Invalid edge: '+view.id);
  const mmd=source(view);await mermaid.parse(mmd);
  await output('assets/'+view.id+'.svg',render(view));await output('source/'+view.id+'.mmd',mmd);
}
const catalog=variants.map(({nodes,edges,...view})=>({...view,nodes:nodes.map(n=>n.id),edges:edges.map(({from,to,label,protocol})=>({from,to,label,protocol}))}));
await output('catalog.json',JSON.stringify(catalog,null,2)+'\n');
const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FORMA — Variações C4</title><style>*{box-sizing:border-box}body{margin:0;background:#f4f6f9;color:#17324d;font:17px/1.5 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:24px}header{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}h1{font-size:26px;margin:0}p{margin:8px 0}nav{display:flex;flex-wrap:wrap;gap:10px;margin:20px 0}button,a{font:inherit}button{border:1px solid #b7c6d6;background:white;color:#17324d;padding:10px 16px;border-radius:6px;cursor:pointer}button[aria-pressed=true]{background:#17324d;color:white}a{color:#175b99}#view{background:white;border:1px solid #d6dee8}#view img{display:block;width:100%;height:auto}.meta{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:16px 0}.meta a{margin-left:18px}:focus-visible{outline:3px solid #c98817;outline-offset:3px}@media(max-width:600px){main{padding:12px}button{padding:9px}h1{font-size:23px}}</style></head><body><main><header><div><h1>Variações da arquitetura C4</h1><p>Mesma implementação · layouts com menos informação por vista</p></div><a href="README.md">Guia das alternativas</a></header><nav aria-label="Estilo" id="styles"></nav><p id="description"></p><nav aria-label="Nível C4" id="levels"></nav><div class="meta"><strong id="title"></strong><span><a id="svg" target="_blank">Abrir em tamanho original</a><a id="source">Mermaid</a></span></div><div id="view"><img id="image" alt=""></div><p id="note"></p><p><a href="../galeria.html">Documentação completa da implementação</a> · <a href="../../arquitetura-destino.md">Destino com seis serviços</a></p></main><script>const styles=${JSON.stringify(styles)},views=${JSON.stringify(catalog)};let selectedStyle='apresentacao',level='C2';function show(){const view=views.find(v=>v.style===selectedStyle&&v.level===level);document.getElementById('description').textContent=styles.find(s=>s.id===selectedStyle).description;document.getElementById('title').textContent=view.level+' · '+view.title;document.getElementById('image').src='assets/'+view.id+'.svg';document.getElementById('image').alt=view.title;document.getElementById('svg').href='assets/'+view.id+'.svg';document.getElementById('source').href='source/'+view.id+'.mmd';document.getElementById('note').textContent=view.note;for(const b of document.querySelectorAll('[data-style]'))b.setAttribute('aria-pressed',String(b.dataset.style===selectedStyle));for(const b of document.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',String(b.dataset.level===level));location.hash=view.id;}for(const style of styles){const b=document.createElement('button');b.type='button';b.textContent=style.name;b.dataset.style=style.id;b.onclick=()=>{selectedStyle=style.id;show()};document.getElementById('styles').appendChild(b)}for(const item of ['C1','C2','C3','C4']){const b=document.createElement('button');b.type='button';b.textContent=({C1:'C1 · Contexto',C2:'C2 · Containers',C3:'C3 · Componentes',C4:'C4 · Código'})[item];b.dataset.level=item;b.onclick=()=>{level=item;show()};document.getElementById('levels').appendChild(b)}const first=views.find(v=>v.id===location.hash.slice(1));if(first){selectedStyle=first.style;level=first.level}show();</script></body></html>\n`;
await output('comparar.html',html);
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}else console.log(`${check?'Conferidas':'Geradas'} ${variants.length} variações C4: SVG, Mermaid e comparador.`);
}
