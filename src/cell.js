import {T,TAU,vec,group,film,glow,motes,randomStream,direction,organic,spheres,rods,merge,carve,
  tube,tubeGeometry,tint,grid,bead,orb,clamp,smooth,mix,Exhibit} from './art.js';
import {surface,shell,noise,flow,swell,view} from './optics.js';
import {complex,protein} from './protein.js';

const purple=0xd178ff, cyan=0x4cf2ff;
// Everything suspended in the cytoplasm rides one slow, shared current.
const stream=[.0085,3.4,.34];

export function boundary(detail=true) {
  const root=group(), rand=randomStream(156);
  const skin=shell(0,false,organic(12,.73,detail?208:80),swell);
  const gems=[],lights=[];
  for(let i=0;i<(detail?15000:2500);i++) {
    const p=direction(rand), rad=surface(p,12,.73);
    p.multiplyScalar(rad*(.984+rand()*.022));
    gems.push([p,.002+rand()**5*.013,.16,.56+rand()*.36,.94,.42]);
    if(i%6===0) lights.push(glow(p,.008+rand()**4*.036,cyan,.36*rand()));
  }
  root.add(skin,motes(gems,false,0,swell),motes(lights,true,0,swell));
  return root;
}

export function nucleus(seed=13,detail=true) {
  const rand=randomStream(seed);
  const n=group();
  const env=shell(1,true,organic(seed,.51,detail?128:48));
  env.material.transparent=true;
  env.material.depthWrite=false;
  env.material.uniforms.opacity.value=.40;
  const inner=new T.Mesh(organic(seed,.51,80),film(0x7a4dff,.10,.62,true));
  inner.scale.setScalar(.958);
  inner.renderOrder=1;
  const envelope=group(env,inner);
  const chromatin=group(), grains=[],sparkles=[];
  const nucleolus=group();
  const core=new T.Mesh(organic(184,.94,60),tint(0xd8206f,.30));
  core.scale.setScalar(.300);
  const beads=[];
  for(let i=0;i<1100;i++) {
    const p=direction(rand).multiplyScalar(.31*(.55+rand()*.5));
    beads.push([p,.016+rand()*.055,1,.36+rand()*.34,.62+rand()*.3,.9]);
  }
  nucleolus.position.set(.23,.07,.43);
  nucleolus.add(core,motes(beads,false),motes([glow(vec(0,0,.2),1.05,0xff3f86,.30)]));
  // Each chromosome keeps to its own territory. Dense chromatin gathers at
  // the envelope and around the nucleolus.
  const threads=detail?30:10,fibers=[[],[],[],[]];
  for(let i=0;i<threads;i++) {
    const home=direction(rand).multiplyScalar(.30+.44*rand()),points=[],a=home.clone();
    for(let j=0;j<26;j++) {
      a.addScaledVector(direction(rand),.25).lerp(home,.16);
      if(a.length()>.90) a.setLength(.90-.03*rand());
      if(a.distanceTo(nucleolus.position)<.335)
        a.sub(nucleolus.position).setLength(.345).add(nucleolus.position);
      points.push(a.clone());
    }
    const geometry=tubeGeometry(points,.0095+rand()*.006,150,6);
    const path=geometry.parameters.path;
    for(let j=0;j<120;j++) {
      const p=path.getPoint(j/120);
      grains.push([p,.020+rand()*.026,.78+rand()*.22,.40+rand()*.3,.94,.80]);
      if(j%5===0) sparkles.push(glow(p,.03+rand()*.06,i%2?0xff62d8:0x9d6bff,.42));
    }
    fibers[i%4].push(geometry);
  }
  fibers.forEach((parts,i)=>chromatin.add(new T.Mesh(merge(parts),
    tint([0xa03cff,0xf23cae,0x7a35d8,0x5b56ff][i],.34))));
  chromatin.add(motes(grains,false,.006),motes(sparkles,true,.006));
  const pores=group(),dots=[];
  const count=detail?210:50;
  for(let i=0;i<count;i++){
    // An even spiral with a little disorder spreads the pores.
    const y=1-2*(i+.5)/count,a=i*2.39996+rand()*.5,r=Math.sqrt(1-y*y);
    const p=vec(r*Math.cos(a),y+rand()*.05,r*Math.sin(a)).normalize();
    const q=new T.Quaternion().setFromUnitVectors(vec(0,0,1),p);
    const center=p.clone().multiplyScalar(surface(p,seed,.51)*1.004);
    for(let j=0;j<8;j++) {
      const a=TAU*j/8;
      dots.push([vec(.028*Math.cos(a),.028*Math.sin(a),0).applyQuaternion(q).add(center),
        .0105,j%2?0xf0b4ff:0xa08cff]);
    }
    pores.userData.pin??=center;
    if(center.z>.66&&center.y>.52) pores.userData.pin=center;
  }
  pores.add(spheres(dots,7,{emission:.22}));
  n.add(envelope,nucleolus,chromatin,pores);
  return {n,chromatin,nucleolus,pores,env:envelope};
}

// The mitochondrial boundary is a curved capsule. Inner folds extend across
// its width, alternately from each side, inside a translucent outer membrane.
// All layers share one bend, so the organelle flexes as a single body.
export function mitochondrialModel(seed=1,flex={value:new T.Vector4(.034,3.1,.9,seed*1.7)},pinch) {
  const rand=randomStream(seed*61),opts={flex,pinch};
  function center(x) {
    return vec(x,.21*(x*x-.5)+.047*Math.sin(4*x+seed),.044*Math.cos(x*3+seed));
  }
  const breadth=x=>.342*Math.sqrt(Math.max(0,1-x**6))*(1+.078*Math.sin(x*8+seed));
  const wall=grid(68,36,(s,t)=>{
    const x=s*2-1,r=breadth(x);
    return center(x).add(vec(0,Math.cos(TAU*t)*r,Math.sin(TAU*t)*r*.94));
  });
  const outer=new T.Mesh(wall,film(0xff7038,.09,.74,true,opts));
  const inner=new T.Mesh(wall,film(0xffa233,.07,.62,true,opts));
  inner.scale.set(.97,.92,.89);
  const dark=new T.Mesh(wall,tint(0x64161c,.10,opts));
  dark.scale.set(.953,.88,.87);
  // The grid winds inward. Show the far wall through the window.
  const root=group(outer,inner,dark), particles=[],lines=[],folds=[],rims=[];
  for(let k=0;k<11;k++) {
    const x=-.83+k*.166, sign=k%2===0?-1:1;
    const depth=.96+rand()*.40;
    function fold(u,v,side=0) {
      const a=x+.045*Math.cos(u*Math.PI)+v*.03+.055*Math.sin(v*5.6+k)+side*.017*(1-.4*v);
      const r=breadth(a)*.80;
      const y=sign*r*(.97-depth*v);
      const z=Math.sin(Math.PI*(u-.5))*r*.93*Math.sqrt(Math.max(0,1-(y/r)**2));
      return center(a).add(vec(0,y,z));
    }
    // A crista is a flat pocket: two membranes joined by a rounded rim.
    for(const side of [-1,1])folds.push(grid(10,14,(u,v)=>fold(u,v,side)));
    const edge=Array.from({length:11},(_,j)=>fold(j/10,1));
    rims.push(tubeGeometry(edge,.021,14,6));
    for(let j=0;j<12;j++) lines.push(glow(fold(rand(),rand()),.13,0xff7a1c,.30));
  }
  root.add(new T.Mesh(merge(folds),tint(0xf0682a,.12,{...opts,side:T.DoubleSide})),
    new T.Mesh(merge(rims),tint(0xffb040,.24,opts)));
  for(let j=0;j<420;j++) {
    const x=rand()*1.94-.97, a=TAU*rand();
    const p=center(x).add(vec(0,Math.sin(a),Math.cos(a)).multiplyScalar(breadth(x)*.99));
    particles.push([p,.012+rand()*.030,1,.62+rand()*.3,.36,.55]);
  }
  for(const points of [motes(particles,false),motes(lines)]) {
    points.material.defines.USE_FLEX='';
    points.material.uniforms.bend=flex;
    if(pinch)points.material.uniforms.pinch=pinch;
    root.add(points);
  }
  return root;
}

const solids=new Map();
const once=(key,make)=>{
  if(!solids.has(key)) {
    const g=make();
    g.userData.keep=true;
    solids.set(key,g);
  }
  return solids.get(key);
};
function scatter(geometry,count,rand,lift=0) {
  const p=geometry.attributes.position.array,n=geometry.attributes.normal.array,list=[];
  for(let i=0;i<count;i++) {
    const k=3*Math.floor(rand()*p.length/3);
    list.push(vec(p[k]+n[k]*lift,p[k+1]+n[k+1]*lift,p[k+2]+n[k+2]*lift));
  }
  return list;
}

// Curved, flattened sacs. Edges swell and break into windows where carriers
// bud. The cis face (index 0) bulges toward the ER at negative x.
const golgiTones=[[.98,.46,.50],[1,.55,.44],[1.02,.66,.42],[1.04,.80,.46],[1.06,.98,.54],[1.1,1.14,.66]];
export function golgiStack() {
  const gap=.165,rims=[.96,1.06,1.04,.98,.88,.72];
  const g=once('golgi',()=>carve([-.30,-1.3,-.95],[1.55,1.3,.95],.031,(x,y,z)=>{
    const warp=.05*noise(y*1.7+3,z*1.7,2)+.022*noise(y*5,z*5,7);
    const rho=Math.hypot(y,z*1.42),a=Math.atan2(z,y),level=(x-warp-.34*rho*rho)/gap;
    const i=Math.max(0,Math.min(5,Math.round(level)));
    const edge=rims[i]*(1+.10*Math.sin(a*3+i)+.07*Math.sin(a*7+i*2.4));
    const rim=smooth((rho-edge+.24)/.2);
    let f=.030+.026*rim-Math.abs(level-i)*gap;
    f=Math.min(f,(edge-rho)*.8);
    const window=noise(y*5.4+i*3,z*5.4,i*2.2+9);
    return Math.min(f,(.42+.5*(1-rim)-window)*.12);
  },(x,y,z)=>{
    const rho=Math.hypot(y,z*1.42);
    const t=Math.max(0,Math.min(4.99,(x-.34*rho*rho)/gap)),k=Math.floor(t);
    return golgiTones[k].map((v,c)=>mix(v,golgiTones[k+1][c],t-k));
  },.05));
  return new T.Mesh(g,tint(0xf59a3c,.08,{shade:true}));
}

// The rough ER is one continuous sheet. It leaves the nuclear envelope and
// winds outward in a shallow spiral, so its layers connect without seams.
const home=vec(-.096,.053,.075),nuclear=.366;
function roughGeometry() {
  return once('rough',()=>carve([-.70,-.56,-.42],[.44,.66,.50],.0088,(x,y,z)=>{
    const a=x-home.x,b=y-home.y,c=z-home.z,r=Math.hypot(a,b,c);
    if(r<.36||r>.60)return -.02;
    const phi=(Math.atan2(b,a)/TAU+1.06)%1,pitch=.0405;
    const turn=(r-nuclear*1.035)/pitch-phi,k=Math.max(0,Math.round(turn)),level=k+phi;
    const left=.5+.5*Math.cos((phi-.50)*TAU);
    const most=.55+3.8*smooth(left*1.25-.05)+.6*noise(a*4+9,b*4,c*4);
    const front=.50-.085*level+.16*noise(b*6,a*6,5)-c/r,back=c/r+.86;
    const window=.52-noise(a*15,b*15,c*15)-.5*smooth((level-most+1.1)/1.1);
    const edge=Math.min((most-level)*.03,front*.10,back*.10,window*.05+.004);
    return Math.min(.0098-Math.abs(turn-k)*pitch,edge);
  },(x,y,z)=>{
    const r=Math.hypot(x-home.x,y-home.y,z-home.z),k=clamp((r-.38)/.17);
    return [mix(1.15,.62,k),mix(.72,1.18,k),mix(1.08,1.02,k)];
  },.018));
}
// A smaller patch of the same architecture for the secretory pathway view.
export function reticulum() {
  const g=once('reticulum',()=>carve([-.75,-1.35,-.7],[.95,1.35,.7],.031,(x,y,z)=>{
    const bend=.30*y*y+.06*noise(y*2.4,z*2.4,3),gap=.27;
    const level=(x+bend+.35)/gap+z*.42,i=Math.max(0,Math.min(3,Math.round(level)));
    const edge=1.20-.07*i+.12*noise(z*3,i*2.2,4);
    const window=.50-noise(y*5+i*4,z*5,i*3.3);
    return Math.min(.052-Math.abs(level-i)*gap,(edge-Math.abs(y))*.5,(.58-Math.abs(z)+.06*noise(y*4,i,8))*.5,window*.17+.02);
  },(x)=>[mix(.80,.60,clamp(x+.5)),mix(.70,1.10,clamp(x+.5)),1.12],.06));
  const rand=randomStream(91),root=group(new T.Mesh(g,tint(0x4f7dff,.10,{shade:true})));
  root.add(spheres(scatter(g,620,rand,.026).map((p,i)=>[p,.027,i%3?0xb5e8ff:0x7fbcf0]),7,{emission:.12}));
  return root;
}

// Tubules meet at three-way junctions and spread through the cytoplasm.
function tubules() {
  const rand=randomStream(380),nodes=[];
  while(nodes.length<210) {
    const p=direction(rand).multiplyScalar(.42+.44*Math.sqrt(rand()));
    p.z*=.8;
    const d=p.distanceTo(home);
    if(d<.44||p.length()>.87)continue;
    // The network is densest at the lower left, where the sheet ends.
    if(p.x*.5+p.y*.8>.05+rand()*.75||p.z>.5||nodes.some(q=>q.distanceTo(p)<.080))continue;
    nodes.push(p);
  }
  const parts=[],joints=[],links=new Set();
  nodes.forEach((p,i)=>{
    nodes.map((q,j)=>[q.distanceTo(p),j]).sort((a,b)=>a[0]-b[0]).slice(1,4).forEach(([d,j])=>{
      const id=Math.min(i,j)+'-'+Math.max(i,j);
      if(links.has(id)||d>.23)return;
      links.add(id);
      const q=nodes[j],mid=p.clone().lerp(q,.5);
      if(mid.distanceTo(home)<.40)return;
      const a=p.clone().lerp(q,.3).addScaledVector(direction(rand),d*.16);
      const b=p.clone().lerp(q,.7).addScaledVector(direction(rand),d*.16);
      parts.push(tubeGeometry([p,a,b,q],.0046,14,6));
    });
    joints.push([p,.0066,0xffffff]);
  });
  const material=()=>tint(0x1b9c98,.08,{stream});
  return group(new T.Mesh(merge(parts),material()),spheres(joints,7,{material:material()}));
}

function centrosome() {
  const root=group();
  for(let i=0;i<2;i++) {
    const parts=[], rings=[];
    for(let j=0;j<9;j++) {
      const a=TAU*j/9;
      for(let k=0;k<3;k++) {
        const p=vec(.031*Math.cos(a)+k*.006*Math.cos(a+.73),-.065,.031*Math.sin(a)+k*.006*Math.sin(a+.73));
        parts.push([p,p.clone().add(vec(0,.13,0)),.0043,k?0xf59a2a:0xffd45e]);
        rings.push([p,.0046,0xffc768],[p.clone().add(vec(0,.13,0)),.0046,0xffc768]);
      }
    }
    const barrel=group(rods(parts,{emission:.12}),spheres(rings,8));
    barrel.position.x=i?.05:-.05;
    barrel.rotation.set(.52,i*.56,i*Math.PI/2+.3);
    root.add(barrel);
  }
  const rand=randomStream(77);
  root.add(motes(Array.from({length:130},()=>glow(direction(rand).multiplyScalar(.06+.07*rand()),.016+.02*rand(),0xffc45a,.30)),true,.006));
  return root;
}

export function sac(color,seed,full=true) {
  const rand=randomStream(seed);
  const organelle=group(new T.Mesh(organic(seed,.36,30),film(color,.16,.86,true)));
  const contents=[];
  for(let i=0;i<(full?37:6);i++){
    const pos=direction(rand).multiplyScalar(.7*rand());
    contents.push([pos,.078+rand()*(full?.184:.132),new T.Color(color).multiplyScalar(.5+.7*rand())]);
  }
  organelle.add(spheres(contents,8,{jiggle:[.035,.8]}),motes([glow(vec(0,0,.3),1.5,color,.22)]));
  return organelle;
}

// Microtubules grow steadily at the outer end, then shrink back quickly.
// Bright caps mark ends that are growing, as end-binding proteins do in live
// cells. Growth is computed on the GPU from each filament's own clock.
function trackMaterial() {
  return new T.ShaderMaterial({
    uniforms:{time:view.time,haze:view.haze,depth:view.depth,fade:{value:1}},
    vertexShader:`
      attribute float strand;
      uniform float time;
      varying vec3 norm, eyeward;
      varying vec2 along;
      ${flowSource}
      void main(){
        vec4 mv = modelViewMatrix*vec4(flowing(position),1.);
        norm = normalMatrix*normal; eyeward = -mv.xyz;
        along = vec2(uv.x,strand);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float time, fade;
      uniform vec3 haze, depth;
      varying vec3 norm, eyeward;
      varying vec2 along;
      void main(){
        float k = fract(along.y*.6180), period = 15.+9.*fract(along.y*.317);
        float f = fract(time/period+k), tip = 1.02, growing = 0.;
        if(mod(along.y,2.)>.5){
          growing = smoothstep(0.,.04,f)*(1.-smoothstep(.74,.78,f));
          tip = f<.78 ? mix(.46,.985,f/.78) : mix(.985,.46,smoothstep(.78,1.,f));
        }
        if(along.x>tip) discard;
        float nv = abs(dot(normalize(norm),normalize(eyeward)));
        float cap = growing*exp(-pow((tip-along.x)*34.,2.));
        vec3 c = vec3(.035,.40,.58)*(.45+.85*nv)+vec3(.35,.8,.9)*pow(nv,14.)*.30;
        c += vec3(.55,2.3,1.75)*cap;
        float z = clamp((eyeward.z-depth.x)/depth.y,0.,1.);
        c = mix(c,haze,1.-exp(-3.*z*z-1.*z));
        float show = fade*smoothstep(depth.z*.06,depth.z*.34,eyeward.z);
        if(show<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=show) discard;
        gl_FragColor = vec4(c,1.);
      }`});
}
const [amp,freq,speed]=stream;
const flowSource=`vec3 flowing(vec3 p){ float w=time*${speed}; return p+${amp}*vec3(
  sin(p.y*${freq}+w)+.6*cos(p.z*${freq}*1.7-w*.73),
  sin(p.z*${freq}+w*.89+1.7)+.6*cos(p.x*${freq}*1.6+w*.61),
  sin(p.x*${freq}-w*.77+4.1)+.6*cos(p.y*${freq}*1.8+w*.53)); }`;

function skeleton(e) {
  const rand=randomStream(358);
  const hub=vec(.395,-.175,.262);
  const tracks=group(),lines=[],stable=[];
  for(let i=0,made=0;made<46;i++) {
    const end=direction(rand),mid=hub.clone().lerp(end,.55);
    // Filaments pass around the nucleus, not through it.
    const off=mid.clone().sub(home);
    if(off.length()<.47)off.setLength(.47+.05*rand());
    mid.copy(home).add(off);
    end.multiplyScalar(surface(end,12,.73)*.955);
    // Leave the view of the nucleus clear.
    const front=mid.z>home.z&&Math.hypot(mid.x-home.x,mid.y-home.y)<.40;
    if(end.distanceTo(hub)<.3||front)continue;
    const quarter=hub.clone().lerp(mid,.5).addScaledVector(direction(rand),.025);
    const o2=quarter.clone().sub(home);
    if(o2.length()<.43)quarter.copy(home).add(o2.setLength(.43));
    const geometry=tubeGeometry([hub,quarter,mid,end],.0024,54,6);
    geometry.setAttribute('strand',new T.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(made),1));
    if(made%2===0)stable.push(geometry.parameters.path.getSpacedPoints(64));
    if(made===6)tracks.userData.pin=mid.clone();
    lines.push(geometry);
    made++;
  }
  tracks.add(new T.Mesh(merge(lines),trackMaterial()));
  e.part('microtubules',tracks,tracks.userData.pin,1.45).focus=vec();

  // Motors haul cargo both ways with short pauses, as in live recordings.
  const cargo=66,skins=new T.InstancedMesh(new T.IcosahedronGeometry(1,3),film(0xffffff,.30,.95,false,{power:1.2}),cargo);
  const hearts=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),tint(0xffffff,.42),cargo);
  const tones=[0xffb458,0x6ee7ff,0xb98cff,0x71f5c0,0xff8f7a],dummy=new T.Object3D();
  const plans=Array.from({length:cargo},(_,i)=>{
    const c=new T.Color(tones[i%5]);
    skins.setColorAt(i,c);hearts.setColorAt(i,c);
    return {path:stable[Math.floor(rand()*stable.length)],size:.0085+rand()*.0105,period:15+rand()*20,at:rand(),way:rand()<.6?1:-1,wait:.5+rand()*.45};
  });
  skins.frustumCulled=hearts.frustumCulled=false;
  skins.userData.scenery=hearts.userData.scenery=true;
  const traffic=group(hearts,skins);
  traffic.userData.key='vesicle';
  e.root.add(traffic);
  const p=vec();
  e.animate(t=>{
    plans.forEach(({path,size,period,at,way,wait},i)=>{
      const f=(t/period+at)%1;
      const s=clamp(f-wait*Math.sin(f*TAU*4)/(TAU*4)),u=(way>0?s:1-s)*.93+.05;
      const k=Math.min(63,Math.floor(u*64));
      p.lerpVectors(path[k],path[k+1],u*64-k);
      const q=flow(p,stream,t);
      q.x+=.006*Math.sin(t*2.1+i);q.y+=.006*Math.cos(t*1.7+i*2)+size*.9;
      dummy.position.copy(q);
      const scale=size*smooth(Math.min(f,1-f)*14);
      dummy.scale.setScalar(Math.max(1e-5,scale));dummy.updateMatrix();
      skins.setMatrixAt(i,dummy.matrix);
      dummy.scale.multiplyScalar(.56);dummy.updateMatrix();
      hearts.setMatrixAt(i,dummy.matrix);
    });
    skins.instanceMatrix.needsUpdate=hearts.instanceMatrix.needsUpdate=true;
  });

  const cortex=[],points=[];
  for(let i=0;i<150;i++) {
    const from=direction(rand), to=direction(rand);
    if(from.dot(to)<-.45) continue;
    const pts=[];
    for(let j=0;j<=18;j++) {
      const p=from.clone().lerp(to,j/22).normalize();
      p.multiplyScalar(surface(p,12,.73)*.957);
      pts.push(p);
      if(j%2===0) points.push(glow(p,.011,0x4de7fa,.36));
    }
    cortex.push(tubeGeometry(pts,.0015,28,5));
  }
  const pin=cortex[0].parameters.path.getPoint(.53);
  const actin=group(new T.Mesh(merge(cortex),tint(0x1fb6dd,.14,{transparent:true,opacity:.34,depthWrite:false,stream:swell})),
    motes(points,true,0,swell));
  const cage=[];
  for(let i=0;i<26;i++){
    const a=i/26*TAU;
    cage.push(tubeGeometry(Array.from({length:12},(_,j)=>{
      const r=.423+j*.031;
      const angle=a+.13*Math.sin(j*.6+i)+j*.079;
      return vec(r*Math.cos(angle)-.08,r*Math.sin(angle),-.236+.20*Math.cos(i*1.7+j*.29));
    }),.0027,34,5));
  }
  const scaffold=group(new T.Mesh(merge(cage),tint(0x8a6fe0,.18,{transparent:true,opacity:.5,depthWrite:false,stream})));
  e.part('intermediate',scaffold,vec(-.19,.46,-.23),1.28);
  e.part('actin',actin,pin,1.6);
  e.part('centrosome',centrosome(),vec(),5,1,.06).position.copy(hub);
  e.animate(t=>e.parts.find(p=>p.key==='centrosome').node.position.copy(flow(hub,stream,t)));
}

export function cellScene() {
  const e=new Exhibit('cell',36);
  e.nm=10000;e.drift=.15;
  const rand=randomStream(384);
  e.part('membrane',boundary(),vec(-.55,.78,.257),1.16,-1,-.025);
  const {n,nucleolus,chromatin,pores,env}=nucleus();
  n.position.copy(home);
  n.scale.setScalar(nuclear);
  e.part('nucleus',n,vec(-.55,.22,.7),2.13,-1,-.02);
  e.part('nucleolus',nucleolus,vec(),5.32,1,.035);
  e.part('chromatin',chromatin,vec(-.34,-.48,.19),2.37);
  e.part('pores',pores,pores.userData.pin,4.86);
  // A stream of pre-ribosomal particles passes through one highlighted
  // pore. Keep positions in nuclear coordinates so they align during orbit.
  const gate=pores.userData.pin;
  const normal=gate.clone().normalize();
  const exportPath=new T.CatmullRomCurve3([
    nucleolus.position.clone(),
    nucleolus.position.clone().lerp(gate,.51).add(vec(.08,.01,.04)),
    gate.clone().addScaledVector(normal,-.085),gate,
    gate.clone().addScaledVector(normal,.085),
    gate.clone().addScaledVector(normal,.35).add(vec(-.19,.07,.03))
  ]);
  const half=complex(['large','largeRNA'],2.4),low=complex(['small','smallRNA'],2.4);
  const lump=(parts,color,size,emission=.2)=>{
    const g=group(...Object.values(parts).map((s,i)=>protein(s,i?color[1]:color[0],{emission})));
    g.scale.setScalar(size/125);
    return group(g);
  };
  const cargo=group();
  cargo.userData.key='pores';
  n.add(cargo);
  for(let i=0;i<4;i++) {
    const subunit=lump(i%2?low:half,[0x46ffd9,0x28c8d8],1,.5);
    subunit.add(motes([glow(vec(),5,0x54faff,.62)]));
    cargo.add(subunit);
    e.animate(t=>{
      const f=(t/9+i/4)%1;
      subunit.position.copy(exportPath.getPointAt(f));
      subunit.scale.setScalar(.022*smooth(Math.sin(f*Math.PI)*3.4));
      subunit.rotation.set(t*.5,t*.9+i,0);
    });
  }
  // Inside the nucleus, inspected structures come forward and others recede.
  e.nested=[env,nucleolus,chromatin,pores,cargo];
  e.layer=(node,key)=>{
    if(!key||key==='cytosol')return 1;
    if(!['nucleus','nucleolus','chromatin','pores'].includes(key))return 0;
    if(node===env)return key==='nucleus'?1:.45;
    return key==='nucleus'||node===chromatin===(key==='chromatin')?1:0;
  };
  const rough=group(new T.Mesh(roughGeometry(),tint(0x5585f7,.08,{shade:true,stream})));
  const dots=scatter(roughGeometry(),2000,rand,.0045).map((p,i)=>[p,.0036+.0012*rand(),i%3?0x86c8f2:0x4f8fd0]);
  // The outer nuclear membrane carries ribosomes too.
  for(let i=0;i<360;i++) {
    const p=direction(rand);
    dots.push([p.multiplyScalar(nuclear*(surface(p,13,.51)+.010)).add(home),.0034,0x86bdf0]);
  }
  rough.add(spheres(dots,5,{emission:.12,stream}));
  e.part('rough',rough,vec(-.46,.30,.10),1.95,-1,-.045).focus=home.clone();
  const mesh=tubules();
  e.part('smooth',mesh,vec(-.42,-.52,.10),1.75,-1,.108).focus=vec(-.2,-.32,0);

  const golgi=group(golgiStack());
  golgi.scale.setScalar(.205);
  golgi.rotation.set(.12,-.24,.40);
  golgi.position.set(.405,.225,.135);
  e.part('golgi',golgi,vec(.3,.35,.5),3.0,1,-.157).focus=vec(.45,0,0);
  const buds=Array.from({length:22},(_,i)=>{
    const a=rand()*TAU,layer=Math.floor(rand()*6),r=.98-.05*layer;
    const from=vec(.34*r*r+layer*.165,Math.cos(a)*r,Math.sin(a)*r*.66);
    const b=bead(1,[0xffa85a,0xffc877,0xff8a63][i%3],.22,12);
    golgi.add(b);
    return {b,from,out:vec((layer-2)*.09,Math.cos(a)*.30,Math.sin(a)*.24),size:.034+rand()*.03,period:7+rand()*6,at:rand()};
  });
  e.animate(t=>buds.forEach(({b,from,out,size,period,at})=>{
    const f=(t/period+at)%1;
    b.position.copy(from).addScaledVector(out,smooth(f*1.1-.1));
    b.scale.setScalar(Math.max(1e-4,size*smooth(f*4)*(1-smooth((f-.78)/.22))));
  }));
  e.animate(t=>{golgi.rotation.x=.12+.045*Math.sin(.41*t);golgi.position.copy(flow(vec(.405,.225,.135),stream,t))});

  const mitoPos=[
    [.318,.625,.11,.212,-.32,1],[-.665,-.20,.35,.140,-1.02,1],[.592,-.447,.12,.176,.95,1],
    [-.326,-.700,-.02,.144,-.19,1],[-.590,.470,.27,.135,.89,1.12],
    [-.24,.60,-.50,.145,.16,1.3],[.086,-.560,.42,.140,-.3,1.1],[.70,.10,-.40,.15,1.35,1.4],
    [-.66,.10,-.42,.14,1.2,1.3],[.30,-.60,-.48,.15,.5,1.35],[-.10,.755,.20,.105,.08,1.2],
    [-.34,-.48,-.56,.13,-.7,1.3],[.62,.44,-.30,.13,-.9,1.2],
  ];
  const split={value:0};
  mitoPos.forEach(([x,y,z,s,r,long],i)=>{
    const flex={value:new T.Vector4(.036,2.6+rand(),.55+rand()*.35,i*2.1)};
    const m=mitochondrialModel(i+2,flex,i===2?split:undefined);
    m.scale.set(s*long,s,s);m.position.set(x,y,z);m.rotation.z=r;
    if(!i) e.part('mitochondrion',m,vec(0,.061,.28),4.28,1,-.078);
    else {m.userData.key='mitochondrion';e.root.add(m);}
    // Fresh ATP leaves for the cytosol.
    const atp=orb(.034,0xffd84a);
    m.add(atp);
    e.animate(t=>{
      const p=flow(vec(x,y,z),stream,t);
      m.position.set(p.x+.012*Math.cos(t*.27+i),p.y+.015*Math.sin(t*.33+i*1.3),p.z);
      m.rotation.set(.22*Math.sin(t*.31+i),.16*Math.sin(t*.23+i),r+.07*Math.sin(t*.19+i*2));
      const f=(t*.31+i*.14)%1;
      atp.position.set(.3*Math.cos(i*3+t*.2),.11+.62*f,.23+.3*f);
      atp.scale.setScalar(Math.max(1e-4,Math.sin(Math.PI*f)));
    });
  });
  // One mitochondrion divides, drifts as two and fuses again.
  e.animate(t=>{const f=(t/26+.18)%1;split.value=smooth((f-.12)/.26)*(1-smooth((f-.62)/.24))});

  skeleton(e);
  const organelles=[
    ['lysosome',0x86f040,-.690,.035,.34,.078,-1,.145],
    ['peroxisome',0x2df0a8,.395,-.635,.20,.062,1,.074],
    ['endosome',0x249cf0,.722,.120,.243,.074],
    ['lipid',0xffb52a,-.262,.705,.271,.060],
    ['vesicle',0xf9a24a,.323,.44,.30,.033],
  ];
  organelles.forEach(([id,c,x,y,z,r,side,lift],i)=>{
    const obj=id==='lipid'?bead(1,c,.16,28):sac(c,i+4);
    obj.scale.setScalar(r);obj.position.set(x,y,z);
    e.part(id,obj,vec(),Math.min(9,.49/r),side,lift);
    e.animate(t=>{
      obj.rotation.y=t*.24;
      obj.position.copy(flow(vec(x,y,z),stream,t));
      obj.position.y+=.011*Math.sin(t*.55+i*4);
    });
  });
  const extras=[[-.12,-.80,.12,.045,0x86f040],[.52,.60,.24,.040,0x86f040],[-.52,-.62,.25,.042,0x2df0a8],
    [.80,-.18,.16,.050,0x249cf0],[-.80,.24,.10,.038,0x249cf0],[.10,.80,-.16,.050,0x2df0a8]];
  extras.forEach(([x,y,z,r,c],i)=>{
    const obj=sac(c,i+31,i%2===0);
    obj.scale.setScalar(r);
    obj.userData.key=c===0x86f040?'lysosome':c===0x2df0a8?'peroxisome':'endosome';
    e.root.add(obj);
    e.animate(t=>{obj.position.copy(flow(vec(x,y,z),stream,t));obj.rotation.y=.2*t+i});
  });
  const ribos=[],cloud=[],glints=[];
  for(let i=0;i<7600;i++) {
    const p=direction(rand).multiplyScalar(.413+.526*Math.sqrt(rand()));
    const k=rand();
    if(p.distanceTo(home)<.39)continue;
    cloud.push([p,.0036+.017*rand()**5,.22,.50+k*.40,.62+k*.36,.26+k*.38]);
    if(i%11===0) glints.push(glow(p,.014+rand()*.026,i%2?purple:cyan,rand()*.46));
    if(i%13===0&&p.z<.42) ribos.push([p,.0056+rand()*.004,0x8fd4fa]);
  }
  const cytoplasm=group(motes(cloud,false,.011,stream),motes(glints,true,.022,stream));
  e.part('cytosol',cytoplasm,vec(.45,-.05,.32),1.25);

  // Several ribosomes follow one another along a message. The far end of the
  // chain shows each growing protein.
  const free=group(spheres(ribos,5,{jiggle:[.004,.9],stream}));
  const chain=Array.from({length:25},(_,i)=>vec(.02+i*.012,-.735+Math.sin(i*.24)*.040,.40+Math.cos(i*.19)*.04));
  const mrna=tube(chain,.0032,0xff73ce,64);
  free.add(mrna);
  const body=complex(['large','largeRNA','small','smallRNA'],2.4),message=new T.CatmullRomCurve3(chain);
  for(let j=0;j<5;j++){
    const pair=group(protein(body.large,0x9a83ff),protein(body.largeRNA,0x6e6af0),protein(body.small,0x7fe3ff),protein(body.smallRNA,0x3aaee0));
    pair.children.forEach(c=>c.geometry.userData.keep=true);
    const holder=group(pair);
    pair.scale.setScalar(1/125);
    const tail=new T.Mesh(tubeGeometry(Array.from({length:14},(_,k)=>vec(.55*Math.sin(k*1.1),1.1+k*.22,.5*Math.cos(k*.9))),.09,50,6),tint(0xff9d6b,.2));
    holder.add(tail);
    free.add(holder);
    e.animate(t=>{
      const f=(t*.031+j/5)%1;
      holder.position.copy(message.getPoint(f));
      holder.scale.setScalar(.026*smooth(Math.min(f,1-f)*12)+1e-5);
      holder.rotation.set(.3*Math.sin(j*2+t*.2),j*1.3,.2*Math.sin(t*.3+j));
      tail.scale.set(f+.02,f+.02,f+.02);tail.position.y=.9*(1-f);
    });
  }
  e.part('ribosome',free,chain[12],4.41,1,.087);
  // One carrier follows a simplified secretory path to the surface. Separate
  // ER-to-Golgi carriers and outbound vesicles represent distinct compartments.
  const routes=[
    [vec(.12,.405,.12),vec(.22,.400,.20),vec(.30,.330,.20),vec(.385,.255,.17)],
    [vec(.575,.285,.10),vec(.69,.350,.20),vec(.79,.420,.17),vec(.865,.470,.14)],
    [vec(.955,-.033,.09),vec(.86,.03,.16),vec(.79,.083,.215),vec(.735,.120,.24)]
  ];
  routes.forEach((pts,i)=>{
    const line=new T.CatmullRomCurve3(pts),end=pts[3];
    const flash=motes([glow(vec(),1,[0xb9a2ff,0xffd487,0x8ff6ff][i],.85)]);
    e.root.add(flash);
    const pulse=[];
    for(let j=0;j<3;j++){
      const carrier=sac([0xd9a5ff,0xffb547,0x7ff4ff][i],j+12,false);
      carrier.userData.key='vesicle';
      e.root.add(carrier);
      pulse.push(j);
      e.animate(t=>{
        const f=(t/(9+i)+j/3+i*.26)%1;
        carrier.position.copy(flow(line.getPoint(smooth(f)*.4+f*.6),stream,t));
        carrier.scale.setScalar(.024*smooth(Math.min(f,1-f)*8)+1e-5);
      });
    }
    // A brief glow marks each membrane fusion.
    e.animate(t=>{
      const f=((t/(9+i)+i*.26)*3+.12)%1;
      flash.position.copy(flow(i===2?pts[3]:end,stream,t));
      flash.scale.setScalar(.02+.13*f);
      flash.material.uniforms.gain.value=Math.max(0,smooth(f*9)*(1-f)**2.2);
    });
  });
  const machine=complex(['alphaNear','betaNear','betaFar','alphaFar','unfoldase','lid'],1.8);
  const paint={alphaNear:0x6d74f0,betaNear:0xb060f2,betaFar:0xb060f2,alphaFar:0x6d74f0,unfoldase:0x2fc7b5,lid:0x59a0e8};
  const complexBody=group(...Object.entries(machine).map(([k,g])=>protein(g,paint[k],{emission:.12})));
  complexBody.scale.setScalar(1/170);
  const degradation=group(complexBody);
  const crumbs=spheres(Array.from({length:9},()=>[vec(),.05,0xffa24d]),8,{emission:.4}),dummy=new T.Object3D();
  degradation.add(crumbs);
  e.animate(t=>{
    for(let k=0;k<9;k++) {
      const f=(t/5+k/9)%1;
      dummy.position.set(.95+f*1.2,.26*f*Math.sin(k*2.4),.26*f*Math.cos(k*1.9));
      dummy.scale.setScalar(.06*Math.sin(f*Math.PI)+1e-5);dummy.updateMatrix();
      crumbs.setMatrixAt(k,dummy.matrix);
    }
    crumbs.instanceMatrix.needsUpdate=true;
  });
  const post=vec(-.300,-.430,.560);
  degradation.scale.setScalar(.040);
  e.part('proteasome',degradation,vec(),8);
  e.animate(t=>{
    degradation.position.copy(flow(post,stream,t));
    degradation.rotation.set(t*.16,.5*Math.sin(t*.13),-.9+.2*Math.sin(t*.1));
  });
  e.animate(t=>{nucleolus.scale.setScalar(1+Math.sin(t*.7)*.022);chromatin.rotation.y=.05*Math.sin(.21*t)});
  return e;
}
