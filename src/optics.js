// The microscope uses model space throughout. Cells have unit radius, strands
// follow a centerline, and the scene controls magnification independently.
import * as T from '../vendor/three.module.js';

const V = T.Vector3;
export const TAU = 2 * Math.PI;
export function randomStream(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    return seed / 4294967296;
  };
}

const rng = randomStream(6472);
const table = Float32Array.from({ length: 32768 }, () => rng() * 2 - 1);
const sample = (x, y, z) => table[(x & 31) + ((y & 31) << 5) + ((z & 31) << 10)];
const fade = x => x * x * (3 - 2 * x);
const lerp = (x, y, a) => x + (y - x) * a;

function noise(x,y,z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const a = fade(x-i), b = fade(y-j), c = fade(z-k);
  return lerp(
    lerp(lerp(sample(i,j,k),sample(i+1,j,k),a),lerp(sample(i,j+1,k),sample(i+1,j+1,k),a),b),
    lerp(lerp(sample(i,j,k+1),sample(i+1,j,k+1),a),lerp(sample(i,j+1,k+1),sample(i+1,j+1,k+1),a),b),c);
}

export function surface(p, seed, rough) {
  const f = k => noise(k*p.x+seed,k*p.y,k*p.z);
  return 1 + rough * (f(1.9)*.104 + f(4.7)*.046 + f(10)*.021 + f(24)*.009 + f(60)*.005);
}

export function organic(seed, rough, detail) {
  const g = new T.SphereGeometry(1,detail,detail*.65);
  const pos = g.attributes.position, p = new V();
  for(let i=0; i<pos.count; i++) {
    p.fromBufferAttribute(pos,i);
    p.multiplyScalar(surface(p,seed,rough));
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  g.computeVertexNormals();
  return g;
}

// Periodic noise octaves packed into three channels. Shared by the membrane,
// the nucleus and the diffuse light in the medium.
let noiseMap;
export function texture() {
  if (noiseMap) return noiseMap;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d'), pic = ctx.createImageData(512,512);
  for(let i=0; i<512*512; i++) {
    const x = i%512/16, y = Math.floor(i/512)/16;
    const n = s => noise(x*s,y*s,11);
    pic.data.set([128+127*n(1),128+120*(n(2)*.62+n(4)*.38+n(8)*.25+n(16)*.16),
      128+100*n(8)+80*(rng()-.5),255],i*4);
  }
  ctx.putImageData(pic,0,0);
  noiseMap = new T.CanvasTexture(c);
  noiseMap.wrapS = noiseMap.wrapT = T.RepeatWrapping;
  return noiseMap;
}

const cellVertex = `
  varying vec3 pos, norm;
  varying vec2 coord;
  void main(){
    norm = normalMatrix * normal;
    pos = position;
    coord = uv * vec2(2.,1.);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;

const cellFragment = `
  uniform sampler2D tex;
  uniform float kind, phase, isActive, opacity;
  varying vec3 pos, norm;
  varying vec2 coord;
  void main(){
    vec3 n = normalize(norm);

    vec2 uv = coord + texture2D(tex, coord*.42).rg*.052;
    vec3 t = texture2D(tex,uv).rgb;
    vec3 t2 = texture2D(tex,uv*3.1).rgb;
    vec3 fine = texture2D(tex,coord*6.0).rgb;
    float grain = t.b*.36 + t2.g*.36 + fine.g*.28;
    float folded = sin(19.*t.r + t2.r*3.5 + grain*3.);
    vec3 micro = vec3(t2.r,grain,t.g) - .5;
    vec3 m = normalize(n + micro*.48);
    float rim = pow(1.0-abs(m.z),2.);
    float edge = pow(1.0-abs(n.z),.78);
    float lit = max(0.,dot(m,vec3(-.48,.76,.39)));
    float glint = pow(max(0.,dot(m,vec3(-.52,.66,.54))),17.);
    float caustic = pow(max(folded,0.),4.);
    float fiber = pow(1.-abs(t.g-.5),18.);
    float w = sin(phase + pos.x*4.+pos.y*2.)*.5+.5;
    if(kind>0.5){
      // Chromatin inside a refractive nuclear envelope.
      float clump = texture2D(tex, coord*.36).r;
      float haze = t.r*.34+t.g*.18+grain*.32+clump*.4;
      float hot = smoothstep(.46,.84,haze+.09*caustic);
      float speck = smoothstep(.52,.79,grain);
      vec3 dark = mix(vec3(.037,.09,.24),vec3(.102,.014,.27),isActive);
      vec3 mid = mix(vec3(.03,.51,.72),vec3(.41,.052,.71),isActive);
      vec3 high = mix(vec3(.13,.94,1.),vec3(1.38,.29,.54),isActive);
      vec3 col = mix(dark,mid,hot);
      col += high*(speck*.9 + (fiber*.48+caustic*.42)*hot + hot*hot*hot*(.48+.4*w));
      col *= .57+.51*lit+.12*clump;
      col += mix(vec3(.1,.73,1.),vec3(.6,.31,1.),isActive) * (edge*.77 + rim*.45);
      col += vec3(.69,.7,1.)*(glint*.42+rim*speck*.9);
      gl_FragColor = vec4(col,opacity);
    }else{
      float light = .4+.46*lit+.31*t.r;
      float lace = (caustic*.35+fiber*.47+grain*.53)*light;
      vec3 col = mix(vec3(.015,.09,.29),vec3(.014,.62,.83),light*.52+edge*.62);
      col += vec3(.05,.41,.52)*lace;
      col += vec3(.34,.9,1.)*(rim*.86+glint*.84+edge*lace*.77);
      col += vec3(.34,.84,.99)*smoothstep(.59,.79,grain)*(.35+edge);
      float alpha = .021+edge*edge*.67+rim*.26+glint*.24 + lace*lace*.17;
      col *= .62+.38*lit+.29*rim;
      gl_FragColor = vec4(col,opacity*min(1.,alpha));
    }
  }`;

export const clockUniform = {value:0};

export function shell(kind, active, geometry) {
  const material = new T.ShaderMaterial({
    uniforms:{tex:{value:texture()}, opacity:{value:1}, kind:{value:kind}, isActive:{value:+active}, phase:clockUniform},
    vertexShader:cellVertex, fragmentShader:cellFragment,
    transparent:!kind, depthWrite:!!kind, side:kind ? T.FrontSide : T.DoubleSide,
  });
  const mesh = new T.Mesh(geometry,material);
  mesh.renderOrder = 3;
  return mesh;
}

// Point sprites are shaded in the fragment stage so a cell can have thousands
// of individual granules and glints without thousands of draw calls.
export function motes(entries, additive=true, drift=0) {
  const g = new T.BufferGeometry();
  const pos = [], sizes = [], colors = [];
  for (const [p,size,r,b,c,alpha] of entries) {
    pos.push(p.x,p.y,p.z);
    sizes.push(size);
    colors.push(r,b,c,alpha);
  }
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));
  g.setAttribute('diameter',new T.BufferAttribute(new Float32Array(sizes),1));
  g.setAttribute('tint',new T.BufferAttribute(new Float32Array(colors),4));
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    blending:additive ? T.AdditiveBlending : T.NormalBlending,
    uniforms:{phase:clockUniform, drift:{value:drift}, px:{value:1}},
    vertexShader:`
      attribute float diameter;
      attribute vec4 tint;
      varying vec4 vColor;
      uniform float px, phase, drift;
      void main(){
        vColor = tint;
        vec3 p = position;
        p.x += drift*sin(phase*.51 + p.y*17.);
        p.y += drift*cos(phase*.48 + p.x*13.);
        gl_PointSize = max(1.,diameter*px*length(modelMatrix[0].xyz));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 vColor;
      void main(){
        vec2 d = gl_PointCoord*2.-1.;
        float s = dot(d,d);
        if(s>1.) discard;
        ${additive ? `
        float a = pow(1.-s,3.)*.28+exp(-s*21.);
        gl_FragColor = vec4(vColor.rgb,vColor.a*a);` : `
        float edge = smoothstep(.35,.97,s);
        float spec = pow(max(0.,1.-length(d+vec2(.38,.43))),7.);
        gl_FragColor = vec4(vColor.rgb*(.5+.7*edge+.4*(1.-d.y))+spec*.75,
          vColor.a*(1.-smoothstep(.81,1.,s)));`}
      }`,
  });
  const points = new T.Points(g,material);
  points.renderOrder = additive ? 5 : 2;
  points.frustumCulled = false;
  return points;
}

export function direction(rand) {
  const theta = TAU*rand(), y = rand()*2-1, r = Math.sqrt(1-y*y);
  return new V(r*Math.cos(theta),y,r*Math.sin(theta));
}

export function filaments(root, paths, color, width, opacity) {
  const coords = [], idx = [];
  for(const path of paths) {
    const base = coords.length/3;
    const side = new V().crossVectors(path[0],new V(.4,.73,.53)).normalize();
    path.forEach((p,i) => {
      const r = width*(1.1-i/path.length);
      for(const s of [-1,1]) coords.push(...p.clone().addScaledVector(side,r).toArray());
      if(i) {
        const k = base+2*i;
        idx.push(k-2,k,k-1,k,k+1,k-1);
      }
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(coords),3));
  g.setIndex(idx);
  const m = new T.MeshBasicMaterial({color, transparent:true, opacity, depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide});
  const lines = new T.Mesh(g,m);
  lines.renderOrder = 4;
  root.add(lines);
}

export function spheres(items, detail=12) {
  const geometry = new T.SphereGeometry(1,detail,Math.max(6, Math.ceil(detail*.72)));
  const material = new T.MeshPhongMaterial({shininess:55, specular:0x99ddee});
  const mesh = new T.InstancedMesh(geometry,material,items.length);
  const dummy = new T.Object3D();
  items.forEach(([p,r,color],i) => {
    dummy.position.copy(p);
    dummy.scale.setScalar(r);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,new T.Color(color));
  });
  return mesh;
}

export function rods(items) {
  const mesh = new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),
    new T.MeshPhongMaterial({specular:0x88ddff,shininess:40}),items.length);
  const dummy = new T.Object3D();
  const up = new V(0,1,0);
  items.forEach(([p,q,r,color],i) => {
    dummy.position.lerpVectors(p,q,.5);
    dummy.quaternion.setFromUnitVectors(up,q.clone().sub(p).normalize());
    dummy.scale.set(r,p.distanceTo(q),r);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,new T.Color(color));
  });
  return mesh;
}

