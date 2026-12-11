import * as T from '../vendor/three.module.js';
import { motes, texture, clockUniform, randomStream, TAU } from './optics.js';

const V = T.Vector3;
const medium = () => new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  depthWrite:false, depthTest:false,
  uniforms:{tex:{value:texture()}, phase:clockUniform, home:{value:0}},
  vertexShader:`
    varying vec2 coord;
    void main(){coord=uv; gl_Position=vec4(position.xy,.9999,1.);}
  `,
  fragmentShader:`
    varying vec2 coord;
    uniform sampler2D tex;
    uniform float phase, home;
    void main(){
      vec2 p = coord;
      vec2 loc = mix(vec2(.5,.5),vec2(.69,.55),home);
      float h = length((p-loc)*vec2(1.45,1.));
      vec2 uv = .16*p+vec2(.002*phase,0.);
      vec3 t = texture2D(tex,uv+texture2D(tex,uv*.6).rg*.038).rgb;
      vec3 m = texture2D(tex,p*.44+t.rg*.07).rgb;
      float dust = .54*t.r+.4*t.g+.23*m.r+.25*m.g;
      float beam = texture2D(tex, vec2((p.x-.34*p.y)*.4,.12*p.y)+.006*t.r).r;
      vec3 cold = vec3(.003,.008,.028);
      cold += vec3(.004,.025,.055)*dust;
      cold += vec3(.005,.145,.22)*pow(max(0.,1.-h*.88),2.)*dust;
      cold += vec3(.0,.124,.17)*smoothstep(.32,1.24,p.y)*beam*dust*1.38*(1.-abs(p.x-loc.x));
      cold += vec3(.015,.041,.135)*(1.-smoothstep(0.,.65,abs(p.x-.77)+abs(p.y-.11)))*dust*.25;
      cold += (m.b-.5)*.018;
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
  b.filter='blur(5px)';
  b.drawImage(c,0,0);
  const tex = new T.CanvasTexture(blurred);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function dispose(group) {
  group.traverse(child=>{
    child.geometry?.dispose();
    child.material?.dispose();
    if(child.isInstancedMesh) child.dispose();
  });
  group.clear();
}

export class World {
  constructor(canvas) {
    this.canvas=canvas;
    this.renderer = new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera();
    const main = new T.DirectionalLight(0xcafaff,2.06);
    main.position.set(-3,6,4);
    const fill = new T.DirectionalLight(0xd298ff,1.55);
    fill.position.set(5,-2,2);
    this.bg = medium();
    this.bg.renderOrder = -100;
    this.layer = new T.Group();
    this.floaters = new T.Group();
    this.scene.add(this.bg,main,fill,new T.AmbientLight(0xd2ecff,1.12),this.layer,this.floaters);
    this.blur = distantCell();
    this.timer = 0;
    this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.spin = {x:0,y:0};
    this.resize();
  }

  resize() {
    const {clientWidth:w,clientHeight:h} = this.canvas;
    this.w=w; this.h=h;
    this.px = Math.min(devicePixelRatio,2,Math.sqrt(3000000/(w*h)));
    this.renderer.setPixelRatio(this.px);
    this.renderer.setSize(w,h,false);
    this.needsFrame=true;
    const camera = this.camera;
    Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2,near:1,far:60000});
    camera.position.z=30000;
    camera.updateProjectionMatrix();
    this.background();

  }

  // Pixel coordinates are only converted at the boundary of the 3D scene.
  at(x,y,z=0) { return new V(x-this.w/2,this.h/2-y,z); }

  background() {
    const w=this.w, h=this.h, s=Math.min(w,h);
    dispose(this.floaters);
    const rand = randomStream(172);
    const particles=[];
    for(let i=0;i<w*h/710;i++) {
      const z=rand();
      const r=(.6+rand()**4*3.8)*(.55+z);
      const p=this.at(rand()*w,rand()*h,-1300+z*200);
      const c=rand();
      const tint=c<.13 ? [1,.46,.16] : c<.3 ? [.7,.27,1] : [.19,.83,1];
      const alpha=.18+rand()**3*.69;
      particles.push([p,r,...tint,alpha]);
      if(r>2.2) particles.push([p,r*5.8,...tint,alpha*.22]);
    }
    for(let i=0;i<130;i++) {
      particles.push([this.at(w*rand(),h*rand(),-900),10+rand()**2*78,
        .08,.55,.98,.025+rand()**4*.3]);
    }
    this.floaters.add(motes(particles,true,12));
    const cells = [
      [.436,.138,.18,.39],[.966,.127,.34,.34],[.91,.325,.1,.29],
      [.99,.69,.23,.32],[.36,.75,.13,.22],[.55,.88,.24,.47],
      [.14,.12,.11,.24],[.065,.915,.37,.26],[.018,.41,.12,.2],
      [.57,-.025,.135,.38],[.82,.96,.119,.4],[.76,.2,.17,.22],
      [.478,.36,.09,.5],[.29,.02,.23,.17],[.98,.99,.38,.29],
    ];
    for(const [x,y,size,opacity] of cells) {
      const sprite = new T.Sprite(new T.SpriteMaterial({map:this.blur,transparent:true,opacity:opacity*.38,depthWrite:false}));
      sprite.renderOrder=-1;
      sprite.position.copy(this.at(w*x,h*y,-1400));
      sprite.userData.origin=sprite.position.clone();
      sprite.scale.setScalar(s*size);
      this.floaters.add(sprite);
    }
  }

  render(t) {
    clockUniform.value=t;
    this.floaters.children.forEach((sprite,i)=>{
      if(!sprite.isSprite) return;
      const time=t*.22+i;
      sprite.position.copy(sprite.userData.origin).add(new V(12*Math.sin(time),18*Math.cos(time),0));
    });
    this.scene.traverse(obj=>{
      if(obj.isPoints) obj.material.uniforms.px.value=this.px;
    });
    this.renderer.render(this.scene,this.camera);
  }
}
