// The microscope uses model space throughout. Cells have unit radius, strands
// follow a centerline, and the scene controls magnification independently.
// All shading happens in linear light. The world applies bloom and film
// response afterwards, so bright values here may exceed one.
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

export function noise(x,y,z) {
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
  const g = new T.SphereGeometry(1,detail,Math.round(detail*.65));
  const pos = g.attributes.position, p = new V();
  for(let i=0; i<pos.count; i++) {
    p.fromBufferAttribute(pos,i);
    p.multiplyScalar(surface(p,seed,rough));
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  g.computeVertexNormals();
  return g;
}

// Periodic noise octaves packed into three channels. Shared by the nucleus,
// thin films and the diffuse light in the medium.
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
  noiseMap.anisotropy = 4;
  return noiseMap;
}

// One set of uniforms is shared by every material in the scene. The world
// updates it once per frame.
export const clockUniform = {value:0};
export const view = {
  time: clockUniform,
  px: {value:1},          // device pixels per CSS pixel
  eye: {value:2000},      // distance from the camera to the plane of focus
  depth: {value:new T.Vector3(1e6,1e6,2000)}, // haze start and length, then focus
  haze: {value:new T.Color(.002,.011,.032)},
  bokeh: {value:1},
};

// A slow, divergence-free drift. Structures that share a coordinate system
// share this field, so a vesicle and its track move together.
export function flow(p,[amp,freq,speed],t) {
  const w=speed*t;
  return new V(
    p.x+amp*(Math.sin(p.y*freq+w)+.6*Math.cos(p.z*freq*1.7-w*.73)),
    p.y+amp*(Math.sin(p.z*freq+w*.89+1.7)+.6*Math.cos(p.x*freq*1.6+w*.61)),
    p.z+amp*(Math.sin(p.x*freq-w*.77+4.1)+.6*Math.cos(p.y*freq*1.8+w*.53)));
}
const motion = `
  uniform float time;
  vec3 flow(vec3 p, vec3 k){
    float w = time*k.z;
    return p + k.x*vec3(
      sin(p.y*k.y+w)+.6*cos(p.z*k.y*1.7-w*.73),
      sin(p.z*k.y+w*.89+1.7)+.6*cos(p.x*k.y*1.6+w*.61),
      sin(p.x*k.y-w*.77+4.1)+.6*cos(p.y*k.y*1.8+w*.53));
  }
  float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
  // Organelles bend as they move. A pinch narrows the middle before fission.
  uniform vec4 bend;
  uniform float pinch;
  vec3 flex(vec3 p){
    float w = time*bend.z + bend.w;
    p.y += bend.x*sin(p.x*bend.y+w) + bend.x*.7*(p.x*p.x-.3)*sin(w*.61);
    p.z += bend.x*.8*cos(p.x*bend.y*.8-w*.77);
    float neck = exp(-p.x*p.x*52.);
    p.yz *= 1.-pinch*neck*.97;
    p.x += sign(p.x)*max(0.,pinch-.72)*.52;
    return p;
  }`;
const placement = `
  vec4 place(inout vec3 n){
    vec3 p = position;
    #ifdef USE_FLEX
      p = flex(p);
    #endif
    vec4 q = vec4(p,1.);
    #ifdef USE_INSTANCING
      mat3 im = mat3(instanceMatrix);
      n = im*(n/max(vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])),1e-12));
      q = instanceMatrix*q;
    #endif
    #ifdef USE_JIGGLE
      #ifdef USE_INSTANCING
        float id = float(gl_InstanceID)*.618;
      #else
        float id = 0.;
      #endif
      vec3 a = vec3(hash(id),hash(id+7.1),hash(id+3.7))*6.283;
      q.xyz += jiggle.x*(sin(time*jiggle.y*(1.+.4*sin(a))+a.zxy)+.5*sin(time*jiggle.y*(1.9+.5*cos(a.yzx))+a));
    #endif
    #ifdef USE_FLOW
      q.xyz = flow(q.xyz,stream);
    #endif
    return q;
  }`;
const lighting = `
  uniform vec3 haze;
  uniform vec3 depth;
  const vec3 KEY = vec3(-.4504,.7206,.5270);
  const vec3 FILL = vec3(.7857,-.4125,.4615);
  float wrap(float x,float w){ return max(0.,(x+w)/(1.+w)); }
  float grainAt(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  vec3 distance3(vec3 c,float z,float amount){
    float d = clamp((z-depth.x)/depth.y,0.,1.);
    return mix(c,haze,amount*(1.-exp(-2.6*d*d-1.1*d)));
  }
  float nearFade(float z){ return smoothstep(depth.z*.06,depth.z*.34,z); }`;

const defaults = () => ({...{time:view.time,haze:view.haze,depth:view.depth},
  fade:{value:1},bend:{value:new T.Vector4()},pinch:{value:0},
  stream:{value:new V()},jiggle:{value:new T.Vector2()}});
function adapt(material,{flex,pinch,stream,jiggle}) {
  const u=material.uniforms;
  if(flex){material.defines.USE_FLEX='';u.bend=flex;if(pinch)u.pinch=pinch}
  if(stream){material.defines.USE_FLOW='';u.stream.value.set(...stream)}
  if(jiggle){material.defines.USE_JIGGLE='';u.jiggle.value.set(...jiggle)}
  return material;
}

// Soft matter: light wraps around forms and scatters through thin edges.
// `shade` geometry supplies a tint and precomputed occlusion per vertex.
export function matter(hex,emission=.12,opts={}) {
  const {side=T.FrontSide,transparent=false,opacity=1,depthWrite=true,shade=false,gloss=.5,
    cut,fog=1,rim=1,swatch}=opts;
  const material = new T.ShaderMaterial({
    side:cut?T.DoubleSide:side,transparent,depthWrite,defines:{},
    uniforms:{...defaults(),color:{value:new T.Color(hex)},emission:{value:emission},
      opacity:{value:opacity},gloss:{value:gloss},fog:{value:fog},rim:{value:rim},
      cut:cut||{value:new T.Vector4(0,0,1,1e9)},swatch:swatch||{value:new T.Color(1,1,1)}},
    vertexShader:`
      ${motion}
      uniform vec3 stream;
      uniform vec2 jiggle;
      varying vec3 norm, eyeward, tone, world;
      varying float open;
      #ifdef USE_SHADE
        attribute vec4 shade;
      #endif
      ${placement}
      void main(){
        vec3 n = normal;
        vec4 q = place(n);
        world = position;
        tone = vec3(1.);
        open = 1.;
        #ifdef USE_SHADE
          tone = shade.rgb*2.;
          open = shade.a;
        #endif
        #ifdef USE_INSTANCING_COLOR
          tone *= instanceColor;
        #endif
        vec4 mv = modelViewMatrix*q;
        norm = normalMatrix*n;
        eyeward = -mv.xyz;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader:`
      ${lighting}
      uniform vec3 color,swatch;
      uniform vec4 cut;
      uniform float emission,opacity,gloss,fade,fog,rim;
      varying vec3 norm, eyeward, tone, world;
      varying float open;
      void main(){
        float dither = grainAt(gl_FragCoord.xy);
        float show = fade*nearFade(eyeward.z);
        if(show<.999 && dither>=show) discard;
        vec3 n = normalize(norm), v = normalize(eyeward);
        vec3 c = color*tone*swatch;
        #ifdef USE_CUT
          if(dot(world,cut.xyz)>cut.w) discard;
          if(!gl_FrontFacing){
            // The far side of a closed surface reads as a flat, cut face.
            float h = .5+.5*sin((gl_FragCoord.x+gl_FragCoord.y)*.55);
            vec3 face = mix(c,vec3(dot(c,vec3(.33))),.15)*(.31+.022*h)+c*.09;
            gl_FragColor = vec4(distance3(face,eyeward.z,fog),opacity);
            return;
          }
        #endif
        if(!gl_FrontFacing) n = -n;
        float nv = max(0.,dot(n,v));
        float key = wrap(dot(n,KEY),.32), fill = wrap(dot(n,FILL),.25);
        float ao = open*open;
        vec3 deep = c*(.35+.65*c);
        vec3 col = c*key*vec3(.92,1.0,1.02)*mix(.42,1.,ao);
        col += deep*fill*vec3(.42,.24,.62)*ao;
        col += deep*mix(vec3(.05,.05,.16),vec3(.13,.24,.34),n.y*.5+.5)*ao;
        // Light entering from behind brightens thin, grazing edges.
        float graze = pow(1.-nv,2.6);
        col += (c*.70+vec3(.015,.07,.12))*graze*rim*(.2+.8*ao);
        vec3 h1 = normalize(KEY+v), h2 = normalize(FILL+v);
        float s = pow(max(0.,dot(n,h1)),46.)*.62+pow(max(0.,dot(n,h1)),11.)*.10;
        s += pow(max(0.,dot(n,h2)),24.)*.12;
        col += vec3(.80,.95,1.)*s*gloss*.72*ao;
        col += c*emission*(.55+.75*nv);
        gl_FragColor = vec4(distance3(col,eyeward.z,fog),opacity);
      }`
  });
  if(shade)material.defines.USE_SHADE='';
  if(cut)material.defines.USE_CUT='';
  return adapt(material,opts);
}

// Fresnel edge response keeps thin transparent boundaries legible at any
// angle. A trace of interference color suits a membrane a few nanometers thick.
export function film(hex,opacity=.23,rim=.72,inside=false,opts={}) {
  const material = new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:inside?T.DoubleSide:T.FrontSide,defines:{},
    uniforms:{...defaults(),color:{value:new T.Color(hex)},opacity:{value:opacity},
      rim:{value:rim},tex:{value:texture()},power:{value:opts.power??1}},
    vertexShader:`
      ${motion}
      uniform vec3 stream;
      uniform vec2 jiggle;
      varying vec3 norm, eyeward, tone;
      varying vec2 c;
      ${placement}
      void main(){
        vec3 n = normal;
        vec4 q = place(n);
        tone = vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          tone = instanceColor;
        #endif
        vec4 mv = modelViewMatrix*q;
        norm = normalMatrix*n;
        eyeward = -mv.xyz;
        c = uv;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader:`
      ${lighting}
      uniform float opacity,rim,fade,time,power;
      uniform vec3 color;
      uniform sampler2D tex;
      varying vec3 norm, eyeward, tone;
      varying vec2 c;
      void main(){
        vec3 v = normalize(eyeward), n = normalize(norm);
        n *= sign(dot(n,v)+1e-5);
        vec3 a = texture2D(tex,c*vec2(1.5,.72)+vec2(time*.004,0.)).rgb;
        float edge = pow(1.-abs(dot(n,v)),1.9);
        vec3 m = normalize(n+.24*(a-.5));
        float light = wrap(dot(m,KEY),.2);
        float spot = pow(max(0.,dot(m,normalize(KEY+v))),60.);
        float low = pow(max(0.,dot(m,normalize(FILL+v))),30.);
        vec3 sheen = .5+.5*cos(6.283*(edge*1.15+vec3(.02,.36,.68)));
        vec3 base = color*tone;
        vec3 col = base*(.18+.42*light+edge*1.25+.16*a.g)*power;
        col += edge*sheen*.10*(.25+base) + vec3(.75,.9,1.)*(spot*1.2+low*.10);
        float alpha = opacity*(.42+a.b*.9)+rim*edge+spot*.6+low*.05;
        gl_FragColor = vec4(distance3(col,eyeward.z,.9),min(1.,alpha)*fade*nearFade(eyeward.z));
      }`
  });
  return adapt(material,opts);
}

// Two layers of moving solid noise. Working in three dimensions keeps the
// pattern free of seams, whatever shape the surface takes.
const solid = `
  float hash3(vec3 p){
    p = fract(p*vec3(.1031,.1030,.0973));
    p += dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise3(vec3 p){
    vec3 i = floor(p), f = fract(p);
    f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(
      mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
  }`;

// Slow swells cross the plasma membrane. The cortex below uses the same field.
export const swell = [.0125,2.3,.42];

const membraneFragment = `
  ${lighting}
  ${solid}
  uniform float time, opacity, fade;
  varying vec3 pos, norm, eyeward;
  void main(){
    vec3 n = normalize(norm), v = normalize(eyeward);
    float facing = sign(dot(n,v)+1e-5);
    n *= facing;
    vec3 q = pos*3.1+vec3(0.,time*.012,time*.009);
    float a = noise3(q), b = noise3(q*2.13+a*1.7+4.), c = noise3(q*4.7+b*1.3-time*.02);
    float d = noise3(pos*31.);
    float ridge = 1.-abs(2.*b-1.), fine = 1.-abs(2.*c-1.);
    float lace = pow(ridge,5.)*.62+pow(fine,6.)*.42;
    vec3 m = normalize(n+(vec3(a,b,c)-.5)*.62);
    float nv = max(0.,dot(n,v));
    float edge = pow(1.-nv,2.2), rim = pow(1.-nv,5.);
    float lit = wrap(dot(m,KEY),.25);
    float glint = pow(max(0.,dot(m,normalize(KEY+v))),42.);
    float speck = smoothstep(.70,.93,d)*(.25+lace);
    vec3 shallow = vec3(.002,.105,.215), bright = vec3(.012,.60,.86), pale = vec3(.30,1.02,1.16);
    vec3 col = shallow*(.30+.7*lit)+bright*(edge*.62+lace*(.10+.72*edge));
    col += pale*(rim*.80+glint*.40+speck*.26);
    col += vec3(.16,.05,.55)*edge*(1.-lit)*.7;
    float alpha = .012+edge*.50+rim*.40+lace*(.030+.42*edge)+glint*.16+speck*.07;
    alpha *= facing>0. ? 1. : .82;
    gl_FragColor = vec4(distance3(col,eyeward.z,.55),
      min(1.,alpha)*opacity*fade*nearFade(eyeward.z));
  }`;
const nucleusFragment = `
  ${lighting}
  ${solid}
  uniform float time, opacity, fade;
  varying vec3 pos, norm, eyeward;
  void main(){
    vec3 n = normalize(norm), v = normalize(eyeward);
    vec3 q = pos*2.7+vec3(time*.010,0.,-time*.013);
    float a = noise3(q), b = noise3(q*2.3+a*2.1), c = noise3(q*5.6+b*1.5);
    float d = noise3(pos*26.+c);
    float ridge = pow(1.-abs(2.*b-1.),5.), fine = pow(1.-abs(2.*c-1.),7.);
    float hot = smoothstep(.36,.78,a*.55+b*.45+ridge*.16);
    float speck = smoothstep(.66,.92,d);
    vec3 m = normalize(n+(vec3(b,c,a)-.5)*.8);
    float nv = max(0.,dot(n,v));
    float edge = pow(1.-nv,1.9), rim = pow(1.-nv,4.6);
    float lit = wrap(dot(m,KEY),.3);
    float glint = pow(max(0.,dot(m,normalize(KEY+v))),30.);
    float beat = .82+.18*sin(time*.6+pos.x*3.+pos.y*2.);
    vec3 col = mix(vec3(.010,.002,.060),vec3(.13,.006,.36),hot);
    col += vec3(1.25,.085,.52)*(ridge*hot*.52+fine*hot*.42)*beat;
    col += vec3(.85,.10,.85)*speck*(.10+.36*hot);
    col *= .52+.72*lit;
    col += vec3(.22,.05,.95)*(edge*.60)+vec3(.62,.32,1.3)*rim*.70;
    col += vec3(1.,.82,1.)*glint*.16;
    gl_FragColor = vec4(distance3(col,eyeward.z,.5),
      min(1.,opacity*(.66+.34*hot)+edge*.5*min(1.,opacity*3.))*fade*nearFade(eyeward.z));
  }`;

export function shell(kind, active, geometry, stream=[0,1,1]) {
  const material = new T.ShaderMaterial({
    defines:{USE_FLOW:''},
    uniforms:{...defaults(),opacity:{value:1}},
    vertexShader:`
      ${motion}
      uniform vec3 stream;
      varying vec3 pos, norm, eyeward;
      void main(){
        pos = position;
        vec4 mv = modelViewMatrix*vec4(flow(position,stream),1.);
        norm = normalMatrix*normal;
        eyeward = -mv.xyz;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader:kind?nucleusFragment:membraneFragment,
    transparent:!kind, depthWrite:!!kind, side:kind ? T.FrontSide : T.DoubleSide,
  });
  material.uniforms.stream.value.set(...stream);
  const mesh = new T.Mesh(geometry,material);
  mesh.renderOrder = 3;
  return mesh;
}

// Point sprites are shaded in the fragment stage so a cell can have thousands
// of individual granules and glints without thousands of draw calls. Away from
// the plane of focus each one spreads into a soft disk, as in a real objective.
export function motes(entries, additive=true, drift=0, stream=null) {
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
    transparent:true, depthWrite:false, defines:{},
    blending:additive ? T.AdditiveBlending : T.NormalBlending,
    uniforms:{...defaults(),px:view.px,eye:view.eye,bokeh:view.bokeh,drift:{value:drift},gain:{value:1}},
    vertexShader:`
      ${motion}
      attribute float diameter;
      attribute vec4 tint;
      varying vec4 vColor;
      varying float soft;
      uniform vec3 stream, haze;
      uniform vec3 depth;
      uniform float px, drift, eye, bokeh, fade, gain;
      void main(){
        vColor = tint;
        vec3 p = position;
        #ifdef USE_FLEX
          p = flex(p);
        #endif
        #ifdef USE_FLOW
          p = flow(p,stream);
        #endif
        if(drift>0.){
          // Seed the rhythm from the resting place. A seed taken from the moving
          // point would change every frame and make the particle flicker about.
          vec3 a = vec3(hash(position.x*91.+position.y),hash(position.y*57.+position.z),hash(position.z*73.+position.x))*6.283;
          p += drift*(sin(time*(.31+.17*sin(a))+a.yzx)+.45*sin(time*(.83+.21*cos(a))+a.zxy));
        }
        vec4 mv = modelViewMatrix*vec4(p,1.);
        float z = max(-mv.z,1.);
        float size = diameter*length(modelMatrix[0].xyz)*eye/z;
        float blur = bokeh*min(38.,abs(1.-eye/z)*eye*.020);
        soft = clamp(blur/max(size,.5),0.,1.);
        float wide = sqrt(size*size+blur*blur);
        vColor.a *= max(.035,(size*size)/(wide*wide));
        float d = clamp((z-depth.x)/depth.y,0.,1.);
        vColor.a *= fade*gain*(1.-.85*d*d)*smoothstep(eye*.06,eye*.32,z);
        float pixels = wide*px;
        vColor.a *= min(1.,pixels*pixels/1.7);
        gl_PointSize = clamp(pixels,1.3,420.);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 vColor;
      varying float soft;
      void main(){
        vec2 d = gl_PointCoord*2.-1.;
        float s = dot(d,d);
        if(s>1.) discard;
        ${additive ? `
        float sharp = pow(1.-s,3.)*.22+exp(-s*21.)*1.25;
        float disk = (1.-smoothstep(.72,1.,s))*(.24+.22*s);
        gl_FragColor = vec4(vColor.rgb*vColor.rgb*1.25,vColor.a*mix(sharp,disk,soft));` : `
        vec3 n = vec3(d.x,-d.y,sqrt(1.-s));
        float light = max(0.,dot(n,vec3(-.45,.72,.527))+.35)/1.35;
        float spec = pow(max(0.,dot(n,normalize(vec3(-.45,.72,1.527)))),40.);
        vec3 c = vColor.rgb*vColor.rgb;
        vec3 col = c*(.18+.95*light)+c*pow(1.-n.z,2.)*.9+spec*.55*(1.-soft);
        gl_FragColor = vec4(col,vColor.a*(1.-smoothstep(mix(.82,.25,soft),1.,s)));`}
      }`,
  });
  if(stream){material.defines.USE_FLOW='';material.uniforms.stream.value.set(...stream)}
  const points = new T.Points(g,material);
  points.renderOrder = additive ? 5 : 2;
  points.frustumCulled = false;
  return points;
}

export function direction(rand) {
  const theta = TAU*rand(), y = rand()*2-1, r = Math.sqrt(1-y*y);
  return new V(r*Math.cos(theta),y,r*Math.sin(theta));
}

export function spheres(items, detail=12, opts={}) {
  const geometry = new T.IcosahedronGeometry(1,Math.max(1,Math.round(detail/5)));
  const mesh = new T.InstancedMesh(geometry,opts.material||matter(0xffffff,opts.emission??.08,opts),items.length);
  const dummy = new T.Object3D();
  items.forEach(([p,r,color],i) => {
    dummy.position.copy(p);
    dummy.scale.setScalar(r);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,new T.Color(color));
  });
  mesh.frustumCulled = false;
  return mesh;
}

export function rods(items,opts={}) {
  const mesh = new T.InstancedMesh(new T.CylinderGeometry(1,1,1,opts.sides||8,1,true),
    matter(0xffffff,opts.emission??.08,opts),items.length);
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
  mesh.frustumCulled = false;
  return mesh;
}
