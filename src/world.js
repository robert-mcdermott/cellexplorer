import * as T from '../vendor/three.module.js';
import { motes, texture, clockUniform, randomStream, view, TAU } from './optics.js';

const V = T.Vector3;
const FIELD = 27*Math.PI/180;

const medium = () => new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthWrite:false, depthTest:false,
  uniforms:{tex:{value:texture()}, phase:clockUniform, home:{value:0}, aspect:{value:1.6},
    mood:{value:new T.Color(0,.145,.22)}},
  vertexShader:`
    varying vec2 coord;
    void main(){coord=uv; gl_Position=vec4(position.xy,.9999,1.);}
  `,
  fragmentShader:`
    varying vec2 coord;
    uniform sampler2D tex;
    uniform vec3 mood;
    uniform float phase, home, aspect;
    void main(){
      vec2 p = coord;
      vec2 loc = mix(vec2(.5,.5),vec2(.69,.55),home);
      vec2 q = (p-loc)*vec2(aspect,1.);
      float h = length(q);
      vec2 uv = .15*q+vec2(.0016*phase,.0005*phase);
      vec3 t = texture2D(tex,uv+texture2D(tex,uv*.6-.0007*phase).rg*.05).rgb;
      vec3 m = texture2D(tex,q*.37+t.rg*.09).rgb;
      float dust = .54*t.r+.4*t.g+.23*m.r+.25*m.g;
      // Shafts of light fan out from the condenser above the stage.
      vec2 from = p-vec2(.34,1.55);
      float angle = atan(from.x*aspect,-from.y);
      float beam = texture2D(tex,vec2(angle*.62+.003*phase,.37)).r*.6+
        texture2D(tex,vec2(angle*1.7-.004*phase,.11)).g*.4;
      beam = smoothstep(.40,.80,beam)*smoothstep(1.75,.35,length(from));
      vec3 cold = vec3(.0008,.0030,.0105);
      cold += vec3(.0006,.0048,.0125)*dust;
      cold += mood*.20*pow(max(0.,1.-h*.86),2.4)*dust;
      cold += mix(mood,vec3(.0,.13,.19),.5)*beam*dust*.105;
      cold += vec3(.030,.010,.075)*(1.-smoothstep(0.,.8,length((p-vec2(.84,.16))*vec2(aspect,1.))))*dust*.20;
      gl_FragColor=vec4(cold,1.);
    }`,
}));

// Out-of-focus cells are drawn onto a shared sprite, with the sharp 3D
// specimen and foreground particles rendered separately.
function distantCell() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const rand = randomStream(877);
  ctx.translate(128,128);
  const grad = ctx.createRadialGradient(0,0,0,0,0,127);
  for(const [stop,color] of [[0,'#1576a9'],[.3,'#1d4ea4'],[.49,'#053f79'],[.65,'#008cbd'],[.72,'#38eafa'],[.78,'#057dbc55'],[1,'#0066ab00']]) grad.addColorStop(stop,color);
  ctx.fillStyle=grad;
  ctx.fillRect(-128,-128,256,256);
  for(let i=0;i<780;i++) {
    const angle=rand()*TAU, r=96*Math.sqrt(rand());
    ctx.fillStyle=i%2?'#00185688':'#72ffff99';
    ctx.beginPath();
    ctx.arc(r*Math.sin(angle),r*Math.cos(angle),rand()*5,0,TAU);
    ctx.fill();
  }
  const blurred=document.createElement('canvas');
  blurred.width=blurred.height=256;
  const b=blurred.getContext('2d');
  b.filter='blur(7px)';
  b.drawImage(c,0,0);
  return new T.CanvasTexture(blurred);
}

export function dispose(group) {
  group.traverse(child=>{
    child.geometry?.dispose();
    child.material?.dispose();
    if(child.isInstancedMesh) child.dispose();
  });
  group.clear();
}

// Screen-space passes. Light is gathered in half-float targets, then ambient
// shadow, bloom and a filmic curve are applied together at the end.
const quad = new T.PlaneGeometry(2,2);
function pass(fragmentShader,uniforms,defines={}) {
  return new T.ShaderMaterial({defines,uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending,
    vertexShader:'varying vec2 at; void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 at;\n'+fragmentShader});
}
const occlusion = () => pass(`
  uniform sampler2D depth;
  uniform vec2 size, clip, span;
  uniform float reach;
  float linear(float d){ return clip.x*clip.y/(clip.y-d*(clip.y-clip.x)); }
  vec3 eye(vec2 p){ float z=linear(texture2D(depth,p).r); return vec3((p*2.-1.)*span*z,-z); }
  void main(){
    float raw = texture2D(depth,at).r;
    if(raw>=.99999){gl_FragColor=vec4(1.);return;}
    vec3 o = eye(at);
    vec2 e = 1./size;
    vec3 l=o-eye(at-vec2(e.x,0.)), r=eye(at+vec2(e.x,0.))-o;
    vec3 d=o-eye(at-vec2(0.,e.y)), u=eye(at+vec2(0.,e.y))-o;
    vec3 n = normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
    float spin = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float px = reach/(-o.z*span.y*2.)*size.y;
    float sum = 0.;
    for(int i=0;i<14;i++){
      float f = (float(i)+.5)/14.;
      float a = spin+float(i)*2.39996;
      vec2 p = at+vec2(cos(a),sin(a))*f*px*e;
      vec3 v = eye(p)-o;
      float dd = dot(v,v);
      sum += max(0.,dot(v,n)-reach*.03)/(dd/reach+reach*.05)*max(0.,1.-dd/(reach*reach));
    }
    gl_FragColor = vec4(max(0.,1.-sum*.150),-o.z,0.,1.);
  }`,{depth:{value:null},size:{value:new T.Vector2()},clip:{value:new T.Vector2()},
    span:{value:new T.Vector2()},reach:{value:30}});
const smoothing = () => pass(`
  uniform sampler2D map;
  uniform vec2 step;
  uniform float reach;
  void main(){
    vec4 c = texture2D(map,at);
    float s = c.r*.2, w = .2;
    for(int i=1;i<5;i++) for(int k=-1;k<2;k+=2){
      vec4 q = texture2D(map,at+step*float(i*k));
      float f = exp(-float(i*i)*.10)*exp(-abs(q.g-c.g)/(reach*.35))*.2;
      s += q.r*f; w += f;
    }
    gl_FragColor = vec4(s/w,c.g,0.,1.);
  }`,{map:{value:null},step:{value:new T.Vector2()},reach:{value:30}});
const shrink = () => pass(`
  uniform sampler2D map;
  uniform vec2 texel;
  uniform float first;
  vec3 tap(float x,float y){ return min(texture2D(map,at+texel*vec2(x,y)).rgb,vec3(24.)); }
  vec3 box(vec3 a,vec3 b,vec3 c,vec3 d){
    vec4 w = vec4(1.);
    if(first>.5) w = 1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));
    return (a*w.x+b*w.y+c*w.z+d*w.w)/(w.x+w.y+w.z+w.w);
  }
  void main(){
    vec3 a=tap(-2.,2.),b=tap(0.,2.),c=tap(2.,2.),d=tap(-2.,0.),e=tap(0.,0.),f=tap(2.,0.);
    vec3 g=tap(-2.,-2.),h=tap(0.,-2.),i=tap(2.,-2.);
    vec3 j=tap(-1.,1.),k=tap(1.,1.),l=tap(-1.,-1.),m=tap(1.,-1.);
    vec3 col = box(j,k,l,m)*.5+(box(a,b,d,e)+box(b,c,e,f)+box(d,e,g,h)+box(e,f,h,i))*.125;
    if(first>.5){
      float l2 = max(col.r,max(col.g,col.b));
      col *= .10+.90*smoothstep(.42,1.5,l2);
    }
    gl_FragColor = vec4(col,1.);
  }`,{map:{value:null},texel:{value:new T.Vector2()},first:{value:0}});
const grow = () => pass(`
  uniform sampler2D map, base;
  uniform vec2 texel;
  uniform float mixing;
  void main(){
    vec3 s = texture2D(map,at).rgb*4.;
    for(int x=-1;x<2;x++) for(int y=-1;y<2;y++){
      if(x==0&&y==0) continue;
      s += texture2D(map,at+texel*vec2(x,y)).rgb*((x==0||y==0)?2.:1.);
    }
    gl_FragColor = vec4(mix(texture2D(base,at).rgb,s/16.,mixing),1.);
  }`,{map:{value:null},base:{value:null},texel:{value:new T.Vector2()},mixing:{value:.6}});
const develop = () => pass(`
  uniform sampler2D map, bloom, shadow;
  uniform vec2 size;
  uniform vec3 veilColor;
  uniform float time, glow, rush, veil, aspect;
  vec3 light(vec2 p){
    vec3 c = texture2D(map,p).rgb;
    float l = dot(c,vec3(.25,.6,.15));
    return c*mix(texture2D(shadow,p).r,1.,smoothstep(.45,1.5,l));
  }
  vec3 curve(vec3 x){
    // Compress brightness first and let only the hottest light turn white.
    float peak = max(x.r,max(x.g,x.b))+1e-5;
    vec3 a = clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
    float p = clamp((peak*(2.51*peak+.03))/(peak*(2.43*peak+.59)+.14),0.,1.);
    return mix(x/peak*p,a,.40);
  }
  void main(){
    vec2 r = at-.5;
    vec3 c;
    if(rush>.002){
      // Moving through the specimen streaks the light toward the edges.
      c = vec3(0.);
      float j = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<12;i++){
        float f = (float(i)+j)/12.;
        c += light(.5+r*(1.-rush*.34*f));
      }
      c /= 12.;
    }else c = light(at);
    c += texture2D(bloom,at).rgb*glow;
    float edge = dot(r*vec2(mix(1.,aspect,.45),1.),r*vec2(mix(1.,aspect,.45),1.));
    c *= 1.-.62*smoothstep(.10,.78,edge);
    c = curve(c*1.06);
    // Deepen the shadows and hold color in the midtones.
    float y = dot(c,vec3(.2126,.7152,.0722));
    c = max(vec3(0.),mix(vec3(y),c,1.06));
    c = mix(c,c*c*(3.-2.*c),.30);
    c = mix(c,veilColor,veil);
    c = mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
    float g = fract(sin(dot(gl_FragCoord.xy+fract(time*7.13)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;
    c += g*(.010+.012*(1.-smoothstep(0.,.5,dot(c,vec3(.33)))));
    gl_FragColor = vec4(c,1.);
  }`,{map:{value:null},bloom:{value:null},shadow:{value:null},size:{value:new T.Vector2()},
    veilColor:{value:new T.Color(.0007,.004,.012)},time:clockUniform,glow:{value:.62},
    rush:{value:0},veil:{value:0},aspect:{value:1.6}});

export class World {
  constructor(canvas) {
    this.canvas=canvas;
    this.renderer = new T.WebGLRenderer({canvas,alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
    this.renderer.info.autoReset=false;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(FIELD*180/Math.PI,1.6,10,10000);
    this.bg = medium();
    this.bg.frustumCulled=false;
    this.bg.renderOrder = -100;
    this.layer = new T.Group();
    this.floaters = new T.Group();
    this.scene.add(this.bg,this.layer,this.floaters);
    this.blur = distantCell();
    this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.quality = 1;
    this.stage = new T.Scene();
    this.flat = new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.card = new T.Mesh(quad,null);
    this.card.frustumCulled=false;
    this.stage.add(this.card);
    this.passes = {occlusion:occlusion(),smoothing:smoothing(),shrink:shrink(),grow:grow(),develop:develop()};
    this.targets = [];
    this.resize();
  }

  resize() {
    const {clientWidth:w,clientHeight:h} = this.canvas;
    if(!w||!h)return;
    this.w=w; this.h=h;
    this.px = Math.min(devicePixelRatio,2,Math.sqrt(5200000/(w*h)))*this.quality;
    this.sharpen();
    this.background();
  }
  // Allocate the light buffers for the current resolution.
  sharpen() {
    const {w,h,camera}=this;
    this.renderer.setPixelRatio(this.px);
    this.renderer.setSize(w,h,false);
    const W=Math.round(w*this.px),H=Math.round(h*this.px);
    this.targets.forEach(t=>t.dispose());
    const target=(x,y,opts={})=>{
      const t=new T.WebGLRenderTarget(Math.max(1,x|0),Math.max(1,y|0),
        {type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,...opts});
      this.targets.push(t);
      return t;
    };
    this.targets=[];
    this.light=target(W,H,{depthBuffer:true,samples:4});
    this.light.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);
    this.shade=[target(W/2,H/2),target(W/2,H/2)];
    this.down=[];this.up=[];
    for(let i=0,x=W/2,y=H/2;i<6&&Math.min(x,y)>7;i++,x/=2,y/=2) {
      this.down.push(target(x,y));this.up.push(target(x,y));
    }
    const eye=h/2/Math.tan(FIELD/2);
    Object.assign(camera,{aspect:w/h,near:eye*.03,far:eye*9});
    camera.position.z=eye;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.eye=view.eye.value=eye;
    view.px.value=this.px;
    this.bg.material.uniforms.aspect.value=w/h;
    this.passes.develop.uniforms.aspect.value=w/h;
    this.pace={time:0,count:0,calm:0};
  }

  // Trade a little resolution for a steady frame rate on slower graphics.
  measure(interval) {
    if(interval>.25)return;
    const p=this.pace;
    p.time+=interval;
    if(++p.count<50)return;
    const mean=p.time/p.count;
    p.time=p.count=0;
    if(mean>.0235&&this.quality>.5)this.quality=Math.max(.5,this.quality*.85);
    else return;
    this.px=Math.min(devicePixelRatio,2,Math.sqrt(5200000/(this.w*this.h)))*this.quality;
    this.sharpen();
  }

  // Convert a position on screen to the plane at depth z.
  at(x,y,z=0) {
    const k=(this.eye-z)/this.eye;
    return new V((x-this.w/2)*k,(this.h/2-y)*k,z);
  }

  background() {
    const w=this.w, h=this.h, s=Math.min(w,h);
    dispose(this.floaters);
    const rand = randomStream(172);
    const particles=[];
    for(let i=0;i<w*h/900;i++) {
      const z=-1900+rand()*2500;
      const r=(.8+rand()**4*4.2);
      const p=this.at(rand()*w*1.2-w*.1,rand()*h*1.2-h*.1,z);
      const c=rand();
      const tint=c<.13 ? [1,.52,.2] : c<.3 ? [.74,.38,1] : [.28,.86,1];
      particles.push([p,r,...tint,.20+rand()**3*.62]);
    }
    for(let i=0;i<120;i++) {
      particles.push([this.at(w*rand(),h*rand(),-900),10+rand()**2*78,
        .2,.66,.98,.02+rand()**4*.22]);
    }
    this.floaters.add(motes(particles,true,13));
    const cells = [
      [.436,.138,.18,.39],[.966,.127,.34,.34],[.91,.325,.1,.29],
      [.99,.69,.23,.32],[.36,.75,.13,.22],[.55,.88,.24,.47],
      [.14,.12,.11,.24],[.065,.915,.37,.26],[.018,.41,.12,.2],
      [.57,-.025,.135,.38],[.82,.96,.119,.4],[.76,.2,.17,.22],
      [.478,.36,.09,.5],[.29,.02,.23,.17],[.98,.99,.38,.29],
    ];
    this.cells=[];
    for(const [x,y,size,opacity] of cells) {
      const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
        uniforms:{map:{value:this.blur},opacity:{value:opacity*.17}},
        vertexShader:'varying vec2 c;void main(){c=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:'varying vec2 c;uniform sampler2D map;uniform float opacity;void main(){vec4 t=texture2D(map,c);gl_FragColor=vec4(t.rgb*t.rgb,t.a*opacity);}'});
      const card=new T.Mesh(quad.clone(),material);
      card.renderOrder=-1;card.visible=this.distant??true;
      const z=-900-1500*rand();
      card.position.copy(this.at(w*x,h*y,z));
      card.userData.origin=card.position.clone();
      card.scale.setScalar(s*size*.5*(this.eye-z)/this.eye);
      this.cells.push(card);
      this.floaters.add(card);
    }
  }

  // Set the color of the medium. Other cells are only in view at cell scale.
  enter({mood=[0,.145,.22],distant=false}={}) {
    this.bg.material.uniforms.mood.value.setRGB(...mood);
    view.haze.value.setRGB(.0015+mood[0]*.10,.0035+mood[1]*.055,.013+mood[2]*.085);
    this.distant=distant;
    this.cells.forEach(c=>c.visible=distant);
  }

  // `reach` is the size of the focused model on screen and `drift` follows
  // the orientation of the model, so near and far layers slide past each other.
  render(t,{reach=this.h*.45,lean=null,rush=0,veil=0}={}) {
    clockUniform.value=t;
    const far=Math.max(reach*1.9,this.h*.5);
    view.depth.value.set(this.eye-reach*.15,far,this.eye);
    this.cells.forEach((card,i)=>{
      const time=t*.16+i*1.7;
      card.position.copy(card.userData.origin);
      card.position.x+=16*Math.sin(time);
      card.position.y+=22*Math.cos(time*.83);
    });
    if(lean)this.floaters.rotation.set(lean.x*.10,lean.y*.10,0);
    const {renderer,passes:p}=this;
    const draw=(material,target)=>{
      this.card.material=material;
      renderer.setRenderTarget(target);
      renderer.render(this.stage,this.flat);
    };
    renderer.info.reset();
    renderer.setRenderTarget(this.light);
    renderer.render(this.scene,this.camera);
    const [a,b]=this.shade,{width:sw,height:sh}=a,o=p.occlusion.uniforms;
    o.depth.value=this.light.depthTexture;
    o.size.value.set(sw,sh);
    o.clip.value.set(this.camera.near,this.camera.far);
    const tall=Math.tan(FIELD/2);
    o.span.value.set(tall*this.w/this.h,tall);
    o.reach.value=p.smoothing.uniforms.reach.value=Math.max(9,Math.min(90,reach*.085));
    draw(p.occlusion,a);
    p.smoothing.uniforms.map.value=a.texture;
    p.smoothing.uniforms.step.value.set(1/sw,0);
    draw(p.smoothing,b);
    p.smoothing.uniforms.map.value=b.texture;
    p.smoothing.uniforms.step.value.set(0,1/sh);
    draw(p.smoothing,a);
    let source=this.light;
    this.down.forEach((t2,i)=>{
      const u=p.shrink.uniforms;
      u.map.value=source.texture;u.texel.value.set(1/source.width,1/source.height);u.first.value=i?0:1;
      draw(p.shrink,t2);source=t2;
    });
    for(let i=this.down.length-2;i>=0;i--) {
      const u=p.grow.uniforms;
      u.map.value=source.texture;u.texel.value.set(1/source.width,1/source.height);
      u.base.value=this.down[i].texture;
      draw(p.grow,this.up[i]);source=this.up[i];
    }
    const u=p.develop.uniforms;
    u.map.value=this.light.texture;u.bloom.value=source.texture;u.shadow.value=a.texture;
    u.rush.value=rush;u.veil.value=veil;
    draw(p.develop,null);
  }
}
