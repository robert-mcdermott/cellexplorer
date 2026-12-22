// Small building blocks for dynamic molecular and cell-scale illustrations.
import * as T from '../vendor/three.module.js';
import { motes, spheres, rods, randomStream, direction, organic, texture, matter, film, TAU } from './optics.js';
import { polygonize } from './protein.js';
export const V=T.Vector3;
export const vec=(x=0,y=0,z=0)=>new V(x,y,z);
export const group=(...items)=>items.length?new T.Group().add(...items):new T.Group();
export const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const mix=(a,b,f)=>a+(b-a)*f;
export const tint=matter;
export function bead(r,color,emission=.1,detail=16) {
  return new T.Mesh(new T.SphereGeometry(r,detail,Math.ceil(detail*.7)),tint(color,emission));
}
export function tube(pts,r,color,quality=32,closed=false) {
  const path=new T.CatmullRomCurve3(pts,closed);
  return new T.Mesh(new T.TubeGeometry(path,quality,r,8,closed),typeof color==='object'?color:tint(color,.17));
}

export function glow(p,r,color,a=.66) {
  const c=new T.Color(color);
  return [p,r,c.r,c.g,c.b,a];
}
export function orb(r,color) {
  return group(bead(r,color,.7,10),motes([glow(vec(),r*9,color)]));
}

// Rounded, irregular protein domains with a solvent-exposed granular surface.
export function molecule(color,seed,amount=145) {
  const rand=randomStream(seed*8231);
  const points=[];
  for(let i=0;i<amount;i++){
    const p=direction(rand);
    const c=new T.Color(color).multiplyScalar(.55+rand()*.87);
    const h=.77+.09*Math.sin(p.x*7+seed)+.07*Math.sin(p.y*9);
    points.push([p.multiplyScalar(h),.098+rand()*.183,c]);
  }
  const solid=new T.Mesh(organic(seed,1.5,28),tint(color));
  solid.scale.setScalar(.81);
  return group(solid,spheres(points,9));
}

// Update packed sphere or bond instances in place instead of allocating
// geometries at every frame of a molecular animation.
export class Batch {
  constructor(count,bonds=false,detail=9) {
    const geometry=bonds?new T.CylinderGeometry(1,1,1,7):new T.IcosahedronGeometry(1,2);
    this.mesh=new T.InstancedMesh(geometry,tint(0xffffff,0),count);
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.obj=new T.Object3D();
    this.up=vec(0,1,0);
    this.n=0;
    this.color=new T.Color();
  }
  add(p,r,c,q) {
    if(this.n>=this.mesh.instanceMatrix.count) throw new RangeError("Instance batch overflow");
    if(q) {
      this.obj.position.lerpVectors(p,q,.5);
      this.obj.quaternion.setFromUnitVectors(this.up,q.clone().sub(p).normalize());
      this.obj.scale.set(r,p.distanceTo(q)+r*.28,r);
    } else {
      this.obj.position.copy(p);this.obj.scale.setScalar(r);
    }
    this.obj.updateMatrix();
    this.mesh.setMatrixAt(this.n,this.obj.matrix);
    this.mesh.setColorAt(this.n,this.color.set(c));
    this.n++;
  }
  flush() {
    this.mesh.count=this.n;
    this.mesh.boundingSphere=null;
    this.mesh.instanceMatrix.needsUpdate=true;
    if(this.n) this.mesh.instanceColor.needsUpdate=true;
    this.n=0;
  }
}

export class Exhibit {
  constructor(id,duration) {
    this.id=id;
    this.duration=duration;
    this.root=new T.Group();
    this.parts=[];
    this.animations=[];
    this.radius=1;
  }
  // Anchors live in the selected object's local coordinate system.
  part(key,node,anchor=vec(),zoom=2,side=0,lift=0) {
    node.userData.key=key;
    // `focus` moves the center of orbit away from the node's origin.
    this.parts.push({key,node,anchor,zoom,side,lift,get focus(){return node.focus}});
    if(!node.parent) this.root.add(node);
    return node;
  }
  animate(fn) { this.animations.push(fn); }
  // A layer is a nested structure that can dissolve on its own.
  get layers() { return this.nested||[]; }
  update(seconds) {
    for(const fn of this.animations) fn(seconds,(seconds%this.duration)/this.duration);
  }
}

// Smooth mesh sampled from a parametric sheet. Both the ribbon of a Golgi
// cisterna and the surface of a mitochondrion use this grid.
export function grid(n,m,sample) {
  const g=new T.BufferGeometry(), pos=[],uv=[],idx=[];
  for(let i=0;i<=n;i++) for(let j=0;j<=m;j++) {
    pos.push(...sample(i/n,j/m).toArray());
    uv.push(i/n,j/m);
    const a=i*(m+1)+j,b=a+m+1;
    if(i<n&&j<m) idx.push(a,b,a+1,b,b+1,a+1);
  }
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Join static pieces that share a material into one draw call.
export function merge(parts) {
  const names=Object.keys(parts[0].attributes),out=new T.BufferGeometry(),index=[];
  let offset=0;
  for(const g of parts) {
    const n=g.attributes.position.count;
    if(g.index)for(const i of g.index.array)index.push(i+offset);
    else for(let i=0;i<n;i++)index.push(i+offset);
    offset+=n;
  }
  for(const name of names) {
    const {itemSize,array,normalized}=parts[0].attributes[name];
    const data=new array.constructor(offset*itemSize);
    let at=0;
    for(const g of parts){data.set(g.attributes[name].array,at);at+=g.attributes[name].array.length}
    out.setAttribute(name,new T.BufferAttribute(data,itemSize,normalized));
  }
  out.setIndex(index);
  parts.forEach(g=>g.dispose());
  return out;
}
export function tubeGeometry(pts,r,quality=32,sides=6,closed=false) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts,closed),quality,r,sides,closed);
}

// Sample a solid described by a formula, then trace its surface. The value is
// positive inside. A tint function can color each point.
export function carve(low,high,h,inside,tone,gap=h*3) {
  const dims=low.map((v,k)=>Math.ceil((high[k]-v)/h)+1),field=new Float32Array(dims[0]*dims[1]*dims[2]);
  let q=0;
  for(let k=0;k<dims[2];k++)for(let j=0;j<dims[1];j++)for(let i=0;i<dims[0];i++)
    field[q++]=inside(low[0]+i*h,low[1]+j*h,low[2]+k*h);
  const g=polygonize(dims,field,low,h);
  const p=g.attributes.position.array,n=g.attributes.normal.array,shade=new Uint8Array(p.length/3*4);
  for(let v=0,c=0;v<p.length;v+=3,c+=4) {
    const t=tone?.(p[v],p[v+1],p[v+2])||[1,1,1];
    let shut=0;
    for(const d of [1,2]) {
      const f=inside(p[v]+n[v]*gap*d,p[v+1]+n[v+1]*gap*d,p[v+2]+n[v+2]*gap*d);
      shut+=clamp(1+f/(gap*.5))*.5;
    }
    for(let k=0;k<3;k++)shade[c+k]=Math.min(255,t[k]*127.5);
    shade[c+3]=255*(1-.62*clamp(shut));
  }
  g.setAttribute('shade',new T.BufferAttribute(shade,4,true));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(p.length/3*2),2));
  return g;
}
// A soft, irregular domain for proteins without a structure in the library.
export function lump(points,r,color,opts={}) {
  const low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9];
  for(const p of points)p.toArray().forEach((v,k)=>{low[k]=Math.min(low[k],v-r*2);high[k]=Math.max(high[k],v+r*2)});
  const g=carve(low,high,r*.34,(x,y,z)=>{
    let v=-.42;
    for(const p of points)v+=Math.exp(-((x-p.x)**2+(y-p.y)**2+(z-p.z)**2)/(r*r)*.87);
    return v;
  },null,r*.4);
  return new T.Mesh(g,tint(color,opts.emission??.06,{shade:true,...opts}));
}
export function cluster(seed,count,size,squash=[1,1,1]) {
  const rand=randomStream(seed);
  return Array.from({length:count},()=>{
    const p=direction(rand).multiplyScalar(size*Math.cbrt(rand()));
    return p.set(p.x*squash[0],p.y*squash[1],p.z*squash[2]);
  });
}
export function ring(r,t,color) {
  return new T.Mesh(new T.TorusGeometry(r,t,8,40),tint(color,.27));
}
export { T, TAU, film, motes, spheres, rods, randomStream, direction, organic, texture };
