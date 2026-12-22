// Smooth molecular surfaces built from measured coordinates. Each bead adds a
// small Gaussian to a density grid, and the surface follows one density level,
// much like the map from an electron microscope.
import * as T from '../vendor/three.module.js';
import {shapes,guides} from './structures.js';
import {matter,noise} from './optics.js';

const V=T.Vector3;
export {guides};
export const pdb=name=>shapes[name].pdb;

const decoded=new Map();
export function beads(name) {
  if(decoded.has(name))return decoded.get(name);
  const {low,size,beads:text}=shapes[name];
  const raw=atob(text),out=new Float32Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=low[i%3]+raw.charCodeAt(i)/255*size;
  decoded.set(name,out);
  return out;
}

// Naive surface nets. Each crossed cell gets one vertex, so neighboring
// faces share vertices and the result is smooth without a lookup table.
export function polygonize([nx,ny,nz],field,origin,h) {
  const index=new Int32Array(nx*ny*nz).fill(-1),positions=[],triangles=[];
  const at=(i,j,k)=>i+nx*(j+ny*k),corner=new Float32Array(8);
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++) {
    let mask=0;
    const b=at(i,j,k);
    for(let c=0;c<8;c++) {
      const v=field[b+(c&1)+(c&2?nx:0)+(c&4?nx*ny:0)];
      corner[c]=v;
      if(v>0)mask|=1<<c;
    }
    if(mask===0||mask===255)continue;
    let x=0,y=0,z=0,n=0;
    for(let a=0;a<8;a++)for(let bit=1;bit<8;bit<<=1) {
      if(a&bit)continue;
      const c=a|bit;
      if((corner[a]>0)===(corner[c]>0))continue;
      const f=corner[a]/(corner[a]-corner[c]);
      x+=(a&1)+(bit===1?f:0);y+=(a>>1&1)+(bit===2?f:0);z+=(a>>2&1)+(bit===4?f:0);n++;
    }
    index[b]=positions.length/3;
    positions.push(origin[0]+(i+x/n)*h,origin[1]+(j+y/n)*h,origin[2]+(k+z/n)*h);
  }
  const quad=(a,b,c,d,flip)=>{
    if(a<0||b<0||c<0||d<0)return;
    if(flip)triangles.push(a,c,b,b,c,d);else triangles.push(a,b,c,b,d,c);
  };
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++) {
    const b=at(i,j,k),inside=field[b]>0;
    if(inside!==field[b+1]>0)quad(index[b-nx-nx*ny],index[b-nx*ny],index[b-nx],index[b],!inside);
    if(inside!==field[b+nx]>0)quad(index[b-1-nx*ny],index[b-1],index[b-nx*ny],index[b],!inside);
    if(inside!==field[b+nx*ny]>0)quad(index[b-1-nx],index[b-nx],index[b-1],index[b],!inside);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(positions),3));
  g.setIndex(positions.length/3>65535?new T.BufferAttribute(new Uint32Array(triangles),1):
    new T.BufferAttribute(new Uint16Array(triangles),1));
  g.computeVertexNormals();
  return g;
}

function grid(lists,h,pad) {
  const low=[1e9,1e9,1e9],high=[-1e9,-1e9,-1e9];
  for(const list of lists)for(let i=0;i<list.length;i++) {
    low[i%3]=Math.min(low[i%3],list[i]);high[i%3]=Math.max(high[i%3],list[i]);
  }
  const origin=low.map(v=>v-pad),dims=high.map((v,k)=>Math.ceil((v+pad-origin[k])/h)+1);
  return {h,origin,dims,field:new Float32Array(dims[0]*dims[1]*dims[2])};
}
function splat({h,origin,dims,field},list,s,visit) {
  const reach=s*2.7,[nx,ny,nz]=dims;
  for(let q=0;q<list.length;q+=3) {
    const c=[0,1,2].map(k=>(list[q+k]-origin[k])/h),r=reach/h;
    const lo=c.map(v=>Math.max(0,Math.ceil(v-r))),hi=c.map((v,k)=>Math.min(dims[k]-1,Math.floor(v+r)));
    const f=-h*h/(2*s*s);
    for(let k=lo[2];k<=hi[2];k++)for(let j=lo[1];j<=hi[1];j++) {
      const part=(k-c[2])**2+(j-c[1])**2,row=nx*(j+ny*k);
      if(part>r*r)continue;
      for(let i=lo[0];i<=hi[0];i++) {
        const w=Math.exp(f*(part+(i-c[0])**2));
        field[row+i]+=w;
        visit?.(row+i,w,q/3);
      }
    }
  }
  void nz;
}
function read({h,origin,dims:[nx,ny,nz],field},x,y,z) {
  x=(x-origin[0])/h;y=(y-origin[1])/h;z=(z-origin[2])/h;
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  if(i<0||j<0||k<0||i>=nx-1||j>=ny-1||k>=nz-1)return 0;
  x-=i;y-=j;z-=k;
  const b=i+nx*(j+ny*k),m=(a,c,t)=>a+(c-a)*t,F=field;
  return m(m(m(F[b],F[b+1],x),m(F[b+nx],F[b+nx+1],x),y),
    m(m(F[b+nx*ny],F[b+nx*ny+1],x),m(F[b+nx+nx*ny],F[b+nx+nx*ny+1],x),y),z);
}

// Surfaces of a complex share one occlusion grid, so crevices between
// subunits fall into shadow. Finished geometry is kept for later visits.
const surfaces=new Map();
export function complex(names,detail=1) {
  const key=names.join()+detail;
  if(surfaces.has(key))return surfaces.get(key);
  const lists=names.map(beads);
  const shadow=grid(lists,7,26);
  names.forEach((n,i)=>splat(shadow,lists[i],9*Math.cbrt(shapes[n].step)));
  const heft=names.map(n=>shapes[n].step);
  const mean=heft.reduce((a,b)=>a+b)/heft.length;
  const result={};
  names.forEach((name,i)=>{
    const list=lists[i],{step,spans}=shapes[name];
    const r=(step>4?8.4:[0,3.7,4.5,5.2,5.8][step])*Math.max(1,.84*detail),s=r*.78;
    const g=grid([list],r*.60*detail,r*2.6);
    const owner=new Uint16Array(g.field.length),best=new Float32Array(g.field.length);
    splat(g,list,s,(cell,w,bead)=>{if(w>best[cell]){best[cell]=w;owner[cell]=bead}});
    const level=Math.exp(-(r*r)/(2*s*s));
    for(let k=0;k<g.field.length;k++)g.field[k]-=level;
    const mesh=polygonize(g.dims,g.field,g.origin,g.h);
    const tints=spans.flatMap((n,c)=>{
      const f=(c*.618+i*.37)%1,l=.86+.30*f,w=.10*Math.sin(c*2.4+i);
      return Array(n).fill([l*(1+w),l,l*(1-w)]);
    });
    const p=mesh.attributes.position.array,n=mesh.attributes.normal.array;
    const shade=new Uint8Array(p.length/3*4);
    for(let v=0,q=0;v<p.length;v+=3,q+=4) {
      const [x,y,z]=[p[v],p[v+1],p[v+2]],[a,b,c]=[n[v],n[v+1],n[v+2]];
      const cell=Math.round((x-g.origin[0])/g.h)+g.dims[0]*(Math.round((y-g.origin[1])/g.h)+
        g.dims[1]*Math.round((z-g.origin[2])/g.h));
      const t=tints[owner[cell]]||[1,1,1];
      const fine=Math.max(0,read(g,x+a*r*.85,y+b*r*.85,z+c*r*.85)+level);
      const broad=read(shadow,x+a*11,y+b*11,z+c*11)*mean;
      const open=Math.exp(-fine*.85)*Math.exp(-Math.max(0,broad-1.5)*.105);
      const mottled=1+.10*noise(x*.11,y*.11,z*.11);
      for(let k=0;k<3;k++)shade[q+k]=Math.min(255,t[k]*mottled*127.5);
      shade[q+3]=Math.max(18,Math.min(255,open*255));
    }
    mesh.setAttribute('shade',new T.BufferAttribute(shade,4,true));
    mesh.computeBoundingSphere();
    mesh.userData.beads=list;mesh.userData.reach=r;
    mesh.userData.keep=true;
    result[name]=mesh;
  });
  surfaces.set(key,result);
  return result;
}

// Test the pointer against the beads instead of every triangle.
const inverse=new T.Matrix4(),local=new V(),aim=new V();
function touch(raycaster,hits) {
  const {beads:list,reach}=this.geometry.userData;
  inverse.copy(this.matrixWorld).invert();
  local.copy(raycaster.ray.origin).applyMatrix4(inverse);
  aim.copy(raycaster.ray.direction).transformDirection(inverse);
  let near=Infinity;
  for(let i=0;i<list.length;i+=3) {
    const x=list[i]-local.x,y=list[i+1]-local.y,z=list[i+2]-local.z;
    const t=x*aim.x+y*aim.y+z*aim.z;
    if(t>0&&t<near&&x*x+y*y+z*z-t*t<reach*reach*1.7)near=t;
  }
  if(near<Infinity) {
    const point=local.clone().addScaledVector(aim,near).applyMatrix4(this.matrixWorld);
    hits.push({distance:raycaster.ray.origin.distanceTo(point),point,object:this});
  }
}
export function protein(geometry,color,opts={}) {
  const mesh=new T.Mesh(geometry,matter(color,opts.emission??.05,{gloss:.42,...opts,shade:true}));
  mesh.raycast=touch;
  return mesh;
}
