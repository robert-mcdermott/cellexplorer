// Repeated events at molecular and organelle scales. The three scenes have
// independent clocks because the real processes have very different rates.
// Lengths are in angstroms unless a scene says otherwise.
import {T,TAU,vec,group,glow,motes,randomStream,direction,bead,lump,cluster,
  tube,smooth,clamp,mix,Exhibit} from './art.js';
import {complex,protein,beads,guides} from './protein.js';
import {molecularStage,place} from './genetics.js';
import {nucleotide} from './metabolism.js';
import {crowd,Cord,Swarm} from './strand.js';
import {liposome,Sheet,Sac} from './membrane.js';

const at=(i,n)=>((i%n)+n)%n;
const pulse=(x,center,width)=>Math.exp(-(((x-center)/width)**2));
const X=vec(1,0,0);

export function motorScene() {
  const e=new Exhibit('motor',12);
  e.radius=1.37;e.mood=[.004,.085,.24];
  const scale=246,stage=molecularStage(e,scale);
  stage.position.set(0,-.05,0);
  stage.rotation.set(.10,-.20,.035);
  // Each step covers one tubulin dimer. The view follows the motor, so the
  // track slides back at an even pace while the heads take turns.
  const dimer=82,pace=1.5,speed=dimer/pace;
  crowd(e,scale,[{names:['alphaTubulin','betaTubulin'],colors:[0x2f62a0,0x3a80a8],weight:3},{names:['ubiquitin'],colors:[0x6a4c9a],weight:2},
    {names:['large','small'],colors:[0x46509a,0x2d6c94],weight:1}],{seed:83,count:96,near:-1.7,travel:{length:dimer*8/scale,speed:speed/scale}});

  // Thirteen protofilaments, each set back from its neighbor by a little over
  // nine angstroms, wind into the lattice found in cells.
  const tubulin=complex(['alphaTubulin','betaTubulin'],1.7);
  const lattice=(mesh,n,low)=>{
    const o=new T.Object3D(),c=new T.Color();
    let q=0;
    for(let k=0;k<13;k++)for(let i=0;i<n;i++) {
      const a=k*TAU/13;
      o.position.set((i+low)*dimer-k*9.23,112*Math.cos(a),112*Math.sin(a));
      o.quaternion.setFromAxisAngle(X,a);
      o.updateMatrix();mesh.setMatrixAt(q,o.matrix);
      mesh.setColorAt(q++,c.setScalar(.92+.10*Math.sin(k*2.4+i*0)));
    }
    mesh.frustumCulled=false;
  };
  const filament=(n,low,colors,opts)=>group(...['alphaTubulin','betaTubulin'].map((name,i)=>{
    const m=new T.InstancedMesh(tubulin[name],protein(tubulin[name],colors[i],opts).material,13*n);
    lattice(m,n,low);
    return m;
  }));
  const roll=.42,floor=-238,out=vec(0,Math.cos(roll),Math.sin(roll)),tilt=new T.Quaternion().setFromAxisAngle(X,roll);
  const track=group(),rail=filament(37,-18,[0x2f7fe0,0x4cc3ec]);
  track.add(rail);track.position.y=floor;track.rotation.x=roll;
  place(stage,e,'track',track,vec(-290,122,20),1.45,-1,.06);
  // A second microtubule crosses the background.
  const distant=filament(50,-26,[0x27548f,0x3377a0],{fog:1,gloss:.15});
  const away=group(distant);
  away.position.set(200,330,-1050);away.rotation.set(.3,.16,.34);
  away.traverse(o=>o.userData.scenery=true);
  stage.add(away);

  const shape=complex(['kinesin']).kinesin,feet=[protein(shape,0xff9d2e,{emission:.09}),protein(shape,0xffce5a,{emission:.09})];
  const heads=group(...feet),origin=vec();
  place(stage,e,'kinesin',heads,origin,2.3,1,.10);
  const fuel=feet.map(()=>({atp:nucleotide(3),adp:nucleotide(2),pi:bead(2.6,0xffe27a,.5,10)}));
  for(const f of fuel)heads.add(f.atp,f.adp,f.pi);
  const flash=motes([glow(vec(),52,0xffc24a,.8)]);
  heads.add(flash);

  // Neck linkers join a coiled coil that reaches up to the cargo.
  const stalk=group(),bond=vec(),coil=[new Cord(40,0xffa84f),new Cord(40,0xffcf78)],necks=[new Cord(6,0xffb85a),new Cord(6,0xffd27a)];
  stalk.add(...coil.map(c=>c.mesh),...necks.map(c=>c.mesh));
  const adapter=group(lump(cluster(5,7,17,[1.4,.8,1]),13,0xe0566f),lump(cluster(8,6,13),12,0xf08a58).translateX(23).translateY(-9));
  stalk.add(adapter);
  place(stage,e,'linker',stalk,bond,2.0,-1,-.14);

  // The vesicle is forty nanometers across, about the size of the carriers
  // that kinesin moves along the axon of a neuron.
  const R=186,cut={normal:vec(.25,.10,.96).normalize(),at:R*.54},cargo=group();
  cargo.add(liposome({R,step:12.2,size:6.4,half:19,cut,colors:[0xa07cff,0x8b6cf2,0xb79aff]}));
  const rand=randomStream(91),inside=[];
  for(let i=0;i<170;i++) {
    const p=direction(rand).multiplyScalar(Math.cbrt(rand())*138);
    inside.push(glow(p,11+rand()*8,[0xffd76a,0xff9a5c][i%2],.95));
  }
  cargo.add(motes(inside,true,5));
  for(let i=0;i<13;i++) {
    const d=direction(rand);
    if(d.dot(cut.normal)>.42)continue;
    const spike=lump([vec(0,-20,0),vec(0,-4,2),vec(0,12,-2),...cluster(i+3,4,12).map(p=>p.add(vec(0,34,0)))],12,[0x5fd6e8,0xff8fc0,0x74e0a6][i%3]);
    spike.position.copy(d).multiplyScalar(R);
    spike.quaternion.setFromUnitVectors(vec(0,1,0),d);
    cargo.add(spike);
  }
  place(stage,e,'cargo',cargo,vec(110,90,120),1.35,1,-.12);

  const join=vec(),p0=vec(),p1=vec(),p2=vec(),line=[[],[]],hinge=vec(),swing=new T.Quaternion(),Y=vec(0,0,1);
  e.animate(t=>{
    const step=t/pace,i=Math.floor(step),u=step-i;
    rail.position.x=-at((step-.5)*dimer,dimer);
    distant.position.x=-at(t*speed,dimer);
    const go=smooth((u-.30)/.46);
    for(let k=0;k<2;k++) {
      const moving=at(i,2)===k,foot=feet[k];
      const base=moving?mix(i-1,i+1,go):i;
      // The free head lifts, swings around its partner and searches briefly
      // before it binds.
      const lift=moving?Math.sin(Math.PI*go):0,shake=moving?lift*3:0;
      foot.position.set((base-step+.5)*dimer,floor,0).addScaledVector(out,112+34*lift);
      foot.position.z+=(k?1:-1)*36*lift;
      foot.position.x+=shake*Math.sin(t*TAU*3);foot.position.y+=shake*Math.cos(t*TAU*4);
      swing.setFromAxisAngle(Y,moving?-.75*Math.sin(Math.PI*go):0);
      foot.quaternion.copy(swing).multiply(tilt);
      // ATP binds the leading head and starts the swing. Its products leave
      // after the partner has landed ahead.
      const {atp,adp,pi}=fuel[k],slot=vec(-9,41,13);
      const pocket=slot.applyQuaternion(foot.quaternion).add(foot.position);
      const arrive=moving?1:smooth(u/.24),far=vec(84,66,120);
      atp.position.copy(pocket).addScaledVector(far,1-arrive);
      atp.rotation.set(t*TAU/3,1-arrive,.4);
      const bound=moving?1-smooth((u-.02)/.10):smooth(u/.08);
      atp.scale.setScalar(Math.max(1e-4,bound));
      const spent=moving?smooth((u-.02)/.10):0,leave=smooth((u-.12)/.34),gone=smooth((u-.62)/.34);
      pi.position.copy(pocket).addScaledVector(vec(-46,60,90),leave);
      pi.scale.setScalar(Math.max(1e-4,spent*(1-smooth((leave-.7)/.3))));
      adp.position.copy(pocket).addScaledVector(vec(-30,86,100),gone);
      adp.scale.setScalar(Math.max(1e-4,spent*(1-smooth((gone-.72)/.28))));
      foot.material.uniforms.emission.value=.09+(moving?0:.34*pulse(u,.26,.07));
      if(!moving)flash.position.copy(pocket);
    }
    flash.material.uniforms.gain.value=1.3*pulse(u,.26,.08);
    origin.lerpVectors(feet[0].position,feet[1].position,.5).addScaledVector(out,42);

    const beat=t*TAU/pace,slow=t*TAU/12;
    join.lerpVectors(feet[0].position,feet[1].position,.5).addScaledVector(out,66);
    join.x=join.x*.45+3*Math.sin(beat);
    hinge.set(-26+12*Math.sin(slow)+5*Math.sin(beat-.9),46+3*Math.sin(beat+.4),2+8*Math.cos(slow));
    cargo.position.set(-20+16*Math.sin(slow+.5)+3*Math.sin(beat-1.2),hinge.y+R+30,-12+9*Math.sin(slow*2));
    cargo.rotation.set(.05*Math.sin(slow*2),.09*Math.sin(slow),.06*Math.sin(slow+1.3)+.012*Math.sin(beat));
    adapter.position.copy(hinge).add(vec(0,7,2));
    p0.copy(join);p2.copy(hinge);p1.set(join.x+34,(join.y+hinge.y)/2+6,(join.z+hinge.z)/2+10);
    line[0].length=line[1].length=0;
    for(let q=0;q<=34;q++) {
      const f=q/34,g=1-f,a=f*8.2+.5,r=5.4*smooth(q/3);
      const c=vec().addScaledVector(p0,g*g).addScaledVector(p1,2*f*g).addScaledVector(p2,f*f);
      line[0].push(c.clone().add(vec(Math.cos(a)*r,0,Math.sin(a)*r)));
      line[1].push(c.add(vec(-Math.cos(a)*r,0,-Math.sin(a)*r)));
    }
    coil.forEach((c,k)=>c.set(line[k],4.5));
    bond.copy(p1).lerp(p2,.3);
    necks.forEach((c,k)=>{
      const from=vec(26,44,-9).applyQuaternion(feet[k].quaternion).add(feet[k].position);
      const mid=from.clone().lerp(join,.5).addScaledVector(out,7);
      c.set([from,from.clone().lerp(mid,.6),mid,mid.clone().lerp(join,.6),join.clone()],3.1);
    });
  });
  return e;
}

export function breakdownScene(){
  const e=new Exhibit('breakdown',12);
  e.radius=1.37;e.mood=[.075,.045,.25];
  const scale=126,stage=molecularStage(e,scale);
  stage.position.set(.62,.13,0);stage.rotation.set(.13,.20,0);
  crowd(e,scale,[{names:['alphaNear','betaNear','betaFar','alphaFar'],colors:[0x4b4a9a,0x7a4c9e],weight:1},{names:['ubiquitin'],colors:[0xa07a44],weight:5},
    {names:['clamp'],colors:[0x3f5c98],weight:3}],{seed:101,count:40,near:-2.2});
  // The near side of the barrel is cut away along its measured channel.
  const names=['alphaNear','betaNear','betaFar','alphaFar'],section={value:new T.Vector4(0,.10,.995,7)};
  const rings=complex([...names,'unfoldase','lid']);
  const core=group(...names.map((n,i)=>protein(rings[n],[0x6f7df0,0xc26cf0,0xd884f0,0x7f8cf4][i],{cut:section})));
  place(stage,e,'core',core,vec(4,48,-8),1.6,1,-.62);
  const motor=protein(rings.unfoldase,0x35cdbb,{cut:{value:new T.Vector4(0,.12,.99,10)}});
  const lid=protein(rings.lid,0x2f8fae,{cut:{value:new T.Vector4(0,.10,.995,30)}}),cap=group(motor,lid);
  place(stage,e,'cap',cap,vec(-150,96,-20),1.75,-1,-.38);

  // Path of the chain through the pore, the gate and the cutting chamber.
  const pore=[[-214,14,2],[-180,14,0],[-152,15,-5],[-136,13,-6],[-120,10,-5],[-104,8,-8],[-88,7,-7],[-72,5,-3],[-52,2,0],[-28,1,0],[0,0,1],[34,1,2],[60,2,-1],[92,2,0]].map(p=>vec(...p));
  const along=(x,o)=>{
    let k=1;
    while(k<pore.length-1&&pore[k].x<x)k++;
    const a=pore[k-1],b=pore[k];
    return o.lerpVectors(a,b,(x-a.x)/(b.x-a.x));
  };
  // A folded protein with a loose end. The fold is a measured one, used here
  // as an example of a marked protein.
  const trace=beads('cytochromeC'),tail=28,count=tail+trace.length/3,rise=3.3,entry=-206,cutAt=2;
  const center=vec();
  for(let i=0;i<trace.length;i+=3)center.add(vec(trace[i],trace[i+1],trace[i+2]));
  center.multiplyScalar(3/trace.length);
  const fold=[];
  const first=vec(trace[0],trace[1],trace[2]).sub(center);
  for(let i=0;i<count;i++) {
    if(i>=tail){const q=(i-tail)*3;fold.push(vec(trace[q],trace[q+1],trace[q+2]).sub(center));continue}
    const f=1-i/tail;
    fold.push(first.clone().add(vec(34*f,(16*Math.sin(i*.55)-6)*f,18*Math.cos(i*.43)*f)));
  }
  const pink=[0xff5fa2,0xff8a7a],shift=vec(),spotAt=vec(),mark=vec(),tagPin=vec(),exitPin=vec(150,0,0);
  const chains=[0,1].map(()=>new Cord(count,0xff6fa8,{emission:.16})),residues=new Swarm(count*2,new T.IcosahedronGeometry(1,2),.14);
  place(stage,e,'unfolding',group(...chains.map(c=>c.mesh),residues.mesh),mark,1.7,-1,.36);
  const tags=group(),chain=complex(['ubiquitin']).ubiquitin;
  const tagSets=[0,1].map(()=>{
    const set=group(...[0,1,2,3].map(i=>protein(chain,[0xffb545,0xffcf6a][i%2],{emission:.08}))),link=new Cord(14,0xffd98a);
    set.add(link.mesh);tags.add(set);
    return {set,link};
  });
  place(stage,e,'ubiquitin',tags,tagPin,1.8,-1,-.12);
  const bits=new Swarm(count*2,new T.IcosahedronGeometry(1,2),.24);
  place(stage,e,'peptides',group(bits.mesh),exitPin,1.55,1,.34);

  const during={};
  for(const key of ['ubiquitin','unfolding','peptides']) {
    during[key]=true;
    e.parts.find(p=>p.key===key).show=()=>during[key];
  }
  const cutters=[vec(-13,22,-20),vec(13,-22,-18),vec(-13,-20,-22),vec(13,20,-20)],sparks=cutters.map(p=>{
    const m=motes([glow(p,46,0xff9ad0,.7)]);
    core.add(m);
    return m;
  });
  // Peptides leave one after another and tumble away.
  const size=9,pieces=Math.ceil(count/size),ways=Array.from({length:pieces},(_,k)=>{
    const r=randomStream(400+k*7),a=r()*TAU;
    return {to:vec(250+r()*150,Math.cos(a)*(70+r()*90),Math.sin(a)*90+30),axis:direction(r),spin:3+r()*3};
  });
  const speed=58,start=4.6,q=new T.Quaternion(),knot=vec(),seat=vec(-252,16,8),dock=vec(-205,104,18);
  e.animate(t=>{
    const loop=e.duration,s0=at(t,loop);
    for(const k in during)during[k]=false;
    let hum=0;
    for(let c=0;c<2;c++) {
      const s=s0+c*loop,line=[],drawn=chains[c];
      // Arrive, dock by the ubiquitin chain, then feed the loose end inside.
      const near=smooth(s/3.1),settle=smooth((s-2.4)/1.8);
      const pull=Math.max(0,s-start+1.2)**2/(2.4)*(s<start?1:0)+(s>=start?.6+(s-start):0);
      const fed=(pull+.045*Math.sin(s*TAU*2)*smooth((s-start)/.6))*speed;
      shift.copy(seat).add(vec(-430*(1-near)-14*(1-settle),120*(1-near)+20*(1-settle),70*(1-near)));
      shift.y+=3*Math.sin(s*2.1)*(1-settle*.6);
      q.setFromAxisAngle(vec(.3,1,.2).normalize(),(1-near)*2.4+.10*Math.sin(s*1.3));
      const shrink=clamp(fed/(count*rise));
      for(let i=0;i<count;i++) {
        const x=entry+fed-i*rise;
        if(x>cutAt)continue;
        knot.copy(fold[i]).applyQuaternion(q).multiplyScalar(1-.12*shrink).add(shift);
        const ready=smooth((x-entry+46)/44)*smooth(fed/20);
        along(Math.max(x,entry-60),spotAt);
        spotAt.y+=1.6*Math.sin(i*1.75);spotAt.z+=1.6*Math.cos(i*1.75);
        const p=knot.clone().lerp(spotAt,ready);
        line.push(p);
        residues.add(p,null,3.3,pink[Math.floor(i/size)%2]);
      }
      drawn.set(line,2.2);
      if(line.length>1&&s<13.6) {
        during.unfolding=true;
        if(c===(s0>3?0:1))mark.copy(line[Math.min(line.length-1,Math.floor(line.length*.5))]);
      }
      // Rpn11 removes the whole ubiquitin chain as unfolding begins.
      const {set,link}=tagSets[c],release=smooth((s-start-.5)/4.6),freed=s>start+.5;
      const visible=s<start+5;
      set.visible=visible;
      if(visible) {
        const root=fold[tail+58].clone().applyQuaternion(q).add(shift),pts=[root];
        set.children.slice(0,4).forEach((u,i)=>{
          const f=(i+1)/4,flexed=.10*Math.sin(s*1.7+i*1.3);
          const loose=root.clone().add(vec(-18+20*i,40+34*i,22+10*Math.sin(i*2)));
          const held=vec(mix(-246,-150,f),mix(62,118,Math.sin(f*2.0)),44-14*f);
          u.position.lerpVectors(loose,held,settle);
          u.position.add(vec(-210*release-30*release*i,150*release+26*i*release,90*release));
          u.rotation.set(i*1.3+flexed+release*2,i*.9+flexed+release*1.4,i*.7);
          const fade=1-smooth((release-.74)/.26);
          u.scale.setScalar(Math.max(1e-4,fade));
          pts.push(u.position.clone());
        });
        if(freed)pts.shift();
        link.set(pts,release>.74?Math.max(.01,2.1*(1-smooth((release-.74)/.26))):2.1);
        if(s<start+4){during.ubiquitin=true;tagPin.copy(set.children[2].position).add(vec(0,14,8))}
      }
      // Cut pieces drift through the far gate.
      for(let k=0;k<pieces;k++) {
        const mid=entry+fed-(k+.5)*size*rise-cutAt,age=(mid-size*rise*.5)/speed;
        if(age<=-.3)continue;
        const {to,axis,spin}=ways[k],leave=smooth((age-.9)/4.2),fade=1-smooth((age-3.2)/1.9);
        if(fade<=0)continue;
        if(age>1.1&&age<3){during.peptides=true}
        for(let i=k*size;i<Math.min(count,(k+1)*size);i++) {
          const x=entry+fed-i*rise;
          if(x<=cutAt)continue;
          const j=i-(k+.5)*size;
          along(Math.min(130,cutAt+Math.max(0,mid)*.9-j*rise*.92),spotAt);
          knot.set(-j*rise*.75,2.6*Math.sin(i*1.5),2.6*Math.cos(i*1.5)).applyAxisAngle(axis,spin*leave*2);
          knot.addScaledVector(to,leave).add(vec(90*(1-leave),0,0));
          spotAt.lerp(knot,smooth((age-.75)/1.0));
          bits.add(spotAt,null,3.5*fade,pink[k%2]);
          if(j===.5&&age>1.4&&age<1.8)exitPin.copy(spotAt);
        }
      }
      hum+=smooth((s-start)/.8)*(1-smooth((s-start-10.4)/1));
    }
    residues.flush();bits.flush();
    hum=clamp(hum);
    // Six ATPase subunits fire in turn and grip the chain hand over hand.
    motor.rotation.x=.022*Math.sin(t*TAU*1.5)*hum;
    motor.position.x=1.6*Math.sin(t*TAU*1.5+1)*hum;
    motor.material.uniforms.emission.value=.05+.09*hum*(.5+.5*Math.sin(t*TAU*1.5));
    sparks.forEach((m,i)=>{m.material.uniforms.gain.value=hum*(.12+.9*pulse(at(t*1.5+i*.25,1),.5,.12))});
  });
  return e;
}

// Receptor-mediated uptake of LDL. The coat, receptor and membrane share one
// scale, about 80 nanometers per unit. The compartments are small examples.
export function uptakeScene(){
  const e=new Exhibit('uptake',20);
  e.radius=1.37;e.nm=80;e.wide=2.62;e.mood=[.0,.105,.20];
  const A=1/800,R=.244,level=.78,siteA=-1.16,siteB=.92;
  crowd(e,900,[{names:['large','largeRNA','small','smallRNA'],colors:[0x46569c,0x39478c,0x2d7896,0x28648a],weight:3},{names:['alphaNear','betaNear','betaFar','alphaFar'],colors:[0x4a4690,0x64448e]}],{seed:131,count:60,near:-1.7});
  const blue=[0x3fb6d8,0x3f8fd0,0x54cfe0];
  const sheet=new Sheet({x:[-5.6,5.6],z:[-.80,.03],step:.034,size:.0158,half:.0245,R,sites:[siteA,siteB],colors:blue});
  const skin=group(sheet.mesh);
  skin.position.y=level;
  e.part('pit',skin,vec(siteA-.42,.02,0),1.5,-1,-.10);

  const endosome=vec(.36,-.40,-.02),lysosome=vec(1.98,-.34,-.04);
  const early=new Sac({R:.60,r:R,step:.034,size:.0158,half:.0245,cut:.05,colors:[0x3aa0f0,0x4f7ff0,0x58c0f4],seed:21});
  const late=new Sac({R:.62,r:R,step:.034,size:.0158,half:.0245,cut:.05,colors:[0x7fd84a,0x59c46a,0xb0e85a],seed:37});
  const sorting=group(early.mesh),digestion=group(late.mesh);
  sorting.position.copy(endosome);digestion.position.copy(lysosome);
  e.part('sorting',sorting,vec(-.10,-.52,.02),1.6,-1,.30);
  e.part('digestion',digestion,vec(.12,.54,0),1.6,1,-.44);
  const rand=randomStream(311);
  // Acid collects inside. Enzymes wait in the lysosome.
  const acid=(n,r,color)=>motes(Array.from({length:n},()=>glow(direction(rand).multiplyScalar(r*Math.cbrt(rand())),.020+rand()*.016,color,.55)),true,.03);
  sorting.add(acid(60,.46,0xffc36a));digestion.add(acid(170,.50,0xd9ff6a));
  const enzymes=Array.from({length:26},(_,i)=>{
    const p=direction(rand).multiplyScalar(.17+.27*rand());p.z=-Math.abs(p.z)*.8;
    const m=lump(cluster(i%5+60,5,.016),.014,[0x4fe0a0,0xe8d44f,0x48c8c0][i%3]);
    m.position.copy(p);digestion.add(m);
    return {m,p,k:rand()*TAU};
  });

  // LDL: a core of cholesterol esters, a skin of lipids and one long protein.
  const particle=()=>{
    const r=.128,g=group(),dots=new Swarm(420,new T.IcosahedronGeometry(1,1),.10);
    for(let i=0;i<420;i++) {
      const y=1-2*(i+.5)/420,q=Math.sqrt(1-y*y),a=i*2.39996;
      dots.add(vec(q*Math.cos(a),y,q*Math.sin(a)).multiplyScalar(r),null,.0125,[0xffd27a,0xffb95a,0xffe2a0][i%3]);
    }
    dots.flush();
    const belt=Array.from({length:44},(_,i)=>{
      const a=i/44*TAU*1.9,y=.46*Math.sin(a*.53+.7)+.10*Math.sin(a*5),q=Math.sqrt(1-y*y);
      return vec(q*Math.cos(a),y,q*Math.sin(a)).multiplyScalar(r+.008);
    });
    g.add(dots.mesh,tube(belt,.0155,0xff6a3c,120));
    g.add(motes([glow(vec(),.46,0xffa040,.34)]));
    return g;
  };
  const cargo=particle(),cargoPin=vec();
  const load=group(cargo);
  e.root.add(load);
  // Other particles circulate outside.
  for(let i=0;i<5;i++) {
    const p=particle(),home=vec([-.62,.10,.86,1.85,2.72][i],1.24+.17*(i%2),[-.7,-.35,-.8,-.4,-.65][i]);
    e.root.add(p);
    e.animate(t=>{
      const a=t*TAU/20;
      p.position.copy(home).add(vec(.10*Math.sin(a+i*2),.06*Math.sin(2*a+i),.06*Math.cos(a+i)));
      p.rotation.set(a+i,a*2,i);
    });
  }

  // LDL receptors ride in the membrane and hold the particle.
  const shape=complex(['receptor']).receptor,bases=[[.9,-2.75],[.95,-1.55],[.85,-.35],[1.65,-2.2],[1.70,-.95]];
  const receptors=bases.map(([polar,turn],i)=>{
    const g=group(protein(shape,[0xd98cff,0xc77af5][i%2],{emission:.08})),stem=tube([vec(0,.004,0),vec(0,-.026,0),vec(0,-.060,0)],.0075,0xb981ff,6);
    g.children[0].scale.setScalar(A);
    g.children[0].position.y=65*A;
    g.add(stem);
    return {g,polar,turn};
  });
  const receptorPin=vec(),seatOf=i=>vec(...[[-.80,-.45,-.35],[-.15,-.92,-.30],[.55,-.62,-.55],[.86,.12,-.45],[-.35,.45,-.80]][i]).normalize();
  e.part('receptor',group(...receptors.map(r=>r.g)),receptorPin,2.0,1,-.12);

  // Thirty-six clathrin triskelia close into a cage. Each leg is measured.
  const legs=Array.from({length:9},(_,i)=>'clathrin'+i),coat=group(),surfaces=complex(legs,1.1);
  const symmetry=guides.clathrinSymmetry.map(m=>new T.Matrix4().set(...m,0,0,0,1));
  const cages=legs.map((n,i)=>{
    const m=new T.InstancedMesh(surfaces[n],protein(surfaces[n],[0xffc84f,0xffa63f,0xffdc78][Math.floor(i/3)],{emission:.13}).material,12);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;
    coat.add(m);
    return m;
  });
  const hubs=[0,1,2].map(j=>{
    const c=vec();
    for(let k=0;k<3;k++){const b=beads('clathrin'+(j*3+k));c.add(vec(b.at(-3),b.at(-2),b.at(-1)))}
    return symmetry.map(m=>c.clone().divideScalar(3).applyMatrix4(m).normalize());
  });
  const turnCage=new T.Quaternion().setFromEuler(new T.Euler(.42,.35,.2));
  hubs.flat().forEach(h=>h.applyQuaternion(turnCage));
  e.root.add(coat);
  coat.userData.key='pit';
  // Adaptor proteins sit between the coat and the membrane.
  const adaptors=new Swarm(70,new T.IcosahedronGeometry(1,2),.08);
  coat.add(adaptors.mesh);
  const pinch=new Swarm(40,new T.IcosahedronGeometry(1,2),.12);
  coat.add(pinch.mesh);
  const cage=new T.Matrix4(),local=new T.Matrix4(),lift=new T.Vector3(),q=new T.Quaternion();
  const bloom=motes([glow(vec(),.9,0x9fe8ff,.5)]);
  e.root.add(bloom);

  // Digested cargo leaves the lysosome as small molecules.
  const crumbs=Array.from({length:54},(_,i)=>({d:direction(rand),k:rand(),c:[0xffd76a,0xff9a5c,0xfff0b8][i%3],a:rand()*TAU}));
  const products=new Swarm(54,new T.IcosahedronGeometry(1,2),.45);
  e.root.add(products.mesh);

  const siteOut={},axisIn=vec(-1,.05,0).normalize(),axisUp=vec(siteB-endosome.x,level-R-endosome.y-.02,0).normalize(),axisOn=vec(1,.03,0).normalize(),axisLate=vec(-1,.03,0).normalize();
  const dock=(sac,home,axis)=>home.clone().addScaledVector(axis,sac.size+R);
  const intoEarly=dock(early,endosome,axisIn),upEarly=dock(early,endosome,axisUp),onEarly=dock(early,endosome,axisOn),intoLate=dock(late,lysosome,axisLate);
  const inward=new T.CatmullRomCurve3([vec(siteA,level-R,0),vec(siteA+.02,level-R-.30,.02),vec(siteA+.22,.02,.04),intoEarly.clone()]);
  const upward=new T.CatmullRomCurve3([upEarly.clone(),upEarly.clone().lerp(vec(siteB,level-R,0),.5).add(vec(.05,0,.02)),vec(siteB,level-R,0)]);
  const relative=(p,c)=>p.clone().sub(c),above=vec(0,1,0),towards=vec(),offAxis=vec();
  e.animate((_,f)=>{
    const t=f*e.duration,a=t*TAU/20;
    const wave=(x,z)=>.014*Math.sin(x*2.2+a*2)+.008*Math.sin(x*4.7-a*3+z*4);
    // Timeline: pit, scission, uncoating, delivery, sorting and return.
    const grow=smooth((t-.9)/4.6),close=smooth((t-5.3)/.9);
    const theta=Math.PI*(.86*grow+.14*close),free=t>=6.2;
    const travel=smooth((t-6.4)/2.6),landed=t>=9.05,merge=smooth((t-9.3)/1.5);
    const bud=smooth((t-10.8)/1.7),lifted=t>=12.5,rise=smooth((t-12.5)/1.7),arrived=t>=14.25,open=smooth((t-14.5)/1.6);
    const bud2=smooth((t-11.4)/1.7),off=t>=13.1,hop=smooth((t-13.1)/.9),reached=t>=14.05,merge2=smooth((t-14.3)/1.5);
    const rest=smooth((t-16.4)/3.4),swap=x=>smooth((t-x)/.35);

    // A vesicle changes hands while it touches its target. Both membranes
    // hold the same place for a moment, so the lipids mix.
    const vesicle=inward.getPoint(travel),carrier=upward.getPoint(rise);
    vesicle.y+=wave(siteA,0)*(1-smooth((t-6.2)/.9));carrier.y+=wave(siteB,0)*smooth((t-13.3)/.9);
    const stateA=!free?{theta}:t<9.4?{free:{x:vesicle.x,y:vesicle.y-level,z:vesicle.z,fade:1-swap(9.05)},gone:1}:{gone:1-rest};
    const stateB=arrived?{theta:Math.PI*(1-open),gone:rest}:{gone:1,free:{x:carrier.x,y:carrier.y-level,z:carrier.z,fade:lifted?swap(12.5):0}};
    sheet.update([stateA,stateB],wave);
    skin.updateMatrix();

    const breathe=d=>1+.010*Math.sin(d.x*3+a*3)+.010*Math.sin(d.y*4-a*2);
    // The endosome receives one vesicle, then sends out two.
    const entry=landed?{axis:axisIn,theta:Math.PI*(1-merge)}:{axis:axisIn,free:false};
    if(landed&&t<9.42){entry.free=relative(intoEarly,endosome);entry.fade=swap(9.05);delete entry.theta}
    if(t>16.4){entry.free=false;entry.share=rest;delete entry.theta}
    const exit=(growth,gone,center,start)=>center?{axis:start,free:relative(center,endosome),fade:gone}:{axis:start,...growth};
    early.update({sites:[entry,
      lifted?(t<12.87?exit(0,1-swap(12.5),carrier,axisUp):{axis:axisUp,free:false,share:1-rest}):exit({theta:Math.PI*bud},1,null,axisUp),
      off?(t<14.42?exit(0,1-swap(14.05),onEarly.clone().lerp(intoLate,hop),axisOn):{axis:axisOn,free:false,share:1-rest}):exit({theta:Math.PI*bud2},1,null,axisOn)],wobble:breathe});
    late.update({sites:[!reached?{axis:axisLate,free:false}:t<14.42?{axis:axisLate,free:relative(intoLate,lysosome),fade:swap(14.05)}:
      t>16.4?{axis:axisLate,free:false,share:rest}:{axis:axisLate,theta:Math.PI*(1-merge2)}],wobble:breathe});

    // Follow the center of the sphere that the pit belongs to.
    const pit=vec(siteA,level+(free?-R:R*Math.cos(theta))+wave(siteA,0),0),heart=free?vesicle:pit;
    const bound=smooth((t-.05)/1.5),part=smooth((t-9.9)/1.2);
    cargo.position.copy(heart);
    cargo.position.add(vec(.34*(1-bound),.62*(1-bound),.20*(1-bound)));
    if(landed) {
      cargo.position.copy(intoEarly).lerp(endosome.clone().add(vec(.02,-.10,-.10)),smooth((t-9.5)/1.6));
      const c=smooth((t-11.2)/1.7);
      cargo.position.lerp(onEarly,c);
      if(off)cargo.position.lerpVectors(onEarly,intoLate,hop);
      if(reached)cargo.position.lerpVectors(intoLate,lysosome.clone().add(vec(-.02,-.02,-.10)),smooth((t-14.4)/1.5));
    }
    cargo.rotation.set(a*2,a,.3+a);
    const eaten=smooth((t-15.7)/2.2);
    cargo.scale.setScalar(Math.max(1e-4,(1-eaten)*smooth(t/.9)));
    cargoPin.copy(cargo.position);

    // Receptors keep their places in the membrane while the pit forms.
    receptors.forEach(({g,polar,turn},i)=>{
      const rho=2*R*Math.sin(polar/2),x=Math.cos(turn)*rho,z=Math.sin(turn)*rho*.9-.02;
      if(!landed) {
        sheet.locate(siteA+x,z,siteOut,true);
        g.position.set(siteOut.x,siteOut.y+level+(free?0:wave(siteA,0)),siteOut.z);
        towards.set(siteOut.a,siteOut.b,siteOut.c).normalize();
      } else if(!arrived) {
        // They gather where the return carrier forms.
        const seat=direction(randomStream(70+i));seat.z=-Math.abs(seat.z);
        const inner=seat.clone().lerp(axisUp,.25+.75*smooth((t-9.9)/1.6)).normalize();
        const spread=seatOf(i);
        const from=intoEarly.clone().addScaledVector(spread,R),onto=endosome.clone().addScaledVector(inner,early.size);
        const ride=carrier.clone().addScaledVector(spread,R);
        g.position.copy(from).lerp(onto,smooth((t-9.4)/1.2)).lerp(ride,smooth((t-11.0)/1.4));
        const center1=intoEarly.clone().lerp(endosome,smooth((t-9.3)/1.2)).lerp(carrier,smooth((t-11.0)/1.4));
        towards.copy(center1).sub(g.position).normalize();
      } else {
        // Back at the surface they spread and drift to the next pit.
        const go=smooth((t-15.8)/4.1),u=mix(siteB+(x)*.9,siteA+x,go);
        const spread=seatOf(i).multiplyScalar(R).add(carrier);
        sheet.locate(u,z,siteOut,true);
        const flat=vec(siteOut.x,siteOut.y+level+wave(siteOut.x,siteOut.z),siteOut.z);
        const flatten=smooth((t-14.6)/1.4);
        g.position.copy(spread).lerp(flat,flatten);
        towards.copy(carrier).sub(spread).normalize().lerp(offAxis.set(siteOut.a,siteOut.b,siteOut.c).normalize(),flatten).normalize();
      }
      // Lean toward the particle while bound, stand and sway otherwise.
      const hold=bound*(1-part);
      const lean=cargo.position.clone().sub(g.position).normalize().cross(vec(Math.cos(i*2.1),.2,Math.sin(i*2.1))).multiplyScalar(.62);
      const aimed=cargo.position.clone().sub(g.position).normalize().add(lean).normalize();
      towards.add(vec(.16*Math.sin(a*4+i*2),0,.14*Math.cos(a*3+i))).normalize().lerp(aimed,hold).normalize();
      g.quaternion.setFromUnitVectors(above,towards);
      if(i===2)receptorPin.copy(g.position).addScaledVector(towards,.09);
    });

    // Triskelia join at the edge of the growing coat. After scission the coat
    // comes apart and its parts return to the cytosol.
    const shed=smooth((t-6.5)/2.0);
    coat.visible=shed<1&&t>.9;
    if(coat.visible) {
      hubs.forEach((list,j)=>list.forEach((h,k)=>{
        const angle=Math.acos(clamp((1-h.y)/2)*2-1);
        const here=Math.PI-angle<0?0:Math.acos(Math.max(-1,Math.min(1,-h.y)));
        const on=smooth((theta-here*.93+.10)/.34)*(theta>.06?1:0);
        const late1=((j*12+k)*.618)%1,leave=smooth((shed-late1*.45)/.55);
        const size=on*(1-smooth((leave-.45)/.55));
        lift.copy(h).multiplyScalar(.30*(1-on)+.42*leave).add(heart);
        lift.y-=.10*leave;
        q.setFromAxisAngle(vec(h.z,.3,-h.x).normalize(),(1-on)*1.0+leave*1.3).multiply(turnCage);
        // Scale about the hub so that legs seem to reach out as they join.
        const s=A*Math.max(size,1e-3),pivot=h.clone().multiplyScalar(320*A).sub(h.clone().applyQuaternion(q.clone().multiply(turnCage.clone().invert())).multiplyScalar(320*s));
        cage.compose(lift.add(pivot),q,vec(s,s,s));
        for(let leg=0;leg<3;leg++)cages[j*3+leg].setMatrixAt(k,local.multiplyMatrices(cage,symmetry[k]));
      }));
      cages.forEach(m=>{m.instanceMatrix.needsUpdate=true;m.boundingSphere=null});
      for(let i=0;i<70;i++) {
        const y=1-2*(i+.5)/70,s=Math.sqrt(1-y*y),b=i*2.39996,d=vec(s*Math.cos(b),y,s*Math.sin(b));
        const on=smooth((theta-Math.acos(-y)+.02)/.25)*(1-smooth((shed-.05)/.5));
        if(on>.01&&d.z<.45)adaptors.add(d.multiplyScalar(R+.042+.10*shed).add(heart),null,.017*on,[0x55e0b8,0x3fc0c8][i%2]);
      }
      adaptors.flush();
    }
    // Dynamin winds around the neck, tightens and cuts.
    const wound=smooth((t-4.7)/.9)*(1-smooth((t-6.35)/.7));
    if(wound>.01) {
      const neck=mix(.13,.026,smooth((t-5.0)/1.2)),y0=level-.022;
      for(let i=0;i<34;i++) {
        const b=i/34*TAU*2.2+t*1.4,y=y0-.05*(i/34-.5)*1.4;
        pinch.add(vec(siteA+Math.cos(b)*(neck+.030),y,Math.sin(b)*(neck+.030)),null,.0165*wound*smooth(Math.min(i,33-i)/3+.3),[0xff7fae,0xff5f90][i%2]);
      }
    }
    pinch.flush();
    bloom.position.copy(t<8?vec(siteA,level,0):t<12?intoEarly:vec(siteB,level,0));
    bloom.material.uniforms.gain.value=.8*pulse(t,6.2,.22)+.8*pulse(t,9.5,.3)+.8*pulse(t,14.7,.3);

    enzymes.forEach(({m,p,k},i)=>{
      const near=pulse(t,16.2,1.3)*.55;
      m.position.copy(p).add(vec(.03*Math.sin(a*3+k),.03*Math.cos(a*2+k*2),.02*Math.sin(a*4+i))).multiplyScalar(1-near);
      m.rotation.set(a*2+k,a*3+k,0);
    });
    crumbs.forEach(({d,k,c,a:b})=>{
      const g=(t-15.5-k*1.6)/2.7;
      if(g<=0||g>=1)return;
      const p=lysosome.clone().add(vec(0,0,-.08)).addScaledVector(d,.10+.86*smooth(g));
      p.x+=.03*Math.sin(b+g*7);p.y+=.03*Math.cos(b+g*6);
      products.add(p,null,.0125*smooth(Math.min(g*6,(1-g)*3)),c);
    });
    products.flush();
  });
  return e;
}
