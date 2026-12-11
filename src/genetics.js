import {T,TAU,vec,group,glow,motes,randomStream,direction,ring,bead,orb,
  molecule,clamp,smooth,mix,Batch,Exhibit} from './art.js';

const oldA=0x47d6fc,oldB=0x488afa,newDNA=0xe079ff,rna=0xff9d52;
const acid=[0xff8452,0x60d4ff,0xe687ff,0x79f3ae,0xffc63f];

// A reusable molecular backbone with phosphate beads and split base pairs.
class Strand {
  constructor(e) {
    this.atoms=new Batch(2000,false,8);
    this.bonds=new Batch(1600,true);
    this.node=group(this.atoms.mesh,this.bonds.mesh);
    e.root.add(this.node);
  }
  trace(a,b,point,color,r=.017) {
    const n=Math.max(1,Math.ceil(Math.abs(b-a)*74));
    let prev;
    for(let i=0;i<=n;i++){
      const p=point(mix(a,b,i/n));
      if(prev) this.bonds.add(prev,r,color,p);
      if(i%2===0) this.atoms.add(p,r*1.3,color);
      prev=p;
    }
  }
  base(p,q,c1,c2) {
    this.atoms.add(p,.028,c1);
    this.atoms.add(q,.028,c2);
    this.bonds.add(p,.009,c1,p.clone().lerp(q,.49));
    this.bonds.add(q,.009,c2,p.clone().lerp(q,.49));
  }
  flush(){ this.atoms.flush();this.bonds.flush(); }
}
function domain(color,seed,x,y,z,s) {
  const m=molecule(color,seed,90);
  m.position.set(x,y,z);
  m.scale.setScalar(s);
  return m;
}
function complex(c,seed=1) {
  const body=group(domain(c,seed,0,.04,-.13,.16),domain(c,seed+1,-.04,.143,-.025,.116),
    domain(c,seed+2,.105,.069,.02,.09),domain(c,seed+3,.08,-.08,-.08,.1),
    domain(c,seed+4,-.084,-.067,.044,.071));
  return body;
}
function ambient(e) {
  const rand=randomStream(110);
  const dust=[];
  for(let i=0;i<300;i++) {
    const p=direction(rand);
    p.set(p.x*1.82,p.y*1.17,-.58-rand()*.22);
    dust.push(glow(p,.02+rand()*.09,i%4===0?0xff9a42:0x66dfff,rand()*.66));
  }
  e.root.add(motes(dust,true,.18));
}

export function replicationScene() {
  const e=new Exhibit('replication',16);
  e.radius=1.29;
  ambient(e);
  const original=new Strand(e), copy=new Strand(e),lag=new Strand(e);
  const fork=.51,period=4,segment=.57;
  const helicase=group();
  for(let i=0;i<6;i++){
    const a=i/6*TAU;
    helicase.add(domain(0xffae29,9+i,.05*Math.sin(a),.185*Math.cos(a),.185*Math.sin(a),.106));
  }
  const lead=complex(0x30d5a9,2),back=complex(0x36daab,7);
  const ligase=complex(0xfc5c9b,3),primase=complex(0xff833f,5);
  back.rotation.z=Math.PI;
  ligase.scale.setScalar(.55);primase.scale.setScalar(.59);
  helicase.position.x=fork;
  e.part('helicase',helicase,vec(),1.72,1,-.48);
  e.part('leadingPol',lead,vec(0,.074,0),2.02,1,-.54);
  e.part('laggingPol',back,vec(0,.08,0),1.63,-1,.61);
  e.part('ligase',ligase,vec(),2.3,-1,.29);
  e.part('primase',primase,vec(),2.45,1,.37);
  const src=vec(),upper=vec(),lower=vec();
  e.part('template',original.node,src,1.58,1,-.12);
  e.part('leading',copy.node,upper,1.56,-1,-.3);
  e.part('lagging',lag.node,lower,1.62,-1,.02);
  const flashes=Array.from({length:8},(_,i)=>orb(.025,i%2?0xffd475:0xf7a4ff));
  e.root.add(...flashes);
  // The camera follows the fork. The parental duplex therefore feeds left.
  // Both new strands extend 5′ to 3′. One grows away from the fork in pieces.
  e.animate(t=>{
    const cycle=(t/period)%1,shift=t*segment/period;
    const start=-.16-segment*cycle,end=start-segment*cycle;
    const forkPoint=(x,side,fresh=false)=>{
      const split=smooth((fork+.04-x)/.92);
      const wrapped=smooth((x-fork+.08)/.34);
      const u=(x+shift)*TAU/.64;
      const angle=u*1.0;
      const wind=smooth((.06-x)/.34);
      const dy=.104*mix(1,Math.cos(angle),wrapped+wind);
      const dz=.104*Math.sin(angle)*(wrapped+wind);
      const sign=side*(fresh?-1:1);
      return vec(x,.025*Math.sin(3.15*x)+side*.50*split+sign*dy,sign*dz);
    };
    const out=1.56;
    for(const side of [1,-1])
      original.trace(-out,out,x=>forkPoint(x,side),side===1?oldA:oldB);
    copy.trace(-out,.008,x=>forkPoint(x,1,true),newDNA);
    for(let j=0;j<4;j++) {
      const from=start-j*segment;
      const to=j?from-segment:end;
      if(from < -out)break;
      const last=Math.max(-out,to);
      const primer=j===0||j===1&&cycle<.61;
      const edge=primer?Math.max(last,from-.086):from;
      if(edge>last)lag.trace(last,edge,x=>forkPoint(x,-1,true),newDNA);
      if(primer)lag.trace(edge,from,x=>forkPoint(x,-1,true),rna);
    }
    const pitch=.64/10.5;
    for(let i=-28;i<=28;i++) {
      const x=i*pitch-shift%pitch;
      if(Math.abs(x)>out)continue;
      if(x>fork)original.base(forkPoint(x,1),forkPoint(x,-1),oldA,oldB);
      if(x<.008)copy.base(forkPoint(x,1),forkPoint(x,1,true),oldA,newDNA);
      else if(x<fork)original.bonds.add(forkPoint(x,1),.008,oldA,forkPoint(x,1).add(vec(0,-.043,0)));
      if((x<=start&&x>=end)||x<start-segment) {
        lag.base(forkPoint(x,-1),forkPoint(x,-1,true),oldB,newDNA);
      } else if(x<fork)original.bonds.add(forkPoint(x,-1),.008,oldB,forkPoint(x,-1).add(vec(0,.043,0)));
    }
    original.flush();copy.flush();lag.flush();
    src.copy(forkPoint(1.12,1));upper.copy(forkPoint(-1.13,1,true));lower.copy(forkPoint(-1.33,-1,true));
    helicase.rotation.x=.24*Math.sin(t*2);
    lead.position.copy(forkPoint(.008,1,true));
    lead.rotation.x=.18*Math.sin(t*4);
    back.position.copy(forkPoint(end,-1,true));
    back.scale.setScalar(.89*Math.min(1,.35+Math.sin(Math.PI*cycle)*6));
    primase.position.copy(forkPoint(-.075,-1,true));
    primase.rotation.y=.25*Math.sin(t*3);
    ligase.position.copy(forkPoint(start-segment,-1,true));
    ligase.position.z+=.09;
    flashes.forEach((obj,j)=>{
      const u=(t*1.5+j*.25)%1;
      obj.position.copy(j>3?back.position:lead.position).add(vec((1-u)*Math.cos(j*3),.35*(1-u)*Math.sin(j*2),.1+(1-u)*.5));
      obj.scale.setScalar(Math.sin(u*Math.PI));
    });
  });
  return e;
}

export function transcriptionScene() {
  const e=new Exhibit('transcription',14);
  e.radius=1.31;
  ambient(e);
  const dna=new Strand(e), transcript=new Strand(e);
  const polymerase=complex(0x46cba7,19);
  polymerase.add(domain(0x26aeb1,30,.06,-.133,-.082,.126));
  polymerase.scale.setScalar(1.94);
  e.part('polII',polymerase,vec(-.06,.141,0),1.9,1,-.49);
  const a=vec(),b=vec();
  e.part('doubleHelix',dna.node,a,1.74,1,.36);
  e.part('preRNA',transcript.node,b,1.72,-1,-.34);
  const spark=orb(.031,0xffd84e);
  polymerase.add(spark);
  e.animate((t,f)=>{
    const shift=t*.21;
    const strand=(x,side)=>{
      const u=TAU*(x+shift)/.76;
      const open=smooth((.69-Math.abs(x))/.43);
      return vec(x,.08*Math.sin(2*x)-.15+side*mix(.135*Math.cos(u),.226,open),side*.135*Math.sin(u)*(1-open));
    };
    const message=u=>vec(-.96*u+.09*Math.sin(10*u),-.255+u*1.44+.12*Math.sin(u*7),.12+.104*Math.sin(u*12+t*.84));
    const extent=.62+.32*f;
    for(const side of [1,-1])dna.trace(-1.57,1.57,x=>strand(x,side),side===1?oldA:oldB,.021);
    for(let i=-24;i<=24;i++){
      const x=i*.07238-shift%.07238;
      if(Math.abs(x)>1.57) continue;
      if(Math.abs(x)>.52)dna.base(strand(x,1),strand(x,-1),oldA,oldB);
      else for(const s of [-1,1]) {
        const p=strand(x,s);
        dna.bonds.add(p,.011,s===1?oldA:oldB,p.clone().add(vec(0,-s*.072,0)));
      }
    }
    transcript.trace(0,extent,message,rna,.017);
    for(let i=0;i<26;i++) {
      const k=i*.039+(t*.088)%.039;
      if(k<extent) {
        const p=message(k);
        transcript.bonds.add(p,.012,0xffb36b,p.clone().add(vec(-.046,-.021,.05)));
      }
    }
    dna.flush();transcript.flush();
    polymerase.position.y=-.147;
    polymerase.rotation.y=.091*Math.cos(t*3);
    spark.position.set(0,-.052,.091);
    spark.scale.setScalar(.6+.43*Math.sin(t*9));
    a.copy(strand(1.06,1));b.copy(message(.58));
  });
  return e;
}

export function translationScene() {
  const e=new Exhibit('translation',18);
  e.radius=1.33;ambient(e);
  const message=new Strand(e),protein=new Strand(e);
  const large=group(domain(0x8663e9,4,-.17,.19,-.25,.34),domain(0xb04ccc,9,.119,.243,-.18,.29),
    domain(0x7954cd,13,.32,.112,-.114,.17),domain(0x9b5aed,7,-.27,.064,.01,.179));
  const small=group(domain(0x258bc9,41,-.17,-.365,-.04,.219),domain(0x529ddd,56,.11,-.372,-.09,.261),
    domain(0x51c9ee,45,.32,-.343,.04,.141));
  const ribosome=group(large,small);
  e.part('subunits',ribosome,vec(-.245,.22,.09),1.47,-1,-.41);
  const template=vec(),chain=vec();
  e.part('message',message.node,template,1.75,-1,.34);
  e.part('polypeptide',protein.node,chain,1.7,1,-.13);
  const adaptors=[];
  for(let j=0;j<3;j++){
    const trna=group();
    const arm=new Batch(33);
    for(let i=0;i<15;i++){
      const y=i*.023;
      const x=i>9?-.022*(i-9):0;
      arm.add(vec(x,y,.017*Math.cos(i)),.029,0x2ae4bc);
      arm.add(vec(x+.046,y,.017*Math.sin(i)),.023,0x39bcce);
    }
    for(let i=-1;i<2;i++)arm.add(vec(i*.054+.015,-.01,0),.027,0x9bfff0);
    arm.flush();
    const tip=orb(.053,0xffbe43);
    tip.position.set(-.134,.376,0);
    trna.add(arm.mesh,tip);
    if(j===1)e.part('trna',trna,vec(0,.11,0),2.13,1,.36);
    else {trna.userData.key='trna';e.root.add(trna)}
    adaptors.push({trna,tip});
  }
  const m=x=>vec(x,-.186+.07*Math.sin(4*x)*Math.min(1,x*x),.175);
  const peptide=(v,t)=>vec(-.18-.37*v+.15*Math.cos(12*v+t*.5)*v,.35+.62*v,.09+Math.sin(v*10+t*.52)*.10);
  e.animate((t,f)=>{
    const u=(t/1.5)%1;
    const shift=smooth((u-.58)/.35)*.234;
    large.position.y=.014*Math.sin(t*4.18);
    message.trace(-1.58,1.58,m,rna);
    for(let i=-22;i<24;i++) {
      const x=i*.078-shift;
      if(Math.abs(x)>1.56)continue;
      const p=m(x);
      const c=[0x70f6ff,0xf9c572,0xff79bd][(i+24)%3];
      message.bonds.add(p,.022,c,p.clone().add(vec(0,.075,0)));
      message.atoms.add(p,.029,rna);
    }
    adaptors.forEach(({trna,tip},j)=>{
      const a=(u+j)/3;
      trna.position.set(.196+.89*(1-smooth(a*4.8))-.24*smooth((a-.192)/.12)-.235*smooth((a-.53)/.107)-.67*smooth((a-.68)/.32),
        -.081+.34*(1-smooth(a*4.6))+.29*smooth((a-.66)/.34),.224);
      trna.rotation.z=-.06+.3*Math.sin(a*TAU);
      tip.visible=a<.19;
      trna.scale.setScalar(Math.min(1,Math.sin(Math.PI*a)*5));
    });
    const count=7+Math.floor(f*12);
    let previous;
    for(let i=0;i<count;i++){
      const p=peptide(i/18,t);
      protein.atoms.add(p,.048,acid[(count-i)%acid.length]);
      if(previous)protein.bonds.add(previous,.017,0xffb982,p);
      previous=p;
    }
    template.copy(m(-1.09));chain.copy(previous);
    protein.flush();message.flush();
  });
  return e;
}
