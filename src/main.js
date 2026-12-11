import {World,dispose} from './world.js';
import {factories,modes,caption} from './processes.js';
import {about} from './about.js';
import {icon,views,scenes,$,action,closeBtn} from './ui.js';
import {catalog} from './catalog.js';
import {Lens} from './lens.js';

const canvas=$('#microscope');
if(!canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})){
  document.querySelector('main').innerHTML='<div class="unavailable"><h1>Cell Explorer</h1><p>This model needs WebGL 2. Enable graphics acceleration or open it in a browser with WebGL 2 support.</p></div>';
  throw new Error('WebGL 2 is unavailable');
}
const world=new World(canvas);
const lens=new Lens(world,focus);
const scrub=$('#scrub input');
let scrubbing=false, resumeOnClose=false;
const short={transport:'Secretion',motor:'Motors',uptake:'Uptake',breakdown:'Breakdown'};
const moments={chromosomes:.41,poles:.29,spindle:.43,daughter:.97,cleavage:.84,peptides:.65,ubiquitin:.21,unfolding:.28};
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
let e, time=0, speed=1, playing=world.motion, previous=0;
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
$('#views').innerHTML=views.map(([key,title,s])=>`<button data-view="${key}">${icon(s)}${title}</button>`).join('');

function load(id) {
  if(!factories[id])return;
  releaseHold();
  if(e) {dispose(e.root);world.layer.remove(e.root)}
  e=factories[id]();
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
  $('#scale').hidden=id!=='cell';
  $('#scrub').hidden=id==='cell';
  $('#hint').innerHTML=id==='cell'?icon('move')+'Drag to rotate &nbsp;·&nbsp; '+(matchMedia('(pointer:coarse)').matches?'Pinch':'Scroll')+' to zoom':'';
  for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.dataset.view===(siblings[0]||id));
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
$('#brand').onclick=()=>load('cell');
$('#full').hidden=!document.fullscreenEnabled;
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.onfullscreenchange=()=>action($('#full'),document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'Exit full screen':'Full screen');
document.addEventListener('click',ev=>{
  const button=ev.target.closest('button');
  if(button?.dataset.view)load(button.dataset.view);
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
  const dt=Math.min(.075,(now-previous)/1000);previous=now;
  const running=playing&&!scrubbing&&!$('#info').open;
  if(!running&&!dirty&&Math.abs(lens.targetZoom-lens.zoom)<.0001&&lens.center.distanceToSquared(lens.offset())<.01){
    requestAnimationFrame(frame);
    return;
  }
  dirty=false;
  if(running)time+=dt*speed;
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
  world.render(time);
  requestAnimationFrame(frame);
}
window.onresize=()=>{world.resize();lens.resize()};
load('cell');
playback();
requestAnimationFrame(frame);
