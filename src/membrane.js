// Lipid bilayers that bend, bud, split and fuse. Every lipid keeps its area,
// so a growing bud draws membrane in from its surroundings and a vesicle that
// fuses gives its membrane back. Shapes are surfaces of revolution, which is
// how real buds are usually described.
import {T,TAU,vec,smooth,clamp,mix,randomStream,merge} from './art.js';
import {matter} from './optics.js';

const GOLDEN=Math.PI*(3-Math.sqrt(5));

// Two lipids, tail to tail, along the local y axis. Heads face the water.
function column(size,length) {
  const parts=[];
  for(const side of [1,-1]) {
    parts.push(new T.IcosahedronGeometry(size,1).translate(0,side*length,0));
    for(const x of [-.42,.42]) {
      const tail=new T.CylinderGeometry(size*.21,size*.17,length*.86,4,1,true);
      tail.rotateZ(side*x*.12).translate(x*size,side*length*.50,x*size*.3);
      parts.push(tail.toNonIndexed());
    }
  }
  const g=merge(parts.map(q=>{q.deleteAttribute('uv');return q}));
  // Tails are dull and slightly shaded, heads are bright.
  const p=g.attributes.position,shade=new Uint8Array(p.count*4);
  for(let i=0;i<p.count;i++) {
    const head=Math.abs(p.getY(i))>length-size*1.02;
    shade.set(head?[127,127,127,255]:[92,84,132,170],i*4);
  }
  g.setAttribute('shade',new T.BufferAttribute(shade,4,true));
  return g;
}

// A set of lipids that can be posed one by one.
class Lipids {
  constructor(count,{size,half,colors,emission=.05,...opts},rand) {
    this.mesh=new T.InstancedMesh(column(size,half),matter(0xffffff,emission,{shade:true,gloss:.35,...opts}),count);
    const c=new T.Color();
    for(let i=0;i<count;i++)this.mesh.setColorAt(i,c.set(colors[Math.floor(rand()*colors.length)]).multiplyScalar(.85+rand()*.3));
    this.mesh.frustumCulled=false;
    this.turn=Float32Array.from({length:count},()=>rand()*TAU);
  }
  // Position, outward normal and scale.
  pose(i,x,y,z,a,b,c,s) {
    const e=this.mesh.instanceMatrix.array,o=i*16,q=this.turn[i];
    const l=Math.hypot(a,b,c)||1;a/=l;b/=l;c/=l;
    // Any direction across the normal will do. The turn hides the pattern.
    let ux=Math.cos(q),uy=.13,uz=Math.sin(q);
    const d=ux*a+uy*b+uz*c;ux-=d*a;uy-=d*b;uz-=d*c;
    let m=Math.hypot(ux,uy,uz);
    if(m<.05){ux=b;uy=-a;uz=0;m=Math.hypot(ux,uy)||1;if(m===1&&!ux&&!uy)uy=1}
    ux/=m;uy/=m;uz/=m;
    s=Math.max(s,1e-5);
    e[o]=ux*s;e[o+1]=uy*s;e[o+2]=uz*s;
    e[o+4]=a*s;e[o+5]=b*s;e[o+6]=c*s;
    e[o+8]=(uy*c-uz*b)*s;e[o+9]=(uz*a-ux*c)*s;e[o+10]=(ux*b-uy*a)*s;
    e[o+12]=x;e[o+13]=y;e[o+14]=z;e[o+15]=1;
  }
  done(){this.mesh.instanceMatrix.needsUpdate=true}
}

// Static patch for scenes where the membrane only ripples. `skip` keeps the
// lipids out of the space filled by proteins.
export function bilayer({x:[x0,x1],z:[z0,z1],step,skip,ripple,seed=193,...look}) {
  const rand=randomStream(seed),places=[];
  let row=0;
  for(let z=z0;z<=z1;z+=step*.87,row++)for(let x=x0+(row%2)*step/2;x<=x1;x+=step) {
    const px=x+(rand()-.5)*step*.42,pz=z+(rand()-.5)*step*.42;
    if(!skip?.(px,pz))places.push([px,pz]);
  }
  const lipids=new Lipids(places.length,{...look,...ripple},rand);
  places.forEach(([x,z],i)=>lipids.pose(i,x,0,z,(rand()-.5)*.16,1,(rand()-.5)*.16,1));
  lipids.done();
  return lipids.mesh;
}

// Static vesicle. `cut` removes the lipids beyond a plane to show the inside.
export function liposome({R,step,cut,seed=77,...look}) {
  const rand=randomStream(seed),n=Math.round(4*Math.PI*R*R/(step*step*.87)),places=[];
  for(let i=0;i<n;i++) {
    const y=1-2*(i+.5)/n,q=Math.sqrt(1-y*y),a=i*GOLDEN+rand()*.05;
    const d=vec(q*Math.cos(a),y,q*Math.sin(a));
    if(!cut||d.dot(cut.normal)*R<cut.at)places.push(d);
  }
  const lipids=new Lipids(places.length,look,rand);
  places.forEach((d,i)=>lipids.pose(i,d.x*R,d.y*R,d.z*R,d.x,d.y,d.z,1));
  lipids.done();
  return lipids.mesh;
}

// Round off a crease. A fractional number of passes keeps the change smooth.
function soften(r,h,passes) {
  const n=r.length;
  for(let k=0;k<passes;k++) {
    const w=Math.min(1,passes-k)*.5;
    let pr=r[0],ph=h[0];
    for(let i=1;i<n-1;i++) {
      const cr=r[i],ch=h[i];
      r[i]=cr+w*((pr+r[i+1])/2-cr);h[i]=ch+w*((ph+h[i+1])/2-ch);
      pr=cr;ph=ch;
    }
    h[0]+=w*(h[1]-h[0]);
  }
}

// A flat sheet in the xz plane with sites that can form a sphere below it.
// At each site `theta` is the angle of the spherical cap, from zero (flat) to
// pi (a closed vesicle on a vanishing neck). A `free` vesicle has left the
// sheet, and `gone` is the share of its area not yet replaced.
export class Sheet {
  constructor({x:[x0,x1],z:[z0,z1],step,R,sites=[0],seed=7,...look}) {
    this.R=R;this.store=4*R*R;
    const rand=randomStream(seed),flat=[];
    let row=0;
    for(let z=z0;z<=z1;z+=step*.87,row++)for(let x=x0+(row%2)*step/2;x<=x1;x+=step)
      flat.push(x+(rand()-.5)*step*.35,z+(rand()-.5)*step*.35);
    this.flat=Float32Array.from(flat);
    this.n=flat.length/2;
    this.lipids=new Lipids(this.n,look,rand);
    this.lipids.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh=this.lipids.mesh;
    this.sites=sites.map(at=>({at,table:new Float32Array(4*this.rows)}));
  }
  get rows(){return 150}
  get span(){return 5.4*this.R}
  profile(table,theta) {
    const {R,rows,span}=this,edge=2*R*R*(1-Math.cos(theta)),rim=R*Math.sin(theta),deep=R*(1-Math.cos(theta));
    const r=new Float64Array(rows),h=new Float64Array(rows);
    for(let i=0;i<rows;i++) {
      const rho=i/(rows-1)*span,q=rho*rho;
      if(q<edge) {
        const s=Math.acos(Math.max(-1,1-q/(2*R*R)));
        r[i]=R*Math.sin(s);h[i]=-deep+R*(1-Math.cos(s));
      } else r[i]=Math.sqrt(rim*rim+q-edge);
    }
    soften(r,h,10*clamp((Math.PI-theta)/.8)*clamp(theta/.25));
    for(let i=0;i<rows;i++) {
      const a=Math.max(0,i-1),b=Math.min(rows-1,i+1),dr=r[b]-r[a],dh=h[b]-h[a],l=Math.hypot(dr,dh)||1;
      table[i*4]=r[i];table[i*4+1]=h[i];table[i*4+2]=-dh/l;table[i*4+3]=dr/l;
    }
  }
  // Where a point of the flat sheet at (x,z) has moved. Writes to `out`.
  locate(x,z,out,force=false) {
    const {rows,span,store}=this;
    let px=x,py=0,pz=z,nx=0,ny=1,nz=0,scale=1;
    for(const site of this.sites) {
      const {at,state,table}=site,a=x-at,rho=Math.hypot(a,z),inner=rho*rho<store,c=rho?a/rho:1,d=rho?z/rho:0;
      if(state.free&&inner) {
        const k=Math.acos(Math.max(-1,1-rho*rho/(store/2))),r=this.R*Math.sin(k),h=-this.R*Math.cos(k),s=state.free.scale??1;
        out.x=state.free.x+r*c*s;out.y=state.free.y+h*s;out.z=state.free.z+r*d*s;
        out.a=-Math.sin(k)*c;out.b=Math.cos(k);out.c=-Math.sin(k)*d;
        out.s=s*(state.free.fade??1);
        return out;
      }
      let q=rho;
      if(state.gone>0) {
        const left=rho*rho-store*state.gone;
        if(left<=0)scale=force?scale:0;
        q=Math.sqrt(Math.max(0,left));
        scale*=smooth(q/(this.R*.16));
      }
      if(q<span) {
        const f=Math.min(rows-1.001,q/span*(rows-1)),k=Math.floor(f),t=f-k,o=k*4;
        const r=table[o]+(table[o+4]-table[o])*t,nr=table[o+2]+(table[o+6]-table[o+2])*t;
        px+=(r-rho)*c;pz+=(r-rho)*d;py+=table[o+1]+(table[o+5]-table[o+1])*t;
        nx+=nr*c;nz+=nr*d;ny+=table[o+3]+(table[o+7]-table[o+3])*t-1;
      } else {
        // Far lipids still move by a hair, so the edge of the table is not seen.
        const e=2*this.R*this.R*(1-Math.cos(state.theta||0)),rim=this.R*Math.sin(state.theta||0);
        const r=Math.sqrt(Math.max(0,q*q+rim*rim-e));
        px+=(r-rho)*c;pz+=(r-rho)*d;
      }
    }
    out.x=px;out.y=py;out.z=pz;out.a=nx;out.b=ny;out.c=nz;out.s=scale;
    return out;
  }
  update(states,wave) {
    this.sites.forEach((site,i)=>{
      const s=states[i]||{};
      site.state={theta:0,gone:0,free:null,...s};
      this.profile(site.table,site.state.free?0:site.state.theta);
    });
    const o={},{flat,lipids}=this;
    for(let i=0;i<this.n;i++) {
      this.locate(flat[i*2],flat[i*2+1],o);
      const free=this.sites.some(({at,state})=>state.free&&(flat[i*2]-at)**2+flat[i*2+1]**2<this.store);
      lipids.pose(i,o.x,free?o.y:o.y+(wave?wave(o.x,o.z):0),o.z,o.a,o.b,o.c,o.s);
    }
    lipids.done();
  }
}

// A closed compartment that can merge with a small vesicle or give one off.
// `R` is its radius with the vesicle's membrane included. The plane `cut`
// opens the near side, so cargo stays visible.
export class Sac {
  constructor({R,r,step,cut=1e9,seed=11,...look}) {
    this.R=R;this.r=r;this.step=step;this.cut=cut;
    const rand=randomStream(seed),n=Math.round(4*Math.PI*R*R/(step*step*.87));
    this.dirs=[];
    for(let i=0;i<n;i++) {
      const y=1-2*(i+.5)/n,q=Math.sqrt(1-y*y),a=i*GOLDEN+(rand()-.5)*.06;
      this.dirs.push(vec(q*Math.cos(a),y,q*Math.sin(a)));
    }
    this.n=n;
    this.lipids=new Lipids(n,look,rand);
    this.lipids.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh=this.lipids.mesh;
    this.size=Math.sqrt(R*R-r*r);
    this.tables=[];
    this.small=Math.acos(Math.max(-1,1-2*r*r/(R*R)));
  }
  // Join a cap of angle theta on the small sphere to the rest of the large one.
  profile(table,theta) {
    const {R,r}=this,N=240,cap=r*r*(1-Math.cos(theta)),B=2*R*R-cap,rim=r*Math.sin(theta);
    const cos=1-rim*rim/B,phi=Math.acos(Math.max(-1,Math.min(1,cos))),big=Math.sqrt(B/(1+cos));
    const center=big*cos-r*Math.cos(theta),near=r*theta,far=big*(Math.PI-phi),total=near+far;
    const x=new Float64Array(N+1),h=new Float64Array(N+1),area=new Float64Array(N+1);
    for(let i=0;i<=N;i++) {
      const s=i/N*total;
      if(s<near){const a=s/r;x[i]=r*Math.sin(a);h[i]=center+r*Math.cos(a)}
      else{const a=phi+(s-near)/big;x[i]=big*Math.sin(a);h[i]=big*Math.cos(a)}
    }
    x[N]=0;
    soften(x,h,16*clamp((Math.PI-theta)/.8)*clamp(theta/.25));
    for(let i=1;i<=N;i++)area[i]=area[i-1]+(x[i]+x[i-1])*Math.hypot(x[i]-x[i-1],h[i]-h[i-1]);
    let k=0;
    for(let q=0;q<=181;q++) {
      const goal=(1-Math.cos(q/181*Math.PI))/2*area[N];
      while(k<N-1&&area[k+1]<goal)k++;
      const f=clamp((goal-area[k])/(area[k+1]-area[k]||1)),a=Math.max(0,k-1),b=Math.min(N,k+2);
      const dr=x[b]-x[a],dh=h[b]-h[a],l=Math.hypot(dr,dh)||1;
      table[q*4]=mix(x[k],x[k+1],f);table[q*4+1]=mix(h[k],h[k+1],f);
      table[q*4+2]=-dh/l;table[q*4+3]=dr/l;
    }
  }
  // Each site is {axis,theta,free,share,fade}. `free` is the center of a
  // vesicle that has separated, or false when it is gone. `share` brings a
  // site in or out gradually while the lipids flow to their new places.
  update({sites,wobble}) {
    const live=sites.filter(s=>(s.share??1)>1e-4),{R,r,size,lipids,cut,step,small,tables}=this;
    live.forEach((p,i)=>{if(p.free!==false)this.profile(tables[i]||(tables[i]=new Float32Array(4*182)),p.free?Math.PI:p.theta)});
    for(let i=0;i<this.n;i++) {
      const d=this.dirs[i];
      let x=d.x*R,y=d.y*R,z=d.z*R,a=d.x,b=d.y,c=d.z,s=1,own=0;
      for(let j=0;j<live.length;j++) {
        const {axis,free,share:w=1,fade=1}=live[j],t=tables[j],cos=d.x*axis.x+d.y*axis.y+d.z*axis.z;
        const psi=Math.acos(Math.max(-1,Math.min(1,cos)));
        let ex=d.x-axis.x*cos,ey=d.y-axis.y*cos,ez=d.z-axis.z*cos;
        const l=Math.hypot(ex,ey,ez);
        if(l>1e-6){ex/=l;ey/=l;ez/=l}
        if(free===false) {
          // The vesicle is gone. The rest closes up and shares out its area.
          const m=r*r*w/(R*R),area=((1-cos)/2-m)/(1-m),q=Math.max(0,area),h=1-2*q,g=2*Math.sqrt(q*(1-q)),far=R*Math.sqrt(1-m);
          x+=(axis.x*h+ex*g)*far-d.x*R;y+=(axis.y*h+ey*g)*far-d.y*R;z+=(axis.z*h+ez*g)*far-d.z*R;
          a+=axis.x*h+ex*g-d.x;b+=axis.y*h+ey*g-d.y;c+=axis.z*h+ez*g-d.z;
          s*=smooth(area*1400);
          continue;
        }
        const f=Math.min(180.999,psi/Math.PI*181),k=Math.floor(f),u=f-k,o=k*4;
        const pr=t[o]+(t[o+4]-t[o])*u,ph=t[o+1]+(t[o+5]-t[o+1])*u,nr=t[o+2]+(t[o+6]-t[o+2])*u,nh=t[o+3]+(t[o+7]-t[o+3])*u;
        if(free&&psi<small) {
          // This lipid belongs to the vesicle and travels with it.
          const dock=size+r;
          x=axis.x*(ph-dock)+ex*pr+free.x;y=axis.y*(ph-dock)+ey*pr+free.y;z=axis.z*(ph-dock)+ez*pr+free.z;
          a=axis.x*nh+ex*nr;b=axis.y*nh+ey*nr;c=axis.z*nh+ez*nr;
          s=fade;own=1;
          break;
        }
        x+=(axis.x*ph+ex*pr-d.x*R)*w;y+=(axis.y*ph+ey*pr-d.y*R)*w;z+=(axis.z*ph+ez*pr-d.z*R)*w;
        a+=(axis.x*nh+ex*nr-d.x)*w;b+=(axis.y*nh+ey*nr-d.y)*w;c+=(axis.z*nh+ez*nr-d.z)*w;
      }
      if(wobble&&!own){const k=wobble(d);x*=k;y*=k;z*=k}
      lipids.pose(i,x,y,z,a,b,c,s*smooth((cut-z)/step+.5));
    }
    lipids.done();
  }
}
