import {rods} from "./optics.js";
import {T,TAU,vec,group,film,glow,motes,randomStream,ring,orb,bead,tint,
  molecule,spheres,grid,tube,smooth,mix,Exhibit} from './art.js';
import {stack,sac} from './cell.js';

function lipids(width,depth,skip) {
  const heads=[],tails=[],rand=randomStream(193);
  for(let i=-width;i<=width;i++)for(let j=-depth;j<=depth;j++){
    const x=i*.061,z=j*.063;
    if(skip(x,z))continue;
    const dy=Math.sin(x*4)*.028+.01*Math.cos(z*6);
    for(const side of [1,-1]){
      const p=vec(x+rand()*.008,dy+side*.116,z);
      heads.push([p,.029,rand()>.4?0x34b4d4:0x3e88bc]);
      for(const a of [-1,1]){
        const q=p.clone().add(vec(a*.011,0,0));
        tails.push([q,q.clone().add(vec(.014,-side*(.096+rand()*.015),.003)),.007,0x426897]);
      }
    }
  }
  return group(spheres(heads,8),rods(tails));
}
function unit(color,seed,x,y,z,rx,ry=rx,rz=rx) {
  const m=molecule(color,seed,72);
  m.position.set(x,y,z);m.scale.set(rx,ry,rz);
  return m;
}

export function energyScene(){
  const e=new Exhibit('energy',12);
  e.radius=1.32;
  const sheet=lipids(24,5,(x,z)=>(Math.abs(x+.69)<.145||Math.abs(x-.446)<.14)&&Math.abs(z)<.15);
  e.part('innerMembrane',sheet,vec(-1.25,0,.27),1.49,-1,.21);
  const pump=group();
  for(let i=0;i<6;i++){
    const a=i/6*TAU;
    pump.add(unit(i%2?0x935cf3:0x7459ef,33+i,.133*Math.sin(a),.02,.14*Math.cos(a),.102,.278,.09));
  }
  pump.position.set(-.69,0,0);
  e.part('respiration',pump,vec(0,-.12,.148),2.17,-1,-.38);
  const enzyme=group(),rotor=group(),head=group();
  for(let i=0;i<8;i++){
    const a=i/8*TAU;
    rotor.add(unit(i%2?0xffc843:0xe38332,14+i,.126*Math.sin(a),.018,.126*Math.cos(a),.058,.17,.057));
  }
  rotor.add(rods([[vec(0,-.07,0),vec(0,-.5,0),.045,0xffd361]]));
  rotor.add(unit(0xed9c1e,3,.042,-.312,0,.04,.17,.06));
  const link=tube([vec(.186,.12,.044),vec(.218,-.17,.04),vec(.297,-.488,.024),vec(.18,-.648,0)],.028,0xff8530);
  for(let i=0;i<6;i++) {
    const a=i*TAU/6;
    head.add(unit(i%2?0xff8757:0xffbd4e,i+74,.144*Math.cos(a),-.572,.144*Math.sin(a),.129,.202,.128));
  }
  enzyme.add(head,link,rotor);
  enzyme.position.set(.453,0,0);
  e.part('synthase',enzyme,vec(0,-.5,0),1.81,1,.183);
  const protons=group();
  const rand=randomStream(4821);
  for(let i=0;i<42;i++){
    const q=orb(.017+rand()*.012,0x52fff2);
    const x=rand()*2.68-1.34,y=.44+rand()*.44,z=rand()*.44-.32;
    protons.add(q);
    e.animate(t=>q.position.set(x+.041*Math.sin(i+t*2),y+.057*Math.sin(i+t),z+.039*Math.sin(i+t*.63)));
  }
  e.part('protons',protons,vec(-.32,.646,.1),1.48,-1,-.067);
  const stream=group();
  for(let i=0;i<5;i++){
    const q=orb(.033,0x72fff3);
    stream.add(q);
    e.animate(t=>{
      const f=(t*.26+i/5)%1;
      q.position.set(.45+.185*Math.cos(4*f),.621-f*1.12,.21);
      q.scale.setScalar(Math.sin(Math.PI*f)*1.17);
    });
    const p=orb(.031,0x72fff3);
    protons.add(p);
    e.animate(t=>{
      const f=(t*.27+i/5)%1;
      p.position.set(-.69-.11*Math.cos(4*f),-.568+f*1.28,.229);
      p.scale.setScalar(Math.sin(Math.PI*f));
    });
  }
  e.part('flow',stream,vec(.535,.286,.2),1.82,1,-.22);
  const products=group(),marker=vec();
  for(let k=0;k<3;k++) {
    const atp=group();
    const adp=spheres([[vec(0,0,0),.048,0xffd256],[vec(.073,.022,0),.043,0xffb431],
      [vec(-.081,0,0),.059,0x9d77ff],[vec(-.14,.038,0),.053,0x7773ec]]);
    const pi=bead(.041,0xffca51);
    atp.add(adp,pi);products.add(atp);
    e.animate(t=>{
      const f=(t/6+k/3)%1;
      const approach=smooth(f*2.4),release=smooth((f-.52)/.48);
      atp.position.set(-.63+.845*approach+1.05*release,-.69+.149*Math.sin(f*TAU)+.26*release,.225);
      atp.scale.setScalar(Math.min(1,Math.sin(f*Math.PI)*3.8));
      pi.position.set(.146,.029-.291*(1-approach),0);
      if(f>.5)marker.copy(atp.position);
    });
  }
  e.part('atp',products,marker,1.28,1,.42);
  e.animate(t=>{
    rotor.rotation.y=-t*2.35;
    head.children.forEach((obj,i)=>{obj.scale.y=.205+.024*Math.cos(i*TAU/6+t*2.35)});
    sheet.rotation.x=.09;
  });
  return e;
}

export function transportScene(){
  const e=new Exhibit('transport',16);
  e.radius=1.33;
  const er=stack(false);
  er.position.set(-1.035,.02,-.15);
  er.scale.setScalar(.446);
  er.rotation.set(.27,0,.86);
  e.part('rough',er,vec(0,.24,.19),1.77,-1,-.54);
  const golgi=stack(true);
  golgi.rotation.set(-.09,.12,-Math.PI/2);
  golgi.scale.setScalar(.491);
  golgi.position.x=-.04;
  e.part('golgi',golgi,vec(0,.01,.3),1.87,1,-.78);
  const surface=lipids(13,4,()=>false);
  surface.rotation.z=Math.PI/2;
  surface.position.x=1.083;
  e.part('membrane',surface,vec(.42,0,.24),1.59,1,-.14);
  const paths=[
    [vec(-.79,.28,.026),vec(-.61,.28,.112),vec(-.53,.06,.138),vec(-.24,.03,.162)],
    [vec(.169,-.178,.082),vec(.42,-.27,.16),vec(.667,-.255,.17),vec(.948,-.141,.16)],
  ];
  paths.forEach((path,k)=>{
    const curve=new T.CatmullRomCurve3(path);
    const groupOfCarriers=group(),pin=vec();
    for(let i=0;i<2;i++) {
      const carrier=group(), envelope=new T.Mesh(new T.SphereGeometry(.115,32,20),film(k?0xf1a036:0x539fff,.37,.89,true));
      const cargo=unit(0x74f789,i+49,0,0,0,.054);
      carrier.add(envelope,cargo);
      groupOfCarriers.add(carrier);
      e.animate(t=>{
        const f=(t/8+i*.5+k*.27)%1;
        carrier.position.copy(curve.getPoint(smooth(f*1.4)));
        const fuse=smooth((f-.637)/.17);
        envelope.scale.setScalar(Math.max(.001,smooth(f/.17)*(1-fuse)));
        cargo.rotation.y=t*1.42;
        cargo.scale.setScalar(.055*Math.min(1,Math.sin(f*Math.PI)*4));
        cargo.position.x=k?.57*smooth((f-.65)/.35):.14*fuse;
        if(f>=.2&&f<.7)pin.copy(carrier.position);
      });
    }
    e.part(k?'secretion':'carrier',groupOfCarriers,pin,1.59,k?1:-1,k?.68:.75);
  });
  const sorted=unit(0x75ef83,39,-.2,0,.21,.05);
  e.root.add(sorted);
  e.animate(t=>{
    const f=(t/4)%1;
    sorted.position.set(-.195+f*.31,.073*Math.cos(f*TAU*2),.242);
    sorted.scale.setScalar(.052*Math.sin(f*Math.PI));
    sorted.rotation.y=t*1.58;
  });
  return e;
}
