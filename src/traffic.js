// Repeated events at molecular and organelle scales. The three scenes have
// independent clocks because the real processes have very different rates.
import {T,TAU,vec,group,film,glow,motes,randomStream,ring,orb,tint,molecule,
  spheres,tube,smooth,mix,Exhibit,Batch} from './art.js';
import {sac} from './cell.js';

function domain(c,seed,r) {
  const obj=molecule(c,seed,86);
  obj.scale.setScalar(r);
  return obj;
}

export function motorScene() {
  const e=new Exhibit('motor',12);
  e.radius=1.37;
  const track=group(),units=[];
  // Thirteen protofilaments, with alpha/beta tubulin dimers along the axis.
  for(let k=0;k<13;k++) {
    const a=TAU*k/13;
    for(let i=0;i<30;i++){
      const p=vec((i-14.5)*.101+(k%3)*.014,-.536+.207*Math.cos(a),.207*Math.sin(a));
      units.push([p,.055,i%2?0x348bef:0x52cced]);
    }
  }
  track.add(spheres(units,11));
  e.part('track',track,vec(-.966,-.46,.19),1.31,-1,.16);
  const heads=group(domain(0xff9a27,9,.085),domain(0xffc956,3,.085));
  const origin=vec();
  e.part('kinesin',heads,origin,1.82,1,.31);
  const neck=new Batch(8,true);
  const stalk=group(neck.mesh);
  const path=s=>vec(Math.cos(s*TAU*4)*.019,s*.445,Math.sin(s*TAU*4)*.019);
  const p=Array.from({length:80},(_,i)=>path(i/79));
  const shaft=group(tube(p,.023,0xffcb6a,95),tube(p.map(a=>vec(-a.x,a.y,-a.z)),.023,0xf58535,95));
  stalk.add(shaft);
  const attachment=vec();
  e.part('linker',stalk,attachment,1.68,-1,-.12);
  const cargo=sac(0x9c80ff,73);
  cargo.scale.setScalar(.316);
  e.part('cargo',cargo,vec(),1.8,1,-.097);
  const marks=[orb(.025,0xffe996),orb(.025,0xffe996)];
  heads.add(...marks);
  e.animate((t,f)=>{
    const step=f*10, i=Math.floor(step),u=smooth(step-i);
    // Each trailing head swings forward two binding sites, past its partner.
    const site=j=>-.96+j*.202;
    for(let k=0;k<2;k++) {
      const foot=heads.children[k],moving=(i%2===k);
      foot.position.set(site(moving?i+2*u:i+1),-.219+(moving?.124*Math.sin(Math.PI*u):0),.023+k*.047);
      foot.rotation.z=moving?Math.PI*.31*Math.sin(u*TAU):0;
      marks[k].position.copy(foot.position).add(vec(0,.06,.072));
      marks[k].scale.setScalar(moving?Math.sin(Math.PI*u):.14);
    }
    origin.lerpVectors(heads.children[0].position,heads.children[1].position,.5);
    const base=vec(site(step+.5),.013+.014*Math.sin(step*TAU),.022);
    for(let k=0;k<2;k++) neck.add(heads.children[k].position,.021,0xffb040,base);
    neck.flush();
    shaft.position.copy(base);
    shaft.rotation.z=.171*Math.sin(step*TAU*.5);
    cargo.position.copy(base).add(vec(-.074*Math.sin(step*TAU*.5),.719,0));
    cargo.rotation.y=t*.27;
    attachment.copy(base).add(vec(0,.217,0));
  });
  return e;
}

export function breakdownScene(){
  const e=new Exhibit('breakdown',13);
  e.radius=1.43;
  const barrel=group();
  for(let i=0;i<4;i++) {
    for(let j=0;j<7;j++) {
      const a=TAU*j/7;
      const subunit=domain(i===0||i===3?0x747be8:0xc46de8,j+i*7,.15);
      subunit.position.set(-.32+i*.215,.22*Math.sin(a),.22*Math.cos(a));
      barrel.add(subunit);
    }
  }
  const cap=group();
  for(let i=0;i<7;i++) {
    const p=domain(0x32c8ba,i+59,.133);
    p.position.set(-.56,.206*Math.sin(i*TAU/7),.206*Math.cos(i*TAU/7));
    cap.add(p);
  }
  e.part('core',barrel,vec(0,.168,.23),1.71,1,-.61);
  e.part('cap',cap,vec(-.56,.08,.21),1.88,-1,-.75);
  const chain=new Batch(140);
  const links=new Batch(120,true);
  const target=group(chain.mesh,links.mesh);
  const mark=vec();
  e.part('unfolding',target,mark,1.52,-1,.52);
  const tags=group();
  for(let i=0;i<4;i++){
    const obj=domain(0xfbb13c,21+i,.067);
    obj.position.set(.077*i,.096*i,0);tags.add(obj);
  }
  e.part('ubiquitin',tags,vec(.2,.23,0),1.68,-1,-.59);
  const bits=new Batch(36),signal=vec(.84,.027,0);
  e.part('peptides',bits.mesh,signal,1.58,1,.55);
  const showDuring=(key,from,to)=>{
    e.parts.find(p=>p.key===key).show=()=>phase>=from&&phase<to;
  };
  let phase=0;
  showDuring('ubiquitin',0,.77);
  showDuring('unfolding',0,.66);
  showDuring('peptides',.44,.89);
  e.animate((t,f)=>{
    phase=f;
    const progress=smooth((f-.21)/.73);
    tags.position.set(-1.255+.51*smooth(f/.25)-.285*smooth((f-.28)/.4),.146+.517*smooth((f-.23)/.4),.094);
    tags.scale.setScalar(1-smooth((f-.63)/.23));
    cap.rotation.x=.06*Math.cos(t*9);
    let last;
    for(let i=0;i<54;i++) {
      const a=i/53;
      const u=progress*1.44-a;
      const loose=smooth((-u-.162)/.37);
      const p=vec(-.565+.61*u-.13*loose+.13*Math.cos(i*.69)*loose,.19*loose*Math.sin(i*.81),.19*loose*Math.cos(i*.47));
      if(i===28)mark.copy(p);
      if(p.x>.05)continue;
      chain.add(p,.044,i%4===0?0xfc76bd:0xf04d76);
      if(last)links.add(last,.021,0xff849f,p);
      last=p;
    }
    chain.flush();links.flush();
    for(let k=0;k<5;k++){
      const u=(progress-.19-k*.135)/.38;
      if(u<=0||u>=1)continue;
      const point=vec(.32+u*1.08,.42*u*Math.sin(k*4.1),.22*u*Math.cos(k*3));
      for(let j=0;j<4;j++)bits.add(point.clone().add(vec(.041*j,.04*Math.sin(j+u*6),.031*Math.cos(j))),.038*Math.sin(Math.PI*u),0xff659d);
    }
    bits.flush();
  });
  return e;
}

// Model a membrane pit in cross-section. Lipid heads follow the bending
// membrane and a detached carrier follows the selected cargo to an endosome.
export function uptakeScene(){
  const e=new Exhibit('uptake',19);
  e.radius=1.37;
  const membrane=new Batch(910,false,8);
  const wall=new Batch(460,true);
  e.part('pit',group(membrane.mesh,wall.mesh),vec(-1.186,.371,0),1.35,-1,-.34);
  const endosome=sac(0x2b9de9,30,false);
  endosome.scale.setScalar(.325);
  endosome.position.set(-.156,-.206,0);
  e.part('sorting',endosome,vec(0,-.43,.46),1.91,-1,.546);
  const lysosome=sac(0x80db48,63,true);
  lysosome.scale.setScalar(.348);lysosome.position.set(.963,-.207,.03);
  e.part('digestion',lysosome,vec(.174,-.49,.31),1.7,1,.51);
  const carrier=sac(0x59e8ff,119,false);
  const cargo=domain(0xff832c,3,.08);
  e.root.add(carrier,cargo);
  const recycled=sac(0x48c7f2,77,false);
  e.root.add(recycled);
  const receptor=group(ring(.042,.013,0xe58cff),tube([vec(0,-.1,0),vec(0,-.04,0)],.012,0xb981ff,4));
  e.part('receptor',receptor,vec(),1.65,1,-.26);
  const products=new Batch(30);
  e.root.add(products.mesh);
  const pos=[vec(-1.035,.423,0),vec(-.895,.005,0),vec(-.618,-.278,0),endosome.position.clone()];
  const route=new T.CatmullRomCurve3(pos);
  e.animate((t,f)=>{
    const bend=smooth(f/.19)*(1-smooth((f-.19)/.077));
    for(let i=-31;i<=31;i++){
      const x=i*.05;
      const dip=Math.exp(-(((x+1.05)/.155)**2));
      for(let j=-3;j<=3;j++){
        const p=vec(x,.478-.327*bend*dip,j*.052);
        const q=p.clone().add(vec(0,-.085,0));
        membrane.add(p,.024,0x38bdec);
        membrane.add(q,.024,0x3682b7);
        wall.add(p,.012,0x4f819e,q);
      }
    }
    membrane.flush();wall.flush();
    const entry=smooth((f-.188)/.278);
    const recycle=smooth((f-.48)/.27);
    const transfer=smooth((f-.563)/.247);
    const point=route.getPoint(entry);point.y-=.215*(1-entry);
    const inside=point.clone().lerp(lysosome.position,transfer);
    carrier.position.copy(inside);
    const closed=smooth((f-.15)/.073)*(1-smooth((f-.378)/.071));
    carrier.scale.setScalar(.14*Math.max(closed,Math.sin(Math.PI*transfer)));
    cargo.position.copy(inside);
    if(f<.19)cargo.position.set(-1.05,.628-.418*smooth(f/.19),0);
    cargo.scale.setScalar(.077*(1-smooth((f-.82)/.12)));
    receptor.position.copy(point).add(vec(0,-.099,.052));
    if(f<.19)receptor.position.set(-1.05,.518-.395*smooth(f/.19),.044);
    if(f>.46) {
      receptor.position.set(-.145+.544*recycle,-.27+.803*recycle,.072);
      recycled.position.copy(receptor.position).add(vec(0,.051,0));
    }
    recycled.scale.setScalar(.123*Math.sin(Math.PI*recycle));
    endosome.rotation.y=.41*t;
    lysosome.rotation.y=.31*t;
    const digested=smooth((f-.814)/.173);
    for(let j=0;j<18;j++){
      const a=TAU*j/18;
      const p=lysosome.position.clone().add(vec(.63*Math.sin(a),.58*Math.cos(a),.21).multiplyScalar(digested));
      products.add(p,.026*Math.sin(Math.PI*digested),0xff9d4f);
    }
    products.flush();
  });
  return e;
}
