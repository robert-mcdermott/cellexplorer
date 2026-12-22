import {World,dispose} from './world.js';
import {factories,modes,caption} from './processes.js';
import {about} from './about.js';
import {icon,views,scenes,$,action,closeBtn} from './ui.js';
import {catalog} from './catalog.js';
import {Lens} from './lens.js';

const canvas=$('#microscope');
if(!canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'})){
  document.querySelector('main').innerHTML='<div class="unavailable"><h1>Cell Explorer</h1><p>This model needs WebGL 2. Enable graphics acceleration or open it in a browser with WebGL 2 support.</p></div>';
  throw new Error('WebGL 2 is unavailable');
}
const world=new World(canvas);
const lens=new Lens(world,focus);
const scrub=$('#scrub input');
let scrubbing=false, resumeOnClose=false;
const short={transport:'Secretion',motor:'Motors',uptake:'Uptake',breakdown:'Breakdown'};
const moments={chromosomes:.33,poles:.33,spindle:.33,daughter:.72,cleavage:.60,peptides:.30,ubiquitin:.30,unfolding:.42};
function releaseHold(){
  if(resumeOnClose){playing=true;resumeOnClose=false;playback()}
}
scrub.onpointerdown=()=>{scrubbing=true};
scrub.onpointerup=scrub.onpointercancel=scrub.onlostpointercapture=()=>{scrubbing=false};
scrub.oninput=()=>{time=+scrub.value/1000*(e.duration-.0001)};
$('#help').onclick=()=>{closeMenus();$('#info').showModal()};
$('#info').innerHTML=about;
$('#info .close').onclick=()=>$('#info').close();
$('#info').querySelectorAll('a').forEach(link=>{link.target='_blank';link.rel='noopener noreferrer'});
let e, time=0, speed=1, playing=world.motion, previous=performance.now();
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
$('#views').innerHTML=views.map(([key,title,s])=>`<button data-view="${key}">${icon(s)}${title}</button>`).join('');

// Which structure in the cell each process belongs to. Changing scale moves
// the camera through that structure.
const doorway={replication:'chromatin',transcription:'chromatin',translation:'ribosome',breakdown:'proteasome',
  transport:'golgi',uptake:'membrane',motor:'microtubules',energy:'mitochondrion',division:null};
let voyage=null;
function travel(id) {
  if(!factories[id])return;
  if(!e||!world.motion||document.hidden)return load(id);
  if(id===e.id&&!voyage){focus(null);return}
  closeMenus();
  $('#details').hidden=true;
  document.body.classList.remove('focused');
  $('#caption').hidden=true;
  const inward=e.id==='cell'?1:id==='cell'?-1:0;
  mark(id);
  if(voyage&&!voyage.arrived){voyage.id=id;return}
  if(inward>0)lens.aim=e.parts.find(p=>p.key===doorway[id])||null;
  voyage={id,inward,from:e.id,clock:0,arrived:false};
}
const eased=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function voyageFrame(dt) {
  const v=voyage;
  v.clock+=dt;
  if(!v.arrived) {
    const k=Math.min(1,v.clock/(v.inward?.92:.46));
    lens.dive=v.inward>0?1+7*k**3.2:v.inward<0?1-.62*eased(k):1+.22*k*k;
    v.rush=v.inward>0?k**2.6:v.inward<0?0:k*.18;
    v.veil=eased((k-.52)/.48);
    if(k<1)return;
    const {from,inward}=v;
    load(v.id);
    voyage=v;
    v.arrived=true;v.clock=0;
    if(inward<0) {
      lens.aim=e.parts.find(p=>p.key===doorway[from])||null;
      lens.dive=6;lens.frame(9,time);lens.aim=null;
    }
    return;
  }
  const k=Math.min(1,v.clock/(v.inward?1.35:.8)),out=1-(1-k)**3.2;
  lens.dive=v.inward<0?6**(1-out):v.inward>0?.42+.58*out:.86+.14*out;
  v.rush=v.inward>0?.5*(1-out)**2:v.inward<0?.8*(1-out)**2:0;
  v.veil=1-eased(k*2.1);
  if(k>=1){voyage=null;lens.dive=1}
}
function mark(id) {
  const siblings=modes[id]||[];
  for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.dataset.view===(siblings[0]||id));
}
function load(id) {
  if(!factories[id])return;
  voyage=null;lens.aim=null;lens.dive=1;
  releaseHold();
  if(e) {dispose(e.root);world.layer.remove(e.root)}
  e=factories[id]();
  world.enter({mood:e.mood,distant:id==='cell'||id==='division'});
  time=0;
  e.update(time);
  const [title,location]=scenes[id];
  $('h1').textContent=title;
  $('#phase').textContent=location;
  $('#details').hidden=true;
  $('#caption').hidden=id==='cell';
  const siblings=modes[id]||[];
  $('#variants').innerHTML=siblings.map(x=>'<button data-view="'+x+'" aria-pressed="'+(x===id)+'">' + (short[x]||scenes[x][0]) +'</button>').join('');
  document.body.dataset.scene=id;
  document.body.classList.remove('focused');
  $('#index span').textContent=id==='cell'?'Organelles':'Structures';
  $('#scale').hidden=!e.nm;
  $('#scrub').hidden=id==='cell';
  $('#hint').innerHTML=id==='cell'?icon('move')+'Drag to rotate &nbsp;·&nbsp; '+(matchMedia('(pointer:coarse)').matches?'Pinch':'Scroll')+' to zoom':'';
  mark(id);
  lens.load(e);
  closeMenus();
}
function focus(key) {
  const panel=$('#details');
  closeMenus();
  releaseHold();
  if(key && (e.id==='division'||key in moments)) {
    const part=e.parts.find(p=>p.key===key);
    if(part?.show&&!part.show()) {
      time=moments[key]*e.duration;
      e.update(time);
    }
    resumeOnClose=playing;
    playing=false;playback();
  }
  lens.reset(key);
  panel.hidden=!key;
  document.body.classList.toggle('focused',!!key);
  if(!key)return;
  const [title,color,text,related]=catalog[key];
  panel.style.setProperty('--accent',color);
  panel.innerHTML=closeBtn+`<div class="eyebrow"><i class="dot"></i>${scenes[e.id][0]}</div><h2>${title}</h2><p>${text}</p>`+
    (related?`<button data-view="${related}" class="go">${scenes[related][0]}${icon('arrow')}</button>`:'');
  panel.querySelector('.close').onclick=()=>focus(null);
}
function closeMenus() {
  $('#drawer').hidden=$('#rates').hidden=true;
  $('#speed').setAttribute('aria-expanded',false);
  $('#index').setAttribute('aria-expanded',false);
}
$('#index').onclick=()=>{
  const box=$('#drawer');
  if(!box.hidden)return closeMenus();
  closeMenus();
  box.hidden=false;
  $('#index').setAttribute('aria-expanded',true);
  box.innerHTML=closeBtn+'<h2>'+$('#index span').textContent+'</h2><label>'+icon('search')+'<input type="search" placeholder="Find a structure" aria-label="Find a structure"></label><div class="items"></div>';
  box.querySelector('.close').onclick=closeMenus;
  const search=box.querySelector('input');
  const refresh=()=>{
    const list=e.parts.filter(p=>catalog[p.key][0].toLowerCase().includes(search.value.toLowerCase()));
    box.querySelector('.items').innerHTML=list.map(({key})=>{
      const [name,color]=catalog[key];
      return `<button data-key="${key}"><i class="dot" style="--accent:${color}"></i>${name}${icon('arrow')}</button>`;
    }).join('')||'<p>No structures found</p>';
  };
  search.oninput=refresh;
  refresh();
  if(innerWidth>800)search.focus();
};
function playback(){
  action($('#play'),playing?'pause':'play',playing?'Pause animation':'Play animation');
  document.body.classList.toggle('paused',!playing);
  $('#speed').innerHTML=speed+'×'+icon('down');
  $('#rates').innerHTML=[.25,.5,1,1.5,2,4].map(r=>`<button data-rate="${r}" aria-pressed="${speed===r}">${r}×</button>`).join('');
}
$('#play').onclick=()=>{resumeOnClose=false;playing=!playing;playback()};
$('#speed').onclick=()=>{
  const visible=$('#rates').hidden;
  closeMenus();
  $('#rates').hidden=!visible;
  $('#speed').setAttribute('aria-expanded',visible);
};
$('#labels').insertAdjacentHTML('afterbegin',icon('tag'));
$('#labels').onclick=()=>{
  lens.labels=!lens.labels;
  $('#labels').setAttribute('aria-pressed',lens.labels);
};
$('#plus').onclick=()=>lens.zoomTo(1.32);
$('#minus').onclick=()=>lens.zoomTo(1/1.32);
$('#reset').onclick=()=>focus(null);
$('#brand').onclick=()=>travel('cell');
$('#full').hidden=!document.fullscreenEnabled;
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.onfullscreenchange=()=>action($('#full'),document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'Exit full screen':'Full screen');
document.addEventListener('click',ev=>{
  const button=ev.target.closest('button');
  if(button?.dataset.view)travel(button.dataset.view);
  if(button?.dataset.key)focus(button.dataset.key);
  if(button?.dataset.rate){speed=+button.dataset.rate;closeMenus();playback()}
});
document.addEventListener('pointerdown',ev=>{
  if(!ev.target.closest('#drawer,#index,.speed-wrap')) closeMenus();
  if(ev.target.closest('canvas,button'))$('#hint').style.opacity=0;
});
document.addEventListener('keydown',ev=>{
  if($('#info').open||ev.ctrlKey||ev.metaKey||ev.altKey)return;
  if(ev.key==='Escape'){
    if(!$('#drawer').hidden||!$('#rates').hidden)closeMenus();
    else focus(null);
    return;
  }
  if(ev.target.tagName==='INPUT')return;
  if(ev.code==='Space'&&ev.target.tagName!=='BUTTON'){ev.preventDefault();$('#play').click()}
  if(ev.key==='+'||ev.key==='=')lens.zoomTo(1.24);
  if(ev.key==='-')lens.zoomTo(1/1.24);
  if(ev.key.toLowerCase()==='r')focus(null);
  if(ev.key.toLowerCase()==='l')$('#labels').click();
  if(ev.key==='ArrowLeft')lens.rotate(-21,0);
  if(ev.key==='ArrowRight')lens.rotate(21,0);
  if(ev.key==='ArrowUp')lens.rotate(0,-21);
  if(ev.key==='ArrowDown')lens.rotate(0,21);
});

// A paused model only needs a new frame for an interaction or while the
// camera is still approaching its destination.
let dirty=true;
for(const event of ['click','input','pointermove','pointerleave','keydown','wheel','resize','webglcontextrestored']){
  window.addEventListener(event,()=>dirty=true,{capture:true,passive:true});
}
function frame(now) {
  const gap=Math.max(0,now-previous)/1000,dt=Math.min(.075,gap);previous=now;
  const running=playing&&!scrubbing&&!$('#info').open;
  if(!running&&!dirty&&!voyage&&!lens.busy){
    requestAnimationFrame(frame);
    return;
  }
  dirty=false;
  if(voyage)voyageFrame(dt);
  if(running){time+=dt*speed;world.measure(gap)}
  e.update(time);
  if(e.id!=='cell'){
    const f=(time%e.duration)/e.duration;
    if(!scrubbing)scrub.value=Math.round(f*1000);
    scrub.style.setProperty('--pos',f*100+'%');
    const text=caption(e.id,f);
    if($('#caption').dataset.caption!==text){
      $('#caption').innerHTML=text;
      $('#caption').dataset.caption=text;
    }
  }
  lens.frame(dt,time);
  world.render(time,{reach:lens.size*e.radius,lean:e.root.rotation,rush:voyage?.rush||0,veil:voyage?.veil||0});
  requestAnimationFrame(frame);
}
window.onresize=()=>{world.resize();lens.resize()};
load('cell');
playback();
requestAnimationFrame(frame);
