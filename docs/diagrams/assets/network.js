const svg = document.querySelector('#graph');
const ns = 'http://www.w3.org/2000/svg';
function shape(tag, attributes, parent) {
  const element = document.createElementNS(ns, tag);
  for (const [name,value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}
const clusters = [
  ['doc','Documents',168,294,'#95b8da'],
  ['skill','Skills',500,150,'#72cbff'],
  ['playbook','Playbooks',833,137,'#c5a2ff'],
  ['principle','Principles',1030,411,'#ffa780'],
  ['prompt','Prompts',480,500,'#f6ce76'],
  ['family','Principle families',810,514,'#e78abd'],
  ['automation','Automation pack',631,395,'#62e2b1'],
  ['agent','Subagents',658,270,'#e4f992'],
];
const positions = new Map();
const degrees = new Map();
for (const {from,to} of connections.values()) {
  for (const endpoint of [from,to]) degrees.set(endpoint,(degrees.get(endpoint) || 0)+1);
}
const lines = shape('g',{},svg);
const dots = shape('g',{},svg);
const labelsLayer = shape('g',{},svg);
for (const [type,label,cx,cy,color] of clusters) {
  const items = [...entities.values()].filter(n=>n.type===type)
    .sort((a,b)=>degrees.get(b.id)-degrees.get(a.id) || a.id.localeCompare(b.id));
  let top = cy;
  items.forEach((item,i)=>{
    const radius = 14*Math.sqrt(i), angle = i*2.39996323;
    const x=cx+radius*Math.cos(angle), y=cy+radius*Math.sin(angle);
    top=Math.min(top,y);
    const a=shape('a',{href:'relationships.html#'+encodeURI(item.id),'aria-label':item.title},dots);
    shape('title',{},a).textContent=item.title+' · '+degrees.get(item.id)+' connections';
    shape('circle',{class:'node',cx:x,cy:y,r:4+Math.min(6,Math.log2(1+degrees.get(item.id))),fill:color},a);
    positions.set(item.id,{x,y,a});
    a.onmouseenter=a.onfocus=()=>highlight(item);
    a.onmouseleave=a.onblur=()=>highlight(null);
  });
  shape('text',{x:cx,y:top-17,'text-anchor':'middle','font-size':19},labelsLayer).textContent=label+' · '+items.length;
}
const wires=[];
for (const edge of connections.values()) {
  const a=positions.get(edge.from), b=positions.get(edge.to);
  const line=shape('line',{class:'line',x1:a.x,y1:a.y,x2:b.x,y2:b.y},lines);
  wires.push({edge,line});
}
const detail=document.querySelector('#detail'), hint=detail.textContent;
function highlight(item) {
  const neighbors=new Set(item?[item.id]:[]);
  for(const {edge,line} of wires){
    const active=item && (edge.from===item.id || edge.to===item.id);
    line.classList.toggle('active',Boolean(active));
    line.classList.toggle('dim',Boolean(item && !active));
    if(active){neighbors.add(edge.from);neighbors.add(edge.to);}
  }
  for(const [id,{a}] of positions)a.classList.toggle('dim',Boolean(item && !neighbors.has(id)));
  detail.textContent=item ? item.title+' · '+item.type+' · '+degrees.get(item.id)+' connections' : hint;
}
document.querySelector('#counts').textContent=positions.size+' nodes · '+wires.length+' directed relationships · larger dots have more connections';
