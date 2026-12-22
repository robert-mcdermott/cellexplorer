// Nucleic acids and other chains at true molecular proportions. Lengths are
// in angstroms: B-form DNA is 20 across, rises 3.4 per base pair and makes a
// full right-handed turn every 10.5 base pairs.
import {T,TAU,vec,group,clamp,smooth,mix,randomStream,direction,glow,motes} from './art.js';
import {matter} from './optics.js';
import {complex} from './protein.js';

export const RISE=3.4,TURN=TAU/10.5,RADIUS=9.6;
// The two backbones sit closer on one side, which gives DNA its wide major
// groove and narrow minor groove.
export const GROOVE=TAU*.385;
export const palette={A:0x7fe08a,T:0xff7d86,U:0xff7d86,G:0xffcf5c,C:0x62b6ff};
export const pairOf={A:'T',T:'A',G:'C',C:'G'};
export function sequence(length,seed) {
  const rand=randomStream(seed);
  return Array.from({length},()=>'ATGC'[Math.floor(rand()*4)]).join('');
}

// A smooth line with an orientation that never flips. Ends continue straight.
export class Track {
  constructor(points,samples=260) {
    const curve=new T.CatmullRomCurve3(points,false,'centripetal');
    curve.arcLengthDivisions=samples*3;
    this.length=curve.getLength();
    this.n=samples;
    this.p=curve.getSpacedPoints(samples);
    this.t=this.p.map((_,i)=>curve.getTangentAt(i/samples).normalize());
    this.u=[];
    let u=vec(0,1,0).projectOnPlane(this.t[0]);
    if(u.lengthSq()<.05)u=vec(0,0,1).projectOnPlane(this.t[0]);
    for(const t of this.t)this.u.push(u=u.clone().projectOnPlane(t).normalize());
    this.v=this.t.map((t,i)=>t.clone().cross(this.u[i]));
  }
  // Position, direction and two perpendicular axes at a distance along the line.
  at(s,out) {
    const f=s/this.length*this.n,i=Math.max(0,Math.min(this.n-1,Math.floor(f))),k=f-i,c=Math.max(0,Math.min(1,k));
    out.p.lerpVectors(this.p[i],this.p[i+1],c);
    out.t.lerpVectors(this.t[i],this.t[i+1],c).normalize();
    out.u.lerpVectors(this.u[i],this.u[i+1],c).normalize();
    out.v.lerpVectors(this.v[i],this.v[i+1],c).normalize();
    if(k!==c)out.p.addScaledVector(out.t,(k-c)*this.length/this.n);
    return out;
  }
}
export const spot=()=>({p:vec(),t:vec(),u:vec(),v:vec()});
export function around(place,angle,r,out=vec()) {
  return out.copy(place.p).addScaledVector(place.u,Math.cos(angle)*r).addScaledVector(place.v,Math.sin(angle)*r);
}

// A tube whose centerline changes every frame. Points are smoothed with a
// spline and the surface is written into one reusable buffer.
export class Cord {
  constructor(count,color,{sides=7,smoothness=3,emission=.10,...opts}={}) {
    this.max=count*smoothness;this.sides=sides;this.smoothness=smoothness;
    const rows=this.max+1,g=new T.BufferGeometry();
    this.pos=new T.BufferAttribute(new Float32Array(rows*sides*3),3).setUsage(T.DynamicDrawUsage);
    this.nor=new T.BufferAttribute(new Float32Array(rows*sides*3),3).setUsage(T.DynamicDrawUsage);
    this.shade=new T.BufferAttribute(new Uint8Array(rows*sides*4).fill(127),4,true).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.pos);g.setAttribute('normal',this.nor);g.setAttribute('shade',this.shade);
    const index=[];
    for(let i=0;i<this.max;i++)for(let j=0;j<sides;j++) {
      const a=i*sides+j,b=i*sides+(j+1)%sides;
      index.push(a,b,a+sides,b,b+sides,a+sides);
    }
    g.setIndex(index);
    this.geometry=g;
    this.mesh=new T.Mesh(g,matter(color,emission,{shade:true,...opts}));
    this.mesh.frustumCulled=false;
    this.mesh.raycast=(ray,hits)=>{
      // Compare the pointer with the centerline.
      const p=vec();
      for(let i=0;i<this.used;i+=2) {
        p.fromArray(this.line,i*3).applyMatrix4(this.mesh.matrixWorld);
        const reach=ray.ray.distanceToPoint(p),size=this.mesh.matrixWorld.getMaxScaleOnAxis()*this.width*1.6;
        if(reach<size)return hits.push({distance:p.distanceTo(ray.ray.origin),point:p,object:this.mesh});
      }
    };
    this.line=new Float32Array(rows*3);
    this.used=0;this.width=1;
  }
  // `radius` and `tone` receive the position along the chain in points.
  set(points,radius,tone) {
    const {sides,smoothness:m,line}=this,n=Math.min(points.length,this.max/m+1);
    this.width=typeof radius==='number'?radius:3;
    if(n<2){this.geometry.setDrawRange(0,0);this.used=0;return}
    const rows=(n-1)*m+1;
    for(let i=0,c=0;i<rows;i++) {
      const k=Math.min(n-2,Math.floor(i/m)),f=i/m-k,f2=f*f,f3=f2*f;
      const a=points[Math.max(0,k-1)],b=points[k],d=points[k+1],e=points[Math.min(n-1,k+2)];
      const w0=-.5*f3+f2-.5*f,w1=1.5*f3-2.5*f2+1,w2=-1.5*f3+2*f2+.5*f,w3=.5*f3-.5*f2;
      line[c++]=a.x*w0+b.x*w1+d.x*w2+e.x*w3;
      line[c++]=a.y*w0+b.y*w1+d.y*w2+e.y*w3;
      line[c++]=a.z*w0+b.z*w1+d.z*w2+e.z*w3;
    }
    const P=this.pos.array,N=this.nor.array,S=this.shade.array;
    let ux=0,uy=0,uz=0;
    for(let i=0;i<rows;i++) {
      const a=Math.max(0,i-1)*3,b=Math.min(rows-1,i+1)*3,c=i*3;
      let tx=line[b]-line[a],ty=line[b+1]-line[a+1],tz=line[b+2]-line[a+2];
      const l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;
      if(!i){if(Math.abs(ty)<.9){ux=0;uy=1;uz=0}else{ux=1;uy=0;uz=0}}
      const d=ux*tx+uy*ty+uz*tz;
      ux-=d*tx;uy-=d*ty;uz-=d*tz;
      const m2=Math.hypot(ux,uy,uz)||1;ux/=m2;uy/=m2;uz/=m2;
      const vx=ty*uz-tz*uy,vy=tz*ux-tx*uz,vz=tx*uy-ty*ux;
      const r=typeof radius==='number'?radius:radius(i/m),shade=tone?.(i/m);
      const end=i===0||i===rows-1?.02:1;
      for(let j=0;j<sides;j++) {
        const q=j/sides*TAU,x=Math.cos(q),y=Math.sin(q),o=(i*sides+j)*3;
        const nx=ux*x+vx*y,ny=uy*x+vy*y,nz=uz*x+vz*y;
        P[o]=line[c]+nx*r*end;P[o+1]=line[c+1]+ny*r*end;P[o+2]=line[c+2]+nz*r*end;
        N[o]=nx;N[o+1]=ny;N[o+2]=nz;
        const s=(i*sides+j)*4;
        if(shade){S[s]=shade[0]*127;S[s+1]=shade[1]*127;S[s+2]=shade[2]*127}
        S[s+3]=235;
      }
    }
    this.used=rows;
    this.geometry.setDrawRange(0,(rows-1)*sides*6);
    this.pos.needsUpdate=this.nor.needsUpdate=true;
    if(tone||!this.shaded)this.shade.needsUpdate=true;
    this.shaded=true;
  }
}

// Many thin tubes in one draw call. Every strand has the same number of points.
export class Weave {
  constructor(strands,points,color,{sides=6,emission=.10,...opts}={}) {
    this.strands=strands;this.points=points;this.sides=sides;
    const total=strands*points*sides,g=new T.BufferGeometry(),index=[];
    this.pos=new T.BufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage);
    this.nor=new T.BufferAttribute(new Float32Array(total*3),3).setUsage(T.DynamicDrawUsage);
    this.shade=new T.BufferAttribute(new Uint8Array(total*4).fill(127),4,true).setUsage(T.DynamicDrawUsage);
    for(let i=3;i<total*4;i+=4)this.shade.array[i]=235;
    for(let k=0;k<strands;k++)for(let i=0;i<points-1;i++)for(let j=0;j<sides;j++) {
      const o=(k*points+i)*sides,a=o+j,b=o+(j+1)%sides;
      index.push(a,b,a+sides,b,b+sides,a+sides);
    }
    g.setAttribute('position',this.pos);g.setAttribute('normal',this.nor);g.setAttribute('shade',this.shade);
    g.setIndex(total>65535?new T.BufferAttribute(new Uint32Array(index),1):index);
    this.mesh=new T.Mesh(g,matter(color,emission,{shade:true,...opts}));
    this.mesh.frustumCulled=false;
    this.line=new Float32Array(strands*points*3);
    this.wide=new Float32Array(strands);
    this.mesh.raycast=(ray,hits)=>{
      const p=vec(),size=this.mesh.matrixWorld.getMaxScaleOnAxis();
      for(let i=0;i<strands*points;i+=2) {
        const r=this.wide[Math.floor(i/points)];
        if(!r)continue;
        p.fromArray(this.line,i*3).applyMatrix4(this.mesh.matrixWorld);
        if(ray.ray.distanceToPoint(p)<Math.max(r*size*1.4,3))return hits.push({distance:p.distanceTo(ray.ray.origin),point:p,object:this.mesh});
      }
    };
  }
  tint(k,color) {
    const {points,sides,shade}=this,c=new T.Color(color);
    for(let v=k*points*sides;v<(k+1)*points*sides;v++)
      for(let q=0;q<3;q++)shade.array[v*4+q]=Math.min(255,[c.r,c.g,c.b][q]*127.5);
    shade.needsUpdate=true;
  }
  // `radius` is a number or a function of the point index. Zero hides a strand.
  set(k,at,radius) {
    const {points:m,sides,line}=this,base=k*m*3,P=this.pos.array,N=this.nor.array,fixed=typeof radius==='number';
    this.wide[k]=fixed?radius:radius(m>>1);
    if(fixed&&!radius) {
      P.fill(0,k*m*sides*3,(k+1)*m*sides*3);
      return;
    }
    for(let i=0;i<m;i++){const p=at[i];line[base+i*3]=p.x;line[base+i*3+1]=p.y;line[base+i*3+2]=p.z}
    let ux=0,uy=0,uz=0;
    for(let i=0;i<m;i++) {
      const a=base+Math.max(0,i-1)*3,b=base+Math.min(m-1,i+1)*3,c=base+i*3;
      let tx=line[b]-line[a],ty=line[b+1]-line[a+1],tz=line[b+2]-line[a+2];
      const l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;
      if(!i){if(Math.abs(ty)<.9)uy=1;else ux=1}
      const d=ux*tx+uy*ty+uz*tz;ux-=d*tx;uy-=d*ty;uz-=d*tz;
      const w=Math.hypot(ux,uy,uz)||1;ux/=w;uy/=w;uz/=w;
      const vx=ty*uz-tz*uy,vy=tz*ux-tx*uz,vz=tx*uy-ty*ux,r=fixed?radius:radius(i);
      const before=i?(fixed?radius:radius(i-1)):0,after=i<m-1?(fixed?radius:radius(i+1)):0;
      // Tilt the normal where the tube swells or tapers.
      const slope=Math.max(-2,Math.min(2,(before-after)/l));
      for(let j=0;j<sides;j++) {
        const q=j/sides*TAU,x=Math.cos(q),y=Math.sin(q),o=((k*m+i)*sides+j)*3;
        const nx=ux*x+vx*y,ny=uy*x+vy*y,nz=uz*x+vz*y;
        P[o]=line[c]+nx*r;P[o+1]=line[c+1]+ny*r;P[o+2]=line[c+2]+nz*r;
        N[o]=nx+tx*slope;N[o+1]=ny+ty*slope;N[o+2]=nz+tz*slope;
      }
    }
  }
  flush(){this.pos.needsUpdate=this.nor.needsUpdate=true}
}

// Flat base plates, sugar-phosphate knobs and any other repeated solid.
export class Swarm {
  constructor(count,geometry,emission=.08,opts={}) {
    this.mesh=new T.InstancedMesh(geometry,matter(0xffffff,emission,opts),count);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled=false;
    this.mesh.setColorAt(0,new T.Color());
    this.max=count;this.n=0;
    this.m=new T.Matrix4();this.c=new T.Color();this.q=new T.Quaternion();this.s=vec();
  }
  add(p,q,s,color) {
    if(this.n>=this.max)throw new RangeError('Swarm overflow');
    if(typeof s==='number')this.s.setScalar(s);else this.s.copy(s);
    this.mesh.setMatrixAt(this.n,this.m.compose(p,q||this.q.identity(),this.s));
    this.mesh.setColorAt(this.n++,this.c.set(color));
  }
  // A plate between two points, facing along the axis of the helix.
  plate(a,b,axis,width,thick,color) {
    const x=b.clone().sub(a),l=x.length()||1,z=axis.clone();
    x.divideScalar(l);
    z.addScaledVector(x,-z.dot(x)).normalize();
    const y=z.clone().cross(x);
    this.m.makeBasis(x.multiplyScalar(l),y.multiplyScalar(width),z.multiplyScalar(thick));
    this.m.setPosition((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
    if(this.n>=this.max)throw new RangeError('Swarm overflow');
    this.mesh.setMatrixAt(this.n,this.m);
    this.mesh.setColorAt(this.n++,this.c.set(color));
  }
  flush() {
    this.mesh.count=this.n;
    this.mesh.instanceMatrix.needsUpdate=true;
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
    this.mesh.boundingSphere=null;
    this.n=0;
  }
}
export const plateGeometry=()=>new T.BoxGeometry(1,1,1);

// Static double helix along a track, used for scenery and short segments.
export function helix(track,colors,{from=0,to=track.length,seed=5,phase=0,bases=true}={}) {
  const n=Math.floor((to-from)/RISE),a=[],b=[],here=spot(),text=sequence(n+1,seed);
  const plates=new Swarm(2*n+2,plateGeometry(),.06);
  for(let i=0;i<=n;i++) {
    track.at(from+i*RISE,here);
    const angle=phase+i*TURN,p=around(here,angle,RADIUS),q=around(here,angle+GROOVE,RADIUS);
    a.push(p);b.push(q);
    if(!bases)continue;
    const c=around(here,angle,RADIUS*.66),d=around(here,angle+GROOVE,RADIUS*.66),mid=c.clone().lerp(d,.5);
    plates.plate(c,mid,here.t,6.2,1.3,palette[text[i]]);
    plates.plate(mid,d,here.t,6.2,1.3,palette[pairOf[text[i]]]);
  }
  const one=new Cord(n+1,colors[0]),two=new Cord(n+1,colors[1]);
  one.set(a,2.3);two.set(b,2.3);plates.flush();
  return group(one.mesh,two.mesh,plates.mesh);
}

// Wrap items into one tile along x, then lay copies side by side.
function repeat(list,length,copy,x=o=>o.p.x) {
  const tile=list.map(o=>({o,x:((x(o)%length)+length)%length}));
  const keep=tile.filter((_,i)=>i%3===0);
  list.length=0;
  for(let k=-4;k<4;k++)for(const {o,x} of keep)list.push(copy(o,x+k*length));
}

// Real cytoplasm is packed with molecules. Copies of nearby proteins drift out
// of focus behind the subject and give the view its depth.
export function crowd(e,scale,kinds,{seed=17,count=46,near=-2.0,far=-6.2,spread=1,travel}={}) {
  const rand=randomStream(seed),root=group();
  root.userData.scenery=true;
  const dummy=new T.Object3D(),share=kinds.reduce((s,k)=>s+(k.weight||1),0);
  for(const {names,colors,weight=1,size=1} of kinds) {
    const n=Math.max(1,Math.round(count*weight/share)),surfaces=complex(names,2);
    const places=Array.from({length:n},()=>{
      const z=mix(near,far,Math.sqrt(rand())),wide=(2.5-z*.62)*spread;
      return {p:vec((rand()*2-1)*wide,(rand()*2-1)*wide*.66,z),q:new T.Quaternion().setFromAxisAngle(direction(rand),rand()*TAU)};
    });
    if(travel)repeat(places,travel.length,(o,x)=>({p:o.p.clone().setX(x),q:o.q}));
    names.forEach((name,i)=>{
      const mesh=new T.InstancedMesh(surfaces[name],matter(colors[i%colors.length],.02,{shade:true,gloss:.1,fog:1,jiggle:[.030,.32]}),places.length);
      places.forEach(({p,q},j)=>{
        dummy.position.copy(p);dummy.quaternion.copy(q);dummy.scale.setScalar(size/scale);dummy.updateMatrix();
        mesh.setMatrixAt(j,dummy.matrix);
      });
      mesh.frustumCulled=false;mesh.userData.scenery=true;
      root.add(mesh);
    });
  }
  // Ions and small metabolites fill the space between them.
  const dust=[];
  for(let i=0;i<620;i++) {
    const z=1.3-rand()*4.6,wide=2.7-z*.5;
    dust.push(glow(vec((rand()*2-1)*wide,(rand()*2-1)*wide*.62,z),.010+rand()**3*.022,
      [0x66dfff,0x8f7bff,0x59ffd0,0xffb066][Math.floor(rand()*3.4)],.20+rand()*.5));
  }
  if(travel)repeat(dust,travel.length,(o,x)=>[o[0].clone().setX(x),...o.slice(1)],o=>o[0].x);
  root.add(motes(dust,true,travel?0:.09));
  // The view can move past the crowd. It repeats, so the motion never ends.
  if(travel)e.animate(t=>{root.position.x=-((t*travel.speed)%travel.length)});
  e.root.add(root);
  return root;
}

export {clamp,smooth,mix};
