import {T,TAU,vec,group,film,glow,motes,randomStream,orb,bead,spheres,smooth,clamp,Exhibit} from './art.js';
import {golgiStack,reticulum} from './cell.js';
import {complex,protein,beads,guides} from './protein.js';
import {molecularStage,place} from './genetics.js';
import {crowd,Track,Swarm,spot} from './strand.js';
import {bilayer,Sheet} from './membrane.js';

const at=(i,n)=>((i%n)+n)%n;
const water=[0x3fb6d8,0x3f8fd0,0x54cfe0];

// Adenosine carries two or three phosphates. Sizes are close to the real ones.
export function nucleotide(phosphates) {
  const parts=[[vec(-7.5,1.4,0),2.7,0x8a6cff],[vec(-4.4,-.6,0),2.5,0x7a5df0],[vec(-1.4,.6,0),2.3,0x55c4f2]];
  for(let i=0;i<phosphates;i++)parts.push([vec(2.4+i*3.6,i%2?1.1:-.5,0),2.35,i===2?0xffe27a:0xffb02e]);
  return group(spheres(parts,10,{emission:.32}));
}

export function energyScene(){
  const e=new Exhibit('energy',12);
  e.radius=1.34;e.wide=2.25;e.mood=[.150,.070,.075];
  const scale=136,stage=molecularStage(e,scale);
  stage.position.y=.36;stage.rotation.x=.17;
  crowd(e,scale,[{names:['cytochromeC'],colors:[0xb0604a],weight:3},{names:['ubiquitin'],colors:[0x8a5a7a],weight:3},{names:['clamp'],colors:[0x7a4f60]}],{seed:61,count:30,near:-2.6});
  const chainX=-112,turbineX=176;

  const chain=group(),relay=complex(['complexOne','complexThree','complexFour']);
  chain.add(protein(relay.complexOne,0x7a74f2),protein(relay.complexThree,0x46b4e8),protein(relay.complexFour,0xd06cd8));
  chain.position.x=chainX;
  place(stage,e,'respiration',chain,vec(-120,-70,40),1.75,-1,.20);

  const names=['synthaseAlpha0','synthaseAlpha1','synthaseAlpha2','synthaseBeta0','synthaseBeta1','synthaseBeta2',
    'synthaseRing','synthaseShaft','synthaseStator','synthaseChannel'];
  const parts=complex(names),turbine=group(),rotor=group(),cut={value:new T.Vector4(0,0,1,15)};
  const heads=names.slice(0,6).map((n,i)=>protein(parts[n],i<3?0xf2784b:0xffb347,{cut}));
  rotor.add(protein(parts.synthaseRing,0xffd34d),protein(parts.synthaseShaft,0xf7f0c4,{emission:.12}));
  turbine.add(...heads,rotor,protein(parts.synthaseStator,0xd35f8d),protein(parts.synthaseChannel,0xb0578f));
  turbine.position.x=turbineX;
  place(stage,e,'synthase',turbine,vec(-24,-128,18),1.9,1,.183);

  // Lipids fill the membrane around the measured outlines of the proteins.
  const filled=new Set(),cell=4;
  for(const [list,dx] of [[['complexOne','complexThree','complexFour'],chainX],[['synthaseRing','synthaseChannel','synthaseStator'],turbineX]])
    for(const n of list) {
      const b=beads(n);
      for(let i=0;i<b.length;i+=3)if(Math.abs(b[i+1])<21) {
        const x=Math.round((b[i]+dx)/cell),z=Math.round(b[i+2]/cell);
        for(let j=-2;j<3;j++)for(let k=-2;k<3;k++)if(j*j+k*k<6)filled.add((x+j)*4096+z+k);
      }
    }
  const sheet=bilayer({x:[-790,790],z:[-150,30],step:8.8,size:3.7,half:19,colors:water,
    skip:(x,z)=>filled.has(Math.round(x/cell)*4096+Math.round(z/cell)),ripple:{jiggle:[.75,1.8]}});
  place(stage,e,'innerMembrane',group(sheet),vec(-330,10,28),1.35,-1,-.02);

  // The gradient: many protons above the membrane, few below.
  const rand=randomStream(4821),gas=[];
  for(let i=0;i<340;i++)gas.push(glow(vec(rand()*1560-780,38+rand()**1.35*135,rand()*230-150),4.6+rand()*3.2,0x46fff0,.95));
  for(let i=0;i<22;i++)gas.push(glow(vec(rand()*1180-590,-60-rand()*150,rand()*230-150),4.6+rand()*3,0x46fff0,.7));
  const pool=group(motes(gas,true,7)),marker=vec(-60,118,30);
  place(stage,e,'protons',pool,marker,1.4,-1,-.05);

  // One full turn takes four seconds and moves eight protons, one for each
  // subunit of the human ring. The rotor feels three elastic steps per turn.
  const turn=4,omega=TAU/turn,wound=t=>omega*t+.10*Math.sin(3*omega*t);
  const enter=.42,ride=(TAU-2*enter)/omega,r=25.5;
  const pumps=guides.pumps.map(p=>vec(p[0]+chainX,0,p[2])),order=[0,3,1,4,2];
  const carriers=group(),pin=vec();
  place(stage,e,'flow',carriers,pin,1.9,1,-.24);
  const onRing=a=>vec(turbineX+r*Math.cos(a),0,r*Math.sin(a));
  for(let i=0;i<24;i++) {
    const h=orb(2.7,0x5ffff2);
    carriers.add(h);
    const pump=pumps[order[i%5]],jog=vec(Math.sin(i*2.3)*36,Math.cos(i*1.7)*22,Math.sin(i*4.1)*20);
    const out=onRing(-enter),into=onRing(enter);
    const stops=[[ride,vec(out.x,0,out.z)],[ride+.5,vec(out.x+5,-46,out.z-4)],
      [ride+1.7,vec(turbineX-90,-82,34).add(jog)],[ride+3.5,vec(pump.x+18,-54,pump.z+26)],[ride+4.1,vec(pump.x,-20,pump.z+8)],
      [ride+4.7,vec(pump.x,24,pump.z+8)],[ride+5.3,vec(pump.x+14,64,pump.z+30).addScaledVector(jog,.4)],
      [ride+7.2,vec(turbineX-60,84,40).add(jog)],[12-.5,vec(into.x+6,44,into.z+4)],[12,into]];
    e.animate(t=>{
      const tau=at(t+i*turn/8,12);
      if(tau<ride) {
        const t0=t-tau;
        h.position.copy(onRing(enter+(wound(t)-wound(t0))*(TAU-2*enter)/(wound(t0+ride)-wound(t0))));
        if(tau<.8)pin.copy(h.position);
      } else {
        let k=1;
        while(tau>stops[k][0])k++;
        const [a,p]=stops[k-1],[b,q]=stops[k],f=(tau-a)/(b-a),line=stops[k-2]?.[1]||p,next=stops[k+1]?.[1]||q;
        const f2=f*f,f3=f2*f;
        h.position.set(0,0,0).addScaledVector(line,-.5*f3+f2-.5*f).addScaledVector(p,1.5*f3-2.5*f2+1)
          .addScaledVector(q,-1.5*f3+2*f2+.5*f).addScaledVector(next,.5*f3-.5*f2);
        const loose=Math.sin(Math.PI*clamp((tau-ride)/(12-ride)))**2*4;
        h.position.x+=loose*Math.sin(tau*5+i);h.position.y+=loose*Math.cos(tau*4.3+i*2);
      }
    });
  }

  // Electrons hop between metal centers. Cytochrome c ferries them across.
  const electric=guides.electrons.map(p=>vec(p[0]+chainX,p[1],p[2]));
  const wires=[new Track(electric.slice(0,6),160),new Track(electric.slice(7),60)],here=spot(),sparks=group();
  stage.add(sparks);
  const flash=(color,size)=>{const m=motes([glow(vec(),size,color,1)]);m.material.depthTest=false;sparks.add(m);return m};
  for(let i=0;i<8;i++) {
    const s=flash(0xffe27a,17),wire=wires[i<6?0:1];
    e.animate(t=>{
      const f=at(t/(i<6?4:2)+i/(i<6?6:2),1);
      wire.at(wire.length*(f+.045*Math.sin(f*TAU*5)),here);
      s.position.copy(here.p);s.scale.setScalar(smooth(Math.min(f,1-f)*9)+1e-4);
    });
  }
  const shuttle=group(protein(complex(['cytochromeC']).cytochromeC,0xff5a4a,{emission:.14})),spark=flash(0xffe27a,26);
  stage.add(shuttle);
  const from=electric[6].clone().setY(58),to=electric[7].clone().setY(50);
  from.z+=22;to.z+=22;
  e.animate(t=>{
    const f=at(t/2,1),k=smooth(f*2.4)*(1-smooth((f-.52)*2.4));
    shuttle.position.lerpVectors(from,to,k);
    shuttle.position.y+=20*Math.sin(Math.PI*k);
    shuttle.rotation.set(.4*Math.sin(TAU*f),t*TAU/12,0);
    spark.position.copy(shuttle.position);
    spark.scale.setScalar(smooth(f*9)*(1-smooth((f-.44)*9))+1e-4);
  });

  // Each catalytic site cycles once per turn, a third of a turn apart.
  const products=group(),pinP=vec();
  place(stage,e,'atp',products,pinP,1.35,1,.42);
  heads.slice(3).forEach((head,i)=>{
    const b=beads('synthaseBeta'+i),c=vec();
    for(let k=0;k<b.length;k+=3)c.add(vec(b[k],b[k+1],b[k+2]));
    c.multiplyScalar(3/b.length);
    const outward=vec(c.x,0,c.z).normalize(),angle=Math.atan2(c.z,c.x);
    const site=vec(turbineX,-112,0).addScaledVector(outward,43);
    const adp=nucleotide(2),pi=bead(2.4,0xffe27a,.4,10),atp=nucleotide(3);
    const halo=motes([glow(vec(2,0,0),42,0xffc24a,.55)]);
    atp.add(halo);products.add(adp,pi,atp);
    const aside=vec(-outward.z,0,outward.x),wide=vec(Math.sign(outward.x||1)*.4,0,.55);
    const start=site.clone().addScaledVector(outward,120).addScaledVector(aside,60).add(vec(0,-70,40)).addScaledVector(wide,60);
    const finish=site.clone().addScaledVector(outward,175).addScaledVector(aside,-46).add(vec(0,-34,60)).addScaledVector(wide,90);
    e.animate(t=>{
      const f=at((wound(t)-angle)/TAU,1);
      const reach=smooth(f/.40),leave=smooth((f-.62)/.38);
      adp.position.lerpVectors(start,site,reach);adp.rotation.set(t*.5*TAU/3,1.2*(1-reach),.6*(1-reach));
      const paired=smooth((f-.05)/.40);
      pi.position.lerpVectors(start.clone().add(vec(34,42,10)),site.clone().add(vec(6,4,0)),paired);
      const bound=1-smooth((f-.50)/.08),shown=smooth(f/.10);
      adp.scale.setScalar(bound*shown+1e-4);pi.scale.setScalar(bound*shown+1e-4);
      atp.position.lerpVectors(site,finish,leave);
      atp.rotation.set(t*TAU/6,.6*leave,.9*leave);
      atp.scale.setScalar(smooth((f-.50)/.08)*(1-smooth((f-.90)/.10))+1e-4);
      halo.material.uniforms.gain.value=Math.exp(-(((f-.60)/.10)**2))*1.5+.35;
      // The site opens to release ATP, then closes on new substrates.
      const wideOpen=Math.exp(-(((f-.72)/.13)**2));
      head.position.copy(outward).multiplyScalar(3.4*wideOpen);
      head.material.uniforms.emission.value=.05+.40*Math.exp(-(((f-.56)/.07)**2));
      if(f>.62&&f<.93&&outward.z>-.75)pinP.copy(atp.position);
    });
  });
  pinP.set(turbineX+90,-150,60);
  e.animate(t=>{rotor.rotation.y=-wound(t)});
  return e;
}

export function transportScene(){
  const e=new Exhibit('transport',16);
  e.radius=1.36;e.wide=2.05;e.mood=[.0,.105,.20];
  crowd(e,900,[{names:['large','largeRNA','small','smallRNA'],colors:[0x4a5aa0,0x3c4a90,0x2f7f9c,0x2a6a90],weight:3},{names:['alphaNear','betaNear','betaFar','alphaFar'],colors:[0x4e4a96,0x6a4a96]}],{seed:71,count:60,near:-1.6});
  const er=group(reticulum());
  er.position.set(-1.34,.06,-.12);
  er.scale.setScalar(.74);
  er.rotation.set(.05,-.35,.08);
  e.part('rough',er,vec(-.1,.95,.35),1.6,-1,-.34);
  const golgi=group(golgiStack());
  golgi.scale.setScalar(.62);
  golgi.position.set(-.16,.0,-.05);
  golgi.rotation.set(.10,-.42,.05);
  e.part('golgi',golgi,vec(.55,1.0,.2),1.75,1,-.62);
  e.animate(t=>{golgi.rotation.x=.10+.03*Math.sin(TAU*t/16);er.rotation.z=.08+.02*Math.sin(TAU*t/16+1)});

  // The surface is a true bilayer. A vesicle docks, a pore opens and its
  // membrane spreads into the sheet.
  const R=.20,sheet=new Sheet({x:[-4.8,4.8],z:[-.62,.05],step:.032,size:.0150,half:.036,R,colors:water});
  const wall=group(sheet.mesh);
  wall.rotation.z=-Math.PI/2;
  wall.position.set(1.18,-.06,.03);
  e.part('membrane',wall,vec(-.62,.02,.04),1.6,1,-.10);
  const period=8;
  const cargoColor=0x6ff58a,rand=randomStream(5);
  const proteinCargo=()=>{
    const g=group(protein(complex(['ubiquitin']).ubiquitin,cargoColor,{emission:.18}));
    g.children[0].scale.setScalar(1/15);
    return g;
  };

  // From the ER to the Golgi.
  const cis=new T.CatmullRomCurve3([vec(-.80,.34,.12),vec(-.70,.40,.24),vec(-.58,.28,.28),vec(-.44,.10,.20)]);
  const carriers=group(),pinA=vec();
  e.part('carrier',carriers,pinA,1.8,-1,.66);
  for(let i=0;i<3;i++) {
    const envelope=new T.Mesh(new T.SphereGeometry(.098,36,24),film(0x6a9bff,.10,.95,true)),carrier=group(envelope);
    const inside=[0,1,2].map(j=>{const c=proteinCargo();c.scale.setScalar(.036);c.position.set(.034*Math.sin(j*2.1+i),.034*Math.cos(j*2.1+i),.02*j-.02);carrier.add(c);return c});
    carriers.add(carrier);
    // A coat of COPII proteins shapes the bud, then falls away.
    const coat=new Swarm(60,new T.IcosahedronGeometry(1,2),.08),seats=Array.from({length:60},(_,j)=>{
      const y=1-2*(j+.5)/60,a=j*2.39996,q=Math.sqrt(1-y*y);
      return vec(q*Math.cos(a),y,q*Math.sin(a));
    }),piece=vec();
    carrier.add(coat.mesh);
    e.animate(t=>{
      const f=at(t/period+i/3,1),grow=smooth(f/.24),merge=smooth((f-.80)/.17);
      carrier.position.copy(cis.getPoint(smooth((f-.16)/.70)));
      carrier.position.y+=.010*Math.sin(t*TAU/4+i*2);
      envelope.scale.setScalar(Math.max(1e-3,grow*(1-merge)));
      const dressed=smooth((f-.02)/.2);
      seats.forEach((d,j)=>{
        const leave=smooth((f-.27-.09*((j*.618)%1))/.15),size=.0165*grow*dressed*(1-leave);
        if(size>1e-4)coat.add(piece.copy(d).multiplyScalar(.107*grow+.10*leave),null,size,j%2?0xb08bff:0x8d74f0);
      });
      coat.flush();
      inside.forEach((c,j)=>{c.scale.setScalar(.036*grow*(1-smooth((f-.90)/.10))+1e-4);c.rotation.set(t*TAU/8,j,t*TAU/16)});
      if(f>.25&&f<.62)pinA.copy(carrier.position);
    });
  }
  // Cisternae mature from cis to trans, carrying the cargo along.
  const transit=new T.CatmullRomCurve3([vec(-.44,.10,.20),vec(-.27,.15,.29),vec(-.08,.04,.33),vec(.09,-.06,.31),vec(.24,-.05,.22)]);
  for(let i=0;i<9;i++) {
    const c=proteinCargo();
    e.root.add(c);
    e.animate(t=>{
      const f=at(t/period+i/9,1);
      c.position.copy(transit.getPoint(f));
      c.position.y+=.05*Math.sin(i*2.6);c.position.z+=.02*Math.sin(i*1.7);
      c.scale.setScalar(.034*smooth(Math.min(f,1-f)*9)+1e-4);
      c.rotation.set(t*TAU/8,i,t*TAU/16);
    });
  }
  // From the Golgi to the surface.
  const load=[0,1,2,3,4,5].map(j=>{const c=proteinCargo();e.root.add(c);return {c,spin:rand()*6,
    seat:vec(Math.sin(j*2.1)*.082,Math.cos(j*2.1)*.082,(j%3-1)*.035-.03),
    away:vec(.75+.5*rand(),(j-2.5)*.21+.12*rand(),.5*rand()-.25)}});
  const hold=group(),pinB=vec();
  e.part('secretion',hold,pinB,1.75,1,.60);
  const halo=motes([glow(vec(),.62,0xffc56a,.5)]);
  hold.add(halo);
  const route=new T.CatmullRomCurve3([vec(.24,-.05,.10),vec(.42,-.17,.12),vec(.68,-.15,.07),vec(wall.position.x-.27,-.06,.03)]);
  const middle=vec(),local=vec(),state={theta:0,gone:0,free:null};
  wall.updateMatrix();
  const back=wall.matrix.clone().invert(),mouth=vec(0,-R,0).applyMatrix4(wall.matrix);
  e.animate(t=>{
    const f=at(t/period+.18,1),grow=smooth(f/.16),fuse=smooth((f-.54)/.24);
    const wave=(x,z)=>.014*Math.sin(x*3.4+t*TAU/8)+.007*Math.sin(x*7-t*TAU/4+z*5);
    middle.copy(route.getPoint(smooth((f-.08)/.40)));
    // The vesicle settles against the sheet before the pore opens.
    middle.lerp(mouth,smooth((f-.42)/.10));
    if(f<.54) {
      local.copy(middle).applyMatrix4(back);
      Object.assign(state,{theta:0,gone:1,free:{x:local.x,y:local.y+wave(0,0)*smooth((f-.42)/.1),z:local.z,scale:Math.max(grow,1e-4)}});
    } else {
      const theta=Math.PI*(1-fuse);
      Object.assign(state,{theta,gone:smooth((f-.82)/.18),free:null});
      middle.set(0,R*Math.cos(theta),0).applyMatrix4(wall.matrix);
    }
    sheet.update([state],wave);
    load.forEach(({c,seat,away,spin},j)=>{
      const out=smooth((f-.58-j*.014)/.40);
      c.position.copy(middle).addScaledVector(seat,grow);
      c.position.lerp(vec(wall.position.x,-.06,.03).add(away),out);
      c.scale.setScalar(.044*grow*(1-smooth((f-.84)/.16))+1e-4);
      c.rotation.set(t*TAU/8+spin,spin,t*TAU/16);
    });
    halo.position.copy(middle);
    halo.material.uniforms.gain.value=.30*grow*(1-fuse)+1.5*Math.exp(-(((f-.57)/.035)**2));
    if(f<.70)pinB.copy(middle);
  });
  return e;
}
