import {T,TAU,vec,group,film,glow,motes,randomStream,direction,organic,spheres,
  tube,ring,tint,grid,bead,orb,Exhibit,molecule} from './art.js';
import {surface,shell,rods} from './optics.js';

const purple=0xd178ff, cyan=0x4cf2ff;

export function boundary(detail=true) {
  const root=group(), rand=randomStream(156);
  const skin=shell(0,false,organic(12,.73,detail?208:80));
  const gems=[],lights=[];
  for(let i=0;i<(detail?17300:2500);i++) {
    const p=direction(rand), rad=surface(p,12,.73);
    const r=rad*(.982+rand()*.026);
    p.multiplyScalar(r);
    gems.push([p,.002+rand()**5*.016,.04,.33+rand()*.45,.91,.47]);
    if(i%5===0) lights.push(glow(p,.008+rand()**4*.043,cyan,.42*rand()));
  }
  lights.push(glow(vec(0,0,-.5),3.6,0x0089dd,.33));
  root.add(skin,motes(gems,false),motes(lights));
  return root;
}

export function nucleus(seed=13,detail=true) {
  const rand=randomStream(seed);
  const n=group();
  const env=shell(1,true,organic(seed,.51,detail?128:48));
  env.material.transparent=true;
  env.material.depthWrite=false;
  env.material.uniforms.opacity.value=.48;
  const inner=new T.Mesh(organic(seed,.51,80),film(0x8e62ff,.3,.98,true));
  inner.scale.setScalar(.958);
  inner.renderOrder=1;
  const chromatin=group(), grains=[],sparkles=[];
  const nucleolus=group();
  const core=new T.Mesh(organic(184,.94,60),tint(0xf03891,.38));
  core.scale.setScalar(.315);
  const beads=[];
  for(let i=0;i<980;i++) {
    const p=direction(rand).multiplyScalar(.32*(.41+rand()*.6));
    beads.push([p,.018+rand()*.081,1,.21+rand()*.43,.46+rand()*.4,.87]);
  }
  nucleolus.position.set(.23,.07,.43);
  nucleolus.add(core,motes(beads,false),motes([glow(vec(0,0,.3),1.16,0xff457b,.67)]));
  const threads=detail?23:8;
  for(let i=0;i<threads;i++) {
    const points=[];
    const a=direction(rand).multiplyScalar(.54);
    for(let j=0;j<17;j++) {
      a.addScaledVector(direction(rand),.39);
      if(a.length()>.9) a.multiplyScalar(.84/a.length());
      if(a.distanceTo(nucleolus.position)<.35)
        a.sub(nucleolus.position).setLength(.39).add(nucleolus.position);
      points.push(a.clone());
    }
    const fiber=tube(points,.009+rand()*.009,[0xb540ff,0xff52c0,0x9641cd,0x7061ff][i%4],106);
    chromatin.add(fiber);
    for(let j=0;j<100;j++) {
      const p=fiber.geometry.parameters.path.getPoint(j/100);
      grains.push([p,.026+rand()*.04,.61+rand()*.38,.14+rand()*.4,.84,.85]);
      if(j%3===0) sparkles.push(glow(p,.029+rand()*.085,0xf655ec,.77));
    }
  }
  chromatin.add(motes(grains,false),motes(sparkles));
  const pores=group(),dots=[];
  const count=detail?132:37;
  for(let i=0;i<count;i++){
    const p=direction(rand);
    const q=new T.Quaternion().setFromUnitVectors(vec(0,0,1),p);
    const center=p.clone().multiplyScalar(surface(p,seed,.51)*1.005);
    for(let j=0;j<8;j++) {
      const a=TAU*j/8;
      dots.push([vec(.033*Math.cos(a),.033*Math.sin(a),0).applyQuaternion(q).add(center),
        .013,j%2?0xe497ff:0x8e7bea]);
    }
    pores.userData.pin??=center;
    if(center.z>.66&&center.y>.52) pores.userData.pin=center;
  }
  pores.add(spheres(dots,7));
  n.add(env,inner,nucleolus,chromatin,pores);
  return {n,chromatin,nucleolus,pores,env};
}

// The mitochondrial boundary is a curved capsule. Inner folds extend across
// its width, alternately from each side, inside a translucent outer membrane.
export function mitochondrialModel(seed=1) {
  const rand=randomStream(seed*61);
  function center(x) {
    return vec(x,.21*(x*x-.5)+.047*Math.sin(4*x+seed),.044*Math.cos(x*3+seed));
  }
  const breadth=x=>.342*Math.sqrt(Math.max(0,1-x**6))*(1+.078*Math.sin(x*8+seed));
  const wall=grid(68,36,(s,t)=>{
    const x=s*2-1,r=breadth(x);
    return center(x).add(vec(0,Math.cos(TAU*t)*r,Math.sin(TAU*t)*r*.94));
  });
  const outer=new T.Mesh(wall,film(0xff6040,.24,.87,true));
  const inner=new T.Mesh(wall,film(0xffb342,.18,.84,true));
  inner.scale.set(.97,.92,.89);
  const dark=new T.Mesh(wall,tint(0x982637,.22));
  dark.scale.set(.953,.88,.87);
  // The grid winds inward. Show the far wall through the window.

  const root=group(outer,inner,dark), particles=[],lines=[];
  for(let k=0;k<9;k++) {
    const x=-.814+k*.201, sign=k%2===0?-1:1;
    const depth=.86+rand()*.42;
    function fold(u,v) {
      const a=x+.05*Math.cos(u*Math.PI)+v*.03+.063*Math.sin(v*5.6+k);
      const r=breadth(a)*.79;
      const y=sign*r*(.97-depth*v);
      const z=Math.sin(Math.PI*u)*r*.93*Math.sqrt(Math.max(0,1-(y/r)**2));
      return center(a).add(vec(0,y,z));
    }
    root.add(new T.Mesh(grid(10,14,fold),tint(0xff6226,.25,{side:T.DoubleSide})));
    const edge=Array.from({length:14},(_,j)=>fold(.5,j/13));
    root.add(tube(edge,.028,0xffc04a,17));
    for(const p of edge) lines.push(glow(p,.17,0xff7d24,.46));
  }
  for(let j=0;j<480;j++) {
    const x=rand()*1.94-.97, a=TAU*rand();
    const p=center(x).add(vec(0,Math.sin(a),Math.cos(a)).multiplyScalar(breadth(x)*.99));
    particles.push([p,.015+rand()*.048,1,.4+rand()*.4,.16,.68]);
  }
  root.add(motes(particles,false),motes(lines));
  return root;
}

export function stack(golgi,seed=2) {
  const sheets=group(), rand=randomStream(seed), ribos=[];
  const count=golgi?6:5;
  for(let i=0;i<count;i++) {
    const shade=golgi?[0xff794d,0xff9153,0xffa04d,0xffaf50,0xffc366,0xffdf85][i]:
      [0x5a51d7,0x4d6fea,0x4e83f4,0x4c9bff,0x64c2fc][i];
    function sheet(s,t) {
      const u=(s-.5)*2, a=t*TAU;
      const curve=golgi?u*1.14:u*(1.24-i*.065);
      const radius=golgi?1-i*.113:1.4-i*.103;
      const edge=Math.pow(Math.abs(u),9);
      const z=Math.sin(a)*(.255+randShape(u)*.043)*(1-edge*.92);
      const w=(.032+edge*.044)*Math.cos(a);
      const ripple=.038*Math.sin(u*6.4+z*7+i*.67)+.015*Math.cos(13*u+i+z*6);
      const r=radius+w+ripple;
      return vec(r*Math.sin(curve),r*Math.cos(curve)-(golgi?.63:1.01),z+.092*i+.042*Math.sin(8*u+i*.6));
    }
    function randShape(u) {return Math.sin(5*u+i+seed);}
    const geo=grid(66,16,sheet);
    sheets.add(new T.Mesh(geo,tint(shade,.16,{side:T.DoubleSide})));
    const lip=Array.from({length:51},(_,j)=>sheet(j/50,.25));
    sheets.add(tube(lip,.022,golgi?0xffcb71:0x76ceff,70));
    if(!golgi) for(let k=0;k<105;k++){
      const p=sheet(rand(),rand()*.48);p.z+=.013;
      ribos.push([p,.013+rand()*.021,k%3?0x9ce3ff:0x4aa8e8]);
    }
  }
  if(ribos.length) sheets.add(spheres(ribos,7));
  else {
    const buds=[];
    for(let k=0;k<24;k++) {
      const s=k%2?1:-1;
      buds.push([vec(s*(.58+rand()*.45),-.26+rand()*.32,rand()*.46),.024+rand()*.053,0xffba65]);
    }
    sheets.add(spheres(buds));
  }
  return sheets;
}

function tubules() {
  const g=group(), rand=randomStream(380);
  const mat=tint(0x16c7c9,.18);
  const nodes=[];
  for(let i=0;i<6;i++) {
    const row=[];
    for(let j=0;j<8;j++) {
      row.push(vec(-.184+.053*j+rand()*.028,i*.034-.107+rand()*.016+.055*Math.cos(j*.61),rand()*.096));
    }
    nodes.push(row);
    g.add(tube(row,.011,mat,46));
    if(i) for(let j=0;j<8;j+=2) g.add(tube([row[j],nodes[i-1][j+1]],.011,mat,6));
  }
  return g;
}

function centrosome() {
  const root=group();
  for(let i=0;i<2;i++) {
    const parts=[], rings=[];
    for(let j=0;j<9;j++) {
      const a=TAU*j/9;
      for(let k=0;k<3;k++) {
        const p=vec(.031*Math.cos(a)+k*.006*Math.cos(a+.73),-.065,.031*Math.sin(a)+k*.006*Math.sin(a+.73));
        parts.push([p,p.clone().add(vec(0,.13,0)),.0043,k?0xffb742:0xffef84]);
        rings.push([p,.005,0xffce82]);
      }
    }
    const barrel=group(rods(parts),spheres(rings,8));
    barrel.position.x=i?.05:-.05;
    barrel.rotation.set(.52,i*.56,i*Math.PI/2+.3);
    root.add(barrel);
  }
  return root;
}

export function sac(color,seed,full=true) {
  const rand=randomStream(seed);
  const organelle=group(new T.Mesh(organic(seed,.36,30),film(color,.37,.91,true)));
  const contents=[];
  for(let i=0;i<(full?37:6);i++){
    const pos=direction(rand).multiplyScalar(.7*rand());
    contents.push([pos,.078+rand()*(full?.184:.132),new T.Color(color).multiplyScalar(.42+rand())]);
  }
  organelle.add(spheres(contents,8),motes([glow(vec(0,0,.84),1.24,color,.51)]));
  return organelle;
}

function skeleton(e) {
  const rand=randomStream(358);
  const hub=vec(.384,-.257,.247);
  const tracks=group(), filaments=[],points=[];
  for(let i=0;i<29;i++) {
    const end=direction(rand).multiplyScalar(.94);
    const mid=hub.clone().lerp(end,.58);
    if(mid.length()<.5) mid.z+=mid.z<0?-.42:.42;
    if(end.distanceTo(hub)<.25) continue;
    const path=[hub,mid,end];
    tracks.add(tube(path,.0026,tint(0x43dcf5,.35,{transparent:true,opacity:.6,depthWrite:false}),42));
    if(i===3) tracks.userData.pin=mid;
    if(i%3===0){
      const motor=orb(.008,0x7ffff1);
      const line=new T.CatmullRomCurve3(path);
      tracks.add(motor);
      e.animate(t=>motor.position.copy(line.getPoint((t*.144+i*.279)%1)));
    }
  }
  e.part('microtubules',tracks,tracks.userData.pin,1.45);
  for(let i=0;i<100;i++) {
    const from=direction(rand), to=direction(rand);
    if(from.dot(to)<-.45) continue;
    const pts=[];
    for(let j=0;j<=18;j++) {
      const p=from.clone().lerp(to,j/22).normalize();
      p.multiplyScalar(surface(p,12,.73)*.957);
      pts.push(p);
      if(j%2===0) points.push(glow(p,.011,0x4de7fa,.42));
    }
    filaments.push(tube(pts,.00166,tint(0x25c8ec,.16,{transparent:true,opacity:.38,depthWrite:false}),28));
  }
  const actin=group(...filaments,motes(points));
  const scaffold=group();
  for(let i=0;i<16;i++){
    const a=i/16*TAU;
    const path=Array.from({length:12},(_,j)=>{
      const r=.423+j*.029;
      const angle=a+.11*Math.sin(j*.6)+j*.079;
      return vec(r*Math.cos(angle)-.08,r*Math.sin(angle),-.216+.168*Math.cos(i+j*.29));
    });
    scaffold.add(tube(path,.0029,tint(0x9981da,.22,{transparent:true,opacity:.39,depthWrite:false}),34));
  }
  e.part('intermediate',scaffold,vec(-.19,.46,-.23),1.28);
  e.part('actin',actin,filaments[0].geometry.parameters.path.getPoint(.53),1.6);
  e.part('centrosome',centrosome(),vec(),5,1,.06).position.copy(hub);
}

export function cellScene() {
  const e=new Exhibit('cell',36);
  const rand=randomStream(384);
  e.part('membrane',boundary(),vec(-.55,.78,.257),1.16,-1,-.025);
  const {n,nucleolus,chromatin,pores,env}=nucleus();
  n.position.set(-.096,.053,.075);
  n.scale.setScalar(.366);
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
  const cargo=group();
  cargo.userData.key='pores';
  n.add(cargo);
  for(let i=0;i<3;i++) {
    const subunit=molecule(0x5dffe1,172+i,23);
    subunit.add(motes([glow(vec(),5,0x54faff,.98)]));
    cargo.add(subunit);
    e.animate(t=>{
      const f=(t/7+i/3)%1;
      subunit.position.copy(exportPath.getPointAt(f));
      subunit.scale.setScalar(.02*Math.min(1,Math.sin(f*Math.PI)*5));
      subunit.rotation.y=t*1.36+i;
    });
  }
  e.inspect=key=>{
    const internal=['nucleolus','chromatin','pores'].includes(key);
    chromatin.visible=!internal||key==='chromatin';
    pores.visible=key!=='chromatin';
    nucleolus.visible=key!=='chromatin';
    cargo.visible=key!=='chromatin';
    env.material.uniforms.opacity.value=internal?.14:.48;
  };
  const rough=stack(false);
  rough.scale.setScalar(.365);
  rough.position.set(-.302,.262,.018);
  rough.rotation.set(.12,.12,.73);
  e.part('rough',rough,vec(-.023,.384,.031),1.95,-1,-.045);
  const otherER=stack(false,7);
  otherER.rotation.set(-.3,.09,3.53);
  otherER.scale.setScalar(.342);
  otherER.position.set(.012,-.219,-.103);
  otherER.userData.key='rough';
  e.root.add(otherER);
  const smooth=tubules();
  smooth.position.set(-.457,-.414,.06);
  smooth.rotation.set(-.15,.2,.67);
  e.part('smooth',smooth,vec(0,0,.036),3.15,-1,.108);
  const golgi=stack(true);
  golgi.scale.setScalar(.253);
  golgi.rotation.set(-.32,.13,-1.17);
  golgi.position.set(.472,.207,.12);
  e.part('golgi',golgi,vec(0,.11,.31),3.45,1,-.157);
  e.animate(t=>{golgi.rotation.x=-.32+.065*Math.sin(.59*t);rough.rotation.x=.065+Math.cos(t*.45)*.044;});
  const mitoPos=[
    [.318,.617,.11,.226,-.32],[-.651,-.218,.37,.146,-1.02],[.582,-.447,.114,.188,.95],
    [-.326,-.692,-.067,.147,-.19],[-.577,.462,.291,.14,.89],
    [-.24,.57,-.526,.145,.16],[.076,-.518,.451,.151,-.3],
  ];
  mitoPos.forEach(([x,y,z,s,r],i)=>{
    const m=mitochondrialModel(i+2);
    m.scale.setScalar(s);m.position.set(x,y,z);m.rotation.z=r;
    if(!i) e.part('mitochondrion',m,vec(0,.061,.28),4.28,1,-.078);
    else {m.userData.key='mitochondrion';e.root.add(m);}
    const atp=orb(.041,0xffde43);
    m.add(atp);
    e.animate(t=>{
      m.position.y=y+.018*Math.sin(t*.61+i);m.position.x=x+.011*Math.cos(t*.47+i);
      m.rotation.x=.25*Math.sin(t*.51+i);
      m.rotation.y=.14*Math.sin(t*.39+i);
      const f=(t*.63+i*.14)%1;
      atp.position.set(.15*Math.cos(t),.11+.5*f,.23+.23*f);
      atp.scale.setScalar(Math.sin(Math.PI*f));
    });
  });
  skeleton(e);
  const organelles=[
    ['lysosome',0x93f554,-.684,.02,.33,.083,-1,.145],
    ['peroxisome',0x36f7ba,.389,-.62,.16,.071,1,.074],
    ['endosome',0x2cadef,.718,.136,.233,.082],
    ['lipid',0xffc137,-.202,.692,.201,.071],
    ['vesicle',0xf9a960,.323,.39,.27,.035],
  ];
  organelles.forEach(([id,c,x,y,z,r,side,lift],i)=>{
    const obj=id==='lipid'?bead(1,c,.3,28):sac(c,i+4);
    obj.scale.setScalar(r);obj.position.set(x,y,z);
    e.part(id,obj,vec(),Math.min(9,.49/r),side,lift);
    e.animate(t=>{
      obj.rotation.y=t*.31;
      obj.position.y=y+.013*Math.sin(t*.75+i*4);
    });
  });
  const ribos=[],cloud=[],glints=[];
  for(let i=0;i<4200;i++) {
    const p=direction(rand).multiplyScalar(.413+.526*Math.sqrt(rand()));
    const k=rand();
    cloud.push([p,.004+.021*rand()**4,.1,.28+k*.49,.45+k*.54,.32+k*.43]);
    if(i%9===0) glints.push(glow(p,.02+rand()*.035,i%2?purple:cyan,rand()*.62));
    if(i%19===0&&p.z<.42) ribos.push([p,.006+rand()*.007,0x9ddbfa]);
    if(i%120===0&&Math.abs(p.z)<.61) {
      const b=sac([0x22fadd,0xff933e,0x6ac0ff,0x9862fb][i/120%4],i+43,false);
      b.position.copy(p);
      b.scale.setScalar(.014+rand()*.031);
      b.userData.key='vesicle';
      e.root.add(b);
      e.animate(t=>{b.position.y=p.y+Math.sin(.58*t+i)*.023;b.rotation.y=t*.42;});
    }
  }
  const cytoplasm=group(motes(cloud,false,.014),motes(glints,true,.024));
  e.part('cytosol',cytoplasm,vec(.45,-.05,.32),1.25);
  const free=group(spheres(ribos,7));
  const chain=Array.from({length:21},(_,i)=>vec(.04+i*.012,-.704+Math.sin(i*.24)*.034,.37+Math.cos(i*.19)*.04));
  const mrna=tube(chain,.004,0xff73ce,42);
  free.add(mrna);
  for(let j=0;j<4;j++){
    const pair=group(bead(.023,0x71e1ff),bead(.016,0xcdbaff));
    pair.children[1].position.y=-.027;
    free.add(pair);
    e.animate(t=>{pair.position.copy(mrna.geometry.parameters.path.getPoint((j*.25+t*.074)%1));pair.position.y+=.013;});
  }
  e.part('ribosome',free,chain[10],4.41,1,.087);
  // One carrier follows a simplified secretory path to the surface. Separate
  // ER-to-Golgi carriers and outbound vesicles represent distinct compartments.
  const routes=[
    [vec(.04,.404,.067),vec(.174,.398,.18),vec(.273,.285,.192),vec(.394,.233,.17)],
    [vec(.542,.253,.163),vec(.67,.334,.22),vec(.763,.408,.16),vec(.858,.468,.127)],
    [vec(.964,-.033,.039),vec(.841,.03,.12),vec(.746,.093,.195),vec(.718,.136,.23)]
  ];
  routes.forEach((pts,i)=>{
    const line=new T.CatmullRomCurve3(pts);
    const trail=[];
    for(let j=0;j<2;j++){
      const carrier=sac([0xf5b5ff,0xffc057,0x94ffff][i],j+12,false);
      carrier.userData.key='vesicle';
      e.root.add(carrier);
      e.animate(t=>{
        const f=(t/(6.2+i)+j*.5+i*.26)%1;
        carrier.position.copy(line.getPoint(f));
        carrier.scale.setScalar(.026*Math.min(1,Math.sin(f*Math.PI)*4));
      });
    }
    for(let j=0;j<=24;j++) trail.push(glow(line.getPoint(j/24),.017,i===1?0xffcf74:cyan,.28));
    e.root.add(motes(trail));
  });
  const degradation=group();
  for(let j=0;j<4;j++) {
    const slice=ring(.65,.25,j===0||j===3?0xb3baff:0x894be6);
    slice.position.y=.42*(j-1.5);
    slice.rotation.x=Math.PI/2;
    degradation.add(slice);
  }
  const peptide=spheres(Array.from({length:12},(_,j)=>[vec(.16*Math.sin(j),j*.19,.07*Math.cos(j)),.14,0xffab52]));
  degradation.add(peptide);
  e.animate(t=>{peptide.position.y=1.14-t%3*.93});
  degradation.position.set(-.29,-.406,.572);
  degradation.scale.set(.032,.061,.032);
  e.part('proteasome',degradation,vec(),8);
  e.animate(t=>degradation.rotation.y=t*.74);
  e.animate(t=>{nucleolus.scale.setScalar(1+Math.sin(t*1.25)*.033);chromatin.rotation.y=.048*Math.sin(.28*t);});
  return e;
}
