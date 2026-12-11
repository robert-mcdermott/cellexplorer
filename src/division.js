import {T,TAU,vec,group,glow,motes,randomStream,direction,
  tube,ring,spheres,grid,mix,smooth,Exhibit,Batch} from './art.js';
import {shell} from './optics.js';
import {mitochondrialModel} from './cell.js';

export const stages=[
  [0,'Prophase','Chromatin condenses into duplicated chromosomes. The centrosomes move apart as the spindle begins to form.'],
  [.16,'Prometaphase','The nuclear envelope breaks down. Spindle microtubules attach to kinetochores on sister chromatids.'],
  [.34,'Metaphase','Duplicated chromosomes line up across the middle of the cell, each sister connected to an opposite pole.'],
  [.47,'Anaphase','Sister chromatids separate. They are now individual chromosomes moving toward opposite poles.'],
  [.65,'Telophase','New nuclear envelopes form around the two chromosome sets. Chromosomes begin to loosen again.'],
  [.78,'Cytokinesis','The actin and myosin ring tightens. A narrow bridge remains until the two daughter cells separate.'],
  [.94,'Daughter cells','Each daughter has a complete chromosome set. The view will return to another cell entering mitosis.'],
];
export function divisionState(f) {
  const ramp=(a,b)=>smooth((f-a)/(b-a));
  const furrow=ramp(.549,.922);
  const radius=mix(1,.794,furrow);
  const pole=mix(.432,.79,ramp(.025,.254))+.337*ramp(.49,.733);
  const separation=.794*furrow+.16*ramp(.92,.981);
  return {radius,pole,separation,furrow,neck:Math.sqrt(Math.max(0,radius*radius-separation*separation)),
    split:ramp(.47,.678),reform:ramp(.65,.794),envelope:1-ramp(.115,.218),align:ramp(.183,.353),
    stage:stages.filter(s=>s[0]<=f).at(-1)};
}

// Two joined hemispheres gradually change into two nearly spherical lobes.
// Positions coincide at the equator until the cleavage furrow closes.
function lobe(side) {
  const n=50,m=72;
  const geo=grid(n,m,(u,v)=>vec(u,Math.cos(TAU*v),Math.sin(TAU*v)));
  const model=shell(0,false,geo);
  const a=geo.attributes.position;
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,.5+side*.5*uv.getX(i));
  function update({radius,separation}) {
    const start=Math.acos(-Math.min(1,separation/radius));
    for(let i=0;i<=n;i++){
      const angle=start*(1-i/n);
      const x=side*(separation+Math.cos(angle)*radius);
      const r=radius*Math.sin(angle);
      for(let j=0;j<=m;j++){
        const theta=j/m*TAU;
        const wave=1+.019*Math.cos(5*theta+x*2)+.012*Math.sin(3*theta-x*7);
        a.setXYZ(i*(m+1)+j,x,wave*Math.cos(theta)*r,wave*Math.sin(theta)*r);
      }
    }
    a.needsUpdate=true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  return {model,update};
}
function nuclearVolume(side) {
  const rand=randomStream(229+side);
  const elements=[];
  for(let i=0;i<1750;i++){
    const p=direction(rand).multiplyScalar(Math.cbrt(rand())*.954);
    elements.push([p,.03+rand()*.054,.83,.21,.89,.57]);
  }
  const shellMesh=shell(1,true,new T.SphereGeometry(1,60,42));
  shellMesh.material.transparent=true;shellMesh.material.depthWrite=false;
  const dust=motes(elements,false);
  return {node:group(shellMesh,dust),shellMesh,dust};
}
export function divisionScene(){
  const e=new Exhibit('division',38);
  e.radius=1.37;
  const rand=randomStream(171);
  const lobes=[lobe(-1),lobe(1)];
  const cell=group(...lobes.map(l=>l.model));
  const cellPin=vec();
  e.part('dividingMembrane',cell,cellPin,1.11,-1,-.08);
  const belt=ring(1,.015,0x7ff9bf);
  belt.rotation.y=Math.PI/2;
  e.part('cleavage',belt,vec(0,-1,0),1.27,-1,.13);
  e.parts.at(-1).show=()=>belt.visible;
  const envelope=nuclearVolume(0);
  e.root.add(envelope.node);
  envelope.node.scale.setScalar(.54);
  const nuclei=group(),newNuclei=[nuclearVolume(-1),nuclearVolume(1)];
  nuclei.add(...newNuclei.map(d=>d.node));
  const newPin=vec();
  e.part('daughter',nuclei,newPin,1.45,1,-.2);
  e.parts.at(-1).show=()=>nuclei.visible;
  const poles=group();
  const spindles=new Batch(580,true);
  const spun=group(spindles.mesh);
  const kinetochores=new Batch(36);
  const chrom=group(kinetochores.mesh);
  const chromPin=vec(),tubulePin=vec(),polePin=vec();
  e.part('chromosomes',chrom,chromPin,1.52,1,-.48);
  e.parts.at(-1).show=()=>chrom.visible;
  e.part('spindle',spun,tubulePin,1.41,-1,.58);
  e.parts.at(-1).show=()=>spun.visible;
  e.part('poles',poles,polePin,1.38,1,.15);
  e.parts.at(-1).show=()=>poles.visible;
  for(const side of [-1,1]){
    const dots=Array.from({length:30},()=>[direction(rand).multiplyScalar(.052*rand()),.019,0xffd057]);
    const pole=group(spheres(dots,7),motes([glow(vec(),.44,0xffbd35,.96)]));
    poles.add(pole);
    const cyt=[];
    for(let i=0;i<3300;i++){
      const p=direction(rand).multiplyScalar(.55+.391*rand());
      p.x=Math.abs(p.x)*side;
      cyt.push([p,.004+rand()**3*.019,.069,.45,.88,.56]);
    }
    const cloud=motes(cyt,false);
    e.root.add(cloud);
    const initial=cyt.map(([p])=>{
      const r=p.length();
      return {r,angle:Math.acos(Math.abs(p.x)/r),theta:Math.atan2(p.z,p.y)};
    });
    const position=cloud.geometry.attributes.position;
    e.animate((t,f)=>{
      const {radius,separation}=divisionState(f);
      const spread=1+Math.min(1,separation/radius);
      for(let j=0;j<position.count;j++){
        const {r,angle,theta}=initial[j];
        const cos=1-(1-Math.cos(angle))*spread;
        const x=Math.max(0,separation+radius*r*cos);
        const radial=radius*r*Math.sqrt(Math.max(0,1-cos*cos));
        position.setXYZ(j,x*side,radial*Math.cos(theta),radial*Math.sin(theta));
      }
      position.needsUpdate=true;
    });
    for(let j=0;j<3;j++){
      const mito=mitochondrialModel(j+4);
      mito.scale.setScalar(.141);
      e.root.add(mito);
      e.animate((t,f)=>{
        const {separation}=divisionState(f);
        mito.position.set(side*([.27,.54,.3][j]+separation*(j===1?.92:.53)),[.714,.376,-.69][j]-[.154,.225,-.15][j]*separation,.21);
        mito.rotation.set(t*.14,0,j===1?-.7*side:.25*side);
      });
    }
  }
  const colors=[0xff62a6,0xc684ff,0x9f77ff,0xff659d,0xb67cff,0xf093ff];
  const sisters=[];
  for(let i=0;i<6;i++){
    const p=vec((rand()-.5)*.53,(i-2.5)*.123,(rand()-.5)*.35);
    for(const side of [-1,1]){
      const shape=group();
      for(const arm of [-1,1]){
        const line=[vec(),vec(.02*side,.039*arm,0),vec(.056*side,.095*arm,.016)];
        shape.add(tube(line,.029,colors[i],10));
        shape.add(spheres([[line[2],.029,colors[i]]],7));
      }
      chrom.add(shape);
      sisters.push({shape,p,i,side});
    }
  }
  e.animate((t,f)=>{
    const state=divisionState(f);
    const {align,radius,pole,separation,reform,split,neck,furrow}=state;
    cellPin.set(-separation-radius*.714,radius*.687,0);
    lobes.forEach(l=>l.update(state));
    belt.visible=f>.585&&neck>.02;
    belt.scale.set(neck*1.006,neck*1.006,1);
    envelope.node.visible=state.envelope>.005;
    envelope.shellMesh.material.uniforms.opacity.value=state.envelope*.65;
    envelope.dust.visible=f<.064;
    nuclei.visible=reform>.005;
    newNuclei.forEach(({node,shellMesh,dust},i)=>{
      node.position.x=(i?1:-1)*mix(.726,.943,smooth((f-.742)/.245));
      node.scale.setScalar(.373+.057*(1-reform));
      shellMesh.material.uniforms.opacity.value=reform*.71;
      dust.visible=reform>.68;
    });
    newPin.copy(newNuclei[1].node.position);
    poles.visible=f<.835;
    chrom.visible=f<.718;
    spun.visible=f>.146&&f<.735;
    poles.children.forEach((p,i)=>{
      const side=i?1:-1;
      p.position.set(side*pole,(1-smooth(f/.246))*.494,0);
    });
    polePin.copy(poles.children[1].position);
    sisters.forEach(({shape,p,i,side})=>{
      const y=(i-2.5)*.208*(1-split*.54);
      shape.position.set(mix(p.x,0,align)+side*(.019+.686*split),mix(p.y,y,align),p.z*(1+.17*split));
      shape.rotation.z=(1-align)*.71*Math.sin(923*i)+Math.PI*split;
      shape.scale.setScalar((.61+.39*smooth(f/.116))*(i%2?.85:.73)*(1-.65*reform));
      if(i===4&&side===1)chromPin.copy(shape.position);
      const target=shape.position.clone().add(vec(side*.024,0,0));
      kinetochores.add(target,.021,0xffdc87);
      const a=poles.children[side===1?1:0].position;
      const attachment=smooth((f-.147-i*.017)/.115)*(1-smooth((f-.629)/.109));
      for(let k=0;k<3;k++){
        let previous=a;
        for(let j=1;j<=11;j++){
          const u=j/11*attachment;
          const b=a.clone().lerp(target,u);
          b.y+=Math.sin(Math.PI*u)*(.07*y+.024*(k-1));
          b.z+=.054*Math.sin(u*Math.PI)*(k-1);
          if(attachment>.001)spindles.add(previous,.0047,0x5beae0,b);
          if(side===-1&&j===6&&i===1)tubulePin.copy(b);
          previous=b;
        }
      }
    });
    kinetochores.flush();spindles.flush();
  });
  return e;
}
