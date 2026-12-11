// Small building blocks for dynamic molecular and cell-scale illustrations.
import * as T from '../vendor/three.module.js';
import { motes, spheres, randomStream, direction, organic, texture, TAU } from './optics.js';
export const V=T.Vector3;
export const vec=(x=0,y=0,z=0)=>new V(x,y,z);
export const group=(...items)=>items.length?new T.Group().add(...items):new T.Group();
export const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const mix=(a,b,f)=>a+(b-a)*f;
export const tint=(hex,emission=.12,opts={})=>new T.MeshPhongMaterial({
  color:hex,emissive:hex,emissiveIntensity:emission,specular:0x655971,shininess:42,...opts
});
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

// Fresnel edge response keeps thin transparent boundaries legible at any angle.
export function film(hex,opacity=.23,rim=.72,inside=false) {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:inside?T.DoubleSide:T.FrontSide,
    uniforms:{color:{value:new T.Color(hex).convertLinearToSRGB()},opacity:{value:opacity},
      rim:{value:rim},tex:{value:texture()}},
    vertexShader:`
      varying vec3 n;
      varying vec2 c;
      void main(){
        n=normalMatrix*normal;
        c=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n;
      varying vec2 c;
      uniform float opacity,rim;
      uniform vec3 color;
      uniform sampler2D tex;
      void main(){
        vec3 v=normalize(n);
        vec3 a=texture2D(tex,c*vec2(1.5,.72)).rgb;
        float edge=pow(1.-abs(v.z),1.7);
        float light=max(0.,dot(normalize(v+.21*(a.rgb-.5)),vec3(-.48,.66,.57)));
        float spot=pow(light,22.);
        vec3 col=color*(.5+.52*light+edge*.86+.24*a.g)+vec3(.65,.76,.87)*(spot+.16*edge);
        gl_FragColor=vec4(col,min(1.,opacity*(.4+a.b)+rim*edge+.34*spot));
      }`
  });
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
    const geometry=bonds?new T.CylinderGeometry(1,1,1,7):new T.SphereGeometry(1,detail,Math.ceil(detail*.72));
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
    this.parts.push({key,node,anchor,zoom,side,lift});
    if(!node.parent) this.root.add(node);
    return node;
  }
  animate(fn) { this.animations.push(fn); }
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
export function ring(r,t,color) {
  return new T.Mesh(new T.TorusGeometry(r,t,8,40),tint(color,.27));
}
export { T, TAU, motes, spheres, randomStream, direction, organic, texture };
