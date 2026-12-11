import {T,vec} from './art.js';
import { $,icon } from './ui.js';
import {catalog} from './catalog.js';

const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const compact=()=>innerWidth<800;
const landscape=()=>innerHeight<=590&&innerWidth>innerHeight;

export class Lens {
  constructor(world,onSelect) {
    this.world=world;
    this.onSelect=onSelect;
    this.zoom=1;
    this.pan=vec();
    this.center=vec();
    this.spin=new T.Quaternion();
    this.labels=$('#labels').getAttribute('aria-pressed')==='true';
    this.bindPointer();
    this.resize();
  }
  resize() {
    const rect=$('#viewport').getBoundingClientRect();
    this.box=rect;
    const {width:w,height:h}=rect;
    const whole=this.exhibit?.id==='cell';
    this.radius=Math.min(h*.454,w*(compact()?(whole?.43:.368):.27));
    this.mid=vec(0,innerHeight/2-rect.y-h*.496,0);
    if(compact()) this.mid.y-=h*.018;
  }
  load(exhibit) {
    this.exhibit=exhibit;
    this.resize();
    this.world.layer.add(exhibit.root);
    this.reset();
    this.zoom=this.targetZoom;
    this.center.copy(this.mid);
    this.prepare();
  }
  reset(key=null) {
    this.selected=this.exhibit.parts.find(p=>p.key===key);
    this.targetZoom=this.selected?.zoom||1;
    this.pan.set(0,0,0);
    this.spin.identity();
    this.hover=null;
    const isolate=key && this.exhibit.id==='cell';
    const branch=this.selected?.node;
    const keep=new Set();
    for(let n=branch;n;n=n.parent)keep.add(n);
    for(const obj of this.exhibit.root.children) {
      obj.visible=!isolate || keep.has(obj) ||
        key==='cytosol' || (key==='vesicle' && ['golgi','rough'].includes(obj.userData.key));
    }
    this.exhibit.inspect?.(key);
  }
  zoomTo(factor,x=innerWidth/2,y=this.box.y+this.box.height/2) {
    const prev=this.targetZoom;
    this.targetZoom=limit(prev*factor,.5,14);
    const offset=this.offset();
    const center=vec(x-innerWidth/2,innerHeight/2-y,0).sub(offset);
    this.pan.sub(center).multiplyScalar(this.targetZoom/prev).add(center);
  }
  offset() {
    const center=this.mid.clone();
    if(this.selected) {
      if(compact()&&!landscape()) center.y+=Math.min(130,this.box.height*.22);
      else center.x+=Math.min(innerWidth*.17,203);
    } else if(this.exhibit.id!=='cell'){
      center.y-=compact()?0:8;
    }
    return center;
  }
  rotate(dx,dy) {
    const amount=Math.hypot(dx,dy);
    if(!amount)return;
    const axis=vec(dy,dx,0).normalize();
    this.spin.premultiply(new T.Quaternion().setFromAxisAngle(axis,amount*1.8/this.radius)).normalize();
  }
  anchor(part) {
    const p=typeof part.anchor==='function'?part.anchor():part.anchor;
    return part.node.localToWorld(p.clone());
  }
  frame(dt,time) {
    const e=this.exhibit,root=e.root, rate=1-Math.exp(-dt*11);
    this.zoom+=(this.targetZoom-this.zoom)*rate;
    const size=this.radius*this.zoom/e.radius;
    root.scale.setScalar(size);
    const drift=e.id==='cell'?.085:0;
    root.quaternion.setFromEuler(new T.Euler(drift*Math.sin(time*.19),drift*Math.sin(time*.257),0));
    root.quaternion.premultiply(this.spin);
    this.center.lerp(this.offset(),rate);
    root.position.copy(this.center).add(this.pan);
    if(this.selected) {
      // A label often points to the edge. Orbit isolated structures around
      // their own center, keeping the label anchor for moving details.
      const centered=e.id==='cell'&&!['ribosome','pores'].includes(this.selected.key);
      const q=centered?this.selected.node.localToWorld(vec()):this.anchor(this.selected);
      root.position.sub(q.sub(root.position));
    }
    root.updateMatrixWorld(true);
    const mag=(Math.round(this.zoom*10)/10)+'×';
    if($('#magnification').textContent!==mag) $('#magnification').textContent=mag;
    if(e.id==='cell'){
      const length=5/(2**Math.round(Math.log2(this.zoom)));
      const txt=Number(length.toFixed(3))+' μm';
      const scale=$('#scale');
      if(scale.dataset.value!==txt) scale.innerHTML=txt+'<b></b>';
      scale.dataset.value=txt;
      scale.style.width=(length*size/10)+'px';
    }
    this.leaders();
  }
  prepare() {
    const svg=$('#lines');
    svg.replaceChildren();
    document.querySelectorAll('.label').forEach(b=>b.remove());
    for(const p of this.exhibit.parts) {
      const [name,color]=catalog[p.key];
      const b=document.createElement('button');
      b.className='label';
      b.innerHTML='<span class="dot"></span>'+name;
      b.style.setProperty('--accent',color);
      b.onclick=()=>this.onSelect(p.key);
      b.onpointerenter=()=>this.hover=p.key;
      b.onpointerleave=()=>this.hover=null;
      $('#leaders').append(b);
      const g=document.createElementNS('http://www.w3.org/2000/svg','g');
      g.style.setProperty('--accent',color);
      g.innerHTML='<path/><circle r="6.8"/><circle class="pin" r="3"/>';
      svg.append(g);
      p.btn=b;p.g=g;
      p.priority=({nucleus:10,rough:9,membrane:8,mitochondrion:10,golgi:9,ribosome:8})[p.key]||0;
    }
  }
  leaders() {
    const {width:w,height:h,top}=this.box;
    const small=compact();
    const visible=this.labels&&!this.selected;
    if(!visible) {
      $('#leaders').hidden=true;
      return;
    }
    $('#leaders').hidden=false;
    const whole=this.exhibit.id==='cell';
    const rows=[[],[]];
    for(const p of this.exhibit.parts) {
      const a=this.anchor(p);
      const x=w/2+a.x,y=innerHeight/2-a.y-top;
      const over=this.hover===p.key;
      const valid=(typeof p.show==='function'?p.show():true);
      const use=valid && (p.side||over) && x>8&&x<w-8&&y>4&&y<h-5;
      p.btn.hidden=!use;
      p.g.style.display=use?'':'none';
      if(!use) continue;
      p.btn.classList.toggle('active',over);
      const side=!whole&&p.side?p.side:Math.abs(x-w/2)>this.radius*.13?(x>w/2?1:-1):p.side||1;
      rows[side===1?1:0].push({p,x,y,over,ideal:y+p.lift*this.radius});
    }
    for(let i=0;i<2;i++){
      let list=rows[i];
      const titleBottom=$('.scene-heading').getBoundingClientRect().bottom-top;
      const min=landscape()&&i?66:small?titleBottom+22:i?25:titleBottom+30;
      const max=h-(whole?(small?36:18):$('#caption').offsetHeight+26);
      const gap=small?34:49;
      const capacity=Math.max(1,Math.floor((max-min)/gap)+1);
      // Drop secondary labels before they can collide on small screens.
      const portrait=small&&h>w*1.28;
      const limitCount=Math.min(capacity,portrait&&whole&&h>570?4:small?3:7);
      if(list.length>limitCount) {
        list.sort((a,b)=>(b.over?100:0)-(a.over?100:0)+(b.p.priority||0)-(a.p.priority||0));
        list.splice(limitCount).forEach(({p})=>{p.btn.hidden=true;p.g.style.display='none'});
      }
      list.sort((a,b)=>a.ideal-b.ideal);
      let prev=min-gap;
      list.forEach((row,j)=>{
        const {p,x,y}=row,b=p.btn;
        let ideal=row.ideal;
        if(portrait) {
          const distance=this.radius*(whole?.89:.72);
          const above=j<Math.ceil(list.length/2);
          ideal=above?Math.min(ideal,h*.51-distance-(Math.ceil(list.length/2)-1-j)*gap):
            Math.max(ideal,h*.51+distance+(j-Math.ceil(list.length/2))*gap);
        }
        const y2=limit(ideal,prev+gap,max-gap*(list.length-j-1));
        prev=y2;
        const width=b.offsetWidth;
        const edge=small?9:Math.max(w*.031,24);
        const dx=Math.sqrt(Math.max(.32,1-((y2-h*.5)/this.radius)**2));
        const spread=whole?(.68+.48*dx):1.29;
        const desired=this.radius*spread;
        const inset=i&&Math.abs(y2-h/2)<119&&!small?edge+67:edge;
        const left=i?Math.min(w-inset-width,w/2+desired):Math.max(inset,w/2-desired-width);
        const x2=i?left:left+width;
        b.style.transform='translate('+Math.round(left)+'px,'+Math.round(y2-b.offsetHeight/2)+'px)';
        const bend=Math.min(Math.abs(y2-y),Math.abs(x2-x)*.62);
        const x1=x+Math.sign(x2-x)*bend;
        p.g.firstChild.setAttribute('d',`M${x},${y} L${x1},${y2} H${x2}`);
        for(const c of p.g.querySelectorAll('circle')){
          c.setAttribute('cx',x);c.setAttribute('cy',y);
        }
      });
    }
  }
  pick(x,y) {
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),this.world.camera);
    const targets=[];
    this.exhibit.root.traverseVisible(o=>{if(o.isMesh)targets.push(o)});
    let boundary;
    for(const hit of ray.intersectObjects(targets,false)) {
      let obj=hit.object;
      while(obj&&!obj.userData.key) obj=obj.parent;
      const key=obj?.userData.key;
      if(!key)continue;
      if(['membrane','actin','microtubules','chromatin','pores'].includes(key)){
        if(!boundary||boundary==='membrane') boundary=key;
        continue;
      }
      return key;
    }
    return boundary;
  }
  bindPointer() {
    const canvas=this.world.canvas;
    const touch=new Map();
    let moved=0,lastHover=0;
    canvas.oncontextmenu=e=>e.preventDefault();
    canvas.onwheel=e=>{
      e.preventDefault();
      this.zoomTo(Math.exp(-limit(e.deltaY,-180,180)*.00165),e.clientX,e.clientY);
    };
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId);
      touch.set(e.pointerId,[e.clientX,e.clientY]);
      moved=touch.size>1?10:0;
      this.hover=null;
    };
    canvas.onpointermove=e=>{
      const p=touch.get(e.pointerId);
      if(!p) {
        if(this.labels&&!this.selected&&performance.now()-lastHover>90&&e.pointerType==='mouse'){
          this.hover=this.pick(e.clientX,e.clientY);lastHover=performance.now();
        }
        return;
      }
      const dx=e.clientX-p[0],dy=e.clientY-p[1];
      moved+=Math.hypot(dx,dy);
      if(touch.size>=2) {
        const other=[...touch.values()].find(x=>x!==p);
        const prev=Math.hypot(other[0]-p[0],other[1]-p[1]);
        const now=Math.hypot(other[0]-e.clientX,other[1]-e.clientY);
        this.zoomTo(now/Math.max(prev,1),(other[0]+p[0])*.5,(other[1]+p[1])*.5);
        this.pan.add(vec(dx*.5,-dy*.5));
      } else if(e.shiftKey||e.buttons===2) this.pan.add(vec(dx,-dy));
      else this.rotate(dx,dy);
      touch.set(e.pointerId,[e.clientX,e.clientY]);
    };
    canvas.onpointerup=e=>{
      if(touch.has(e.pointerId)&&moved<6&&!this.selected){
        const key=this.pick(e.clientX,e.clientY);
        if(key)this.onSelect(key);
      }
      touch.delete(e.pointerId);
    };
    canvas.onlostpointercapture=canvas.onpointercancel=e=>touch.delete(e.pointerId);
    canvas.onpointerleave=()=>this.hover=null;
  }
}
