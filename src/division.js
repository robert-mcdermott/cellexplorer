// A human cell divides. All 46 chromosomes keep their true relative lengths
// and centromere positions. One daughter then grows, copies its chromosomes
// and becomes the next parent, so the cycle has no beginning or end.
import {T,TAU,vec,group,glow,motes,randomStream,direction,lump,cluster,
  spheres,grid,mix,smooth,clamp,Exhibit} from './art.js';
import {shell} from './optics.js';
import {mitochondrialModel} from './cell.js';
import {Weave} from './strand.js';

export const stages=[
  [0,'Prophase','Long threads of chromatin condense into duplicated chromosomes. The centrosomes move apart as the spindle begins to form.'],
  [.13,'Prometaphase','The nuclear envelope breaks down. Spindle microtubules attach to kinetochores on sister chromatids.'],
  [.27,'Metaphase','All 46 duplicated chromosomes line up across the middle of the cell, each sister connected to an opposite pole.'],
  [.39,'Anaphase','Sister chromatids separate. They are now individual chromosomes moving toward opposite poles.'],
  [.52,'Telophase','New nuclear envelopes form around the two chromosome sets. Chromosomes begin to loosen again.'],
  [.62,'Cytokinesis','The actin and myosin ring tightens. A narrow bridge remains until the two daughter cells separate.'],
  [.78,'Daughter cells','Each daughter has a complete set of 46 chromosomes. Now they go separate ways.'],
  [.86,'Interphase','We stay with one daughter. It grows, copies its DNA and its centrosome, and will divide in turn. Hours to days pass here in seconds.'],
];
// Radius of each outline point, from the center of the cell outward. Two
// spheres joined by a rounded fillet give the shape of a cleaving cell.
const ROWS=72;
function outline(d,p,bridge) {
  // Lengths are in units of the lobe radius: separation, fillet and bridge.
  const x=new Float64Array(ROWS+1),r=new Float64Array(ROWS+1);
  const reach=(1+p)**2-d*d,w=Math.sqrt(Math.max(0,reach))-p,touch=w>0?d/(1+p):0;
  const joint=w>0?d-touch:Math.max(0,d-1),angle0=w>0?Math.acos(Math.min(1,touch)):0;
  // Spend a third of the rows on the neck and the rest on the dome.
  const neck=24;
  for(let i=0;i<=ROWS;i++) {
    let q;
    if(i<=neck) {
      x[i]=joint*i/neck;
      q=w>0?w+p-Math.sqrt(Math.max(0,p*p-x[i]*x[i])):0;
    } else {
      const a=mix(angle0,Math.PI,(i-neck)/(ROWS-neck));
      x[i]=d-Math.cos(a);q=Math.sin(a);
    }
    if(d<1e-4&&i<=neck){x[i]=0;q=1}
    r[i]=x[i]<d?Math.hypot(q,bridge):q;
  }
  let volume=0;
  for(let i=1;i<=ROWS;i++)volume+=TAU*(x[i]-x[i-1])*(r[i]*r[i]+r[i]*r[i-1]+r[i-1]*r[i-1])/3;
  return {x,r,volume,neck:Math.hypot(Math.max(0,w),bridge)};
}
const WHOLE=outline(0,1,0).volume;
export function divisionState(f) {
  const ramp=(a,b)=>smooth((f-a)/(b-a));
  const stretch=ramp(.40,.545),furrow=ramp(.475,.725),pinch=ramp(.66,.745),cut=ramp(.755,.785),part=ramp(.76,.90);
  const d=.30*stretch+.76*furrow+.085*pinch+.24*part,p=mix(2.4,.13,Math.min(1,.55*stretch+furrow));
  const bridge=.036*ramp(.60,.70)*(1-cut);
  const shape=outline(d,p,bridge),growth=ramp(.85,.985);
  // The total volume stays constant while the cell divides.
  const radius=Math.cbrt(WHOLE/shape.volume),away=ramp(.82,.97);
  const separation=d*radius,pole=mix(mix(.10,.56,ramp(.02,.20)),mix(.62,.80,ramp(.44,.56)),ramp(.39,.50))+.12*furrow;
  return {radius,separation,pole,neck:shape.neck*radius,shape,growth,away,furrow,
    split:ramp(.39,.525),reform:ramp(.54,.655),envelope:1-ramp(.095,.175),align:ramp(.14,.275),condense:ramp(0,.115),
    loosen:ramp(.57,.80),stage:stages.filter(s=>s[0]<=f).at(-1)};
}

const swellAt=(x,y,z)=>1+.016*Math.cos(3*Math.atan2(z,y)+x*2)*Math.hypot(y,z)**2+.012*Math.sin(x*5+y*3)+.010*Math.sin(z*5-y*4);

// Half of the outline, from the middle of the bridge to the far pole. The
// surface is drawn around the center of its own lobe.
function lobe(side) {
  const m=96,geo=grid(ROWS,m,(u,v)=>vec(u,Math.cos(TAU*v),Math.sin(TAU*v)));
  const model=shell(0,false,geo),a=geo.attributes.position,n=geo.attributes.normal;
  geo.boundingSphere=new T.Sphere(vec(),4);
  if(side<0) {
    const index=geo.index.array;
    for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
  }
  const cos=Array.from({length:m+1},(_,j)=>Math.cos(j/m*TAU)),sin=Array.from({length:m+1},(_,j)=>Math.sin(j/m*TAU));
  return {model,update({shape:{x,r},separation},radius) {
    const d=separation/radius;
    for(let i=0;i<=ROWS;i++) {
      const b=Math.max(0,i-1),c=Math.min(ROWS,i+1);
      let dx=x[c]-x[b],dr=r[c]-r[b];
      if(!i)dr=0;
      const l=Math.hypot(dx,dr)||1,nx=-dr/l,nr=dx/l,h=x[i]-d,q=r[i];
      const calm=smooth(q*1.6);
      for(let j=0;j<=m;j++) {
        const y=cos[j]*q,z=sin[j]*q,k=radius*mix(1,swellAt(side*h,y,z),calm),o=(i*(m+1)+j)*3;
        a.array[o]=side*h*k;a.array[o+1]=y*k;a.array[o+2]=z*k;
        n.array[o]=side*nx;n.array[o+1]=nr*cos[j];n.array[o+2]=nr*sin[j];
      }
    }
    // The far pole is a single point.
    a.needsUpdate=n.needsUpdate=true;
  }};
}

function nuclearVolume(seed) {
  const rand=randomStream(229+seed),grains=[];
  for(let i=0;i<900;i++)
    grains.push([direction(rand).multiplyScalar(Math.cbrt(rand())*.93),.026+rand()*.046,.80,.24,.92,.42]);
  const skin=shell(1,true,new T.SphereGeometry(1,64,44));
  skin.material.transparent=true;skin.material.depthWrite=false;
  const dust=motes(grains,false);
  return {node:group(skin,dust),skin,dust};
}

// Lengths in millions of base pairs and the share that lies in the short arm.
export const karyotype=[[248,.50],[242,.39],[198,.46],[190,.26],[182,.27],[171,.36],[159,.38],[145,.31],[138,.35],[134,.30],[135,.40],[133,.27],
  [114,.16],[107,.16],[102,.19],[90,.41],[83,.28],[80,.22],[59,.42],[64,.44],[47,.28],[51,.29],[156,.39]];
const POINTS=24;

function chromosomeSet() {
  const rand=randomStream(1871),order=[];
  karyotype.forEach(([size,arm],pair)=>{for(const copy of [0,1])order.push({size,arm,pair,copy})});
  // Small chromosomes tend to sit near the middle of the plate.
  const seats=order.map((c,i)=>({i,key:c.size+rand()*55})).sort((a,b)=>a.key-b.key);
  seats.forEach(({i},rank)=>{
    const a=rank*2.39996+.4,r=.345*Math.sqrt((rank+.5)/order.length);
    order[i].seat=vec(0,Math.cos(a)*r,Math.sin(a)*r);
    order[i].out=vec(0,Math.cos(a),Math.sin(a));
  });
  return order.map((c,k)=>{
    // During interphase each chromosome fills a territory of its own.
    const y=1-2*(k+.5)/order.length,q=Math.sqrt(1-y*y),a=k*2.39996;
    const home=vec(q*Math.cos(a),y,q*Math.sin(a)).multiplyScalar(.145+.225*Math.cbrt(rand()));
    const w=[0,1,2,3,4,5].map(()=>rand()*TAU),wide=.075+.055*Math.cbrt(c.size/248);
    const thread=Array.from({length:POINTS},(_,i)=>{
      const s=i/(POINTS-1)*TAU;
      const p=home.clone().add(vec(Math.sin(s*1.5+w[0])+.6*Math.sin(s*3.7+w[1]),Math.sin(s*1.8+w[2])+.6*Math.sin(s*3.1+w[3]),
        Math.sin(s*1.3+w[4])+.6*Math.sin(s*4.1+w[5])).multiplyScalar(wide));
      return p.clampLength(0,.485);
    });
    const length=.10+.40*c.size/248,axis=direction(rand),bend=direction(rand).projectOnPlane(axis).normalize();
    const tangent=vec(0,-c.out.z,c.out.y).multiplyScalar(rand()<.5?-1:1),away=direction(rand).projectOnPlane(axis).normalize();
    return {...c,k,home,thread,length,axis,bend,tangent,away,lag:rand(),phase:rand()*TAU,
      color:new T.Color().setHSL((.54+.42*((c.pair*.618)%1))%1,.82,.66)};
  });
}

export function divisionScene(){
  const e=new Exhibit('division',44);
  e.radius=1.37;
  const rand=randomStream(171),stay=group();
  // The two halves share one frame until they part.
  const lobes=[lobe(-1),lobe(1)],cell=group(...lobes.map(l=>l.model)),cellPin=vec();
  e.part('dividingMembrane',cell,cellPin,1.11,-1,-.08);

  // Filaments of actin and myosin circle the furrow.
  const loops=20,rounds=57,belt=new Weave(loops,rounds,0x7ff9bf,{sides:4,emission:.32}),strands=group(belt.mesh),beltPin=vec();
  const fibers=Array.from({length:loops},()=>({x:rand()*2-1,a:rand()*TAU,b:rand()*TAU,r:rand()}));
  e.part('cleavage',strands,beltPin,1.27,-1,.13);
  let ringOn=true;
  e.parts.at(-1).show=()=>ringOn;
  const midbody=lump([vec(0,0,0),...cluster(3,9,.022,[.6,1,1])],.018,0xffa2d8,{emission:.5});
  e.root.add(midbody);

  const envelope=nuclearVolume(0),nuclei=group(),daughters=[nuclearVolume(0),nuclearVolume(0)],newPin=vec();
  e.root.add(envelope.node);
  nuclei.add(...daughters.map(d=>d.node));
  e.part('daughter',nuclei,newPin,1.45,1,-.2);
  let nucleiOn=true;
  e.parts.at(-1).show=()=>nucleiOn;

  const set=chromosomeSet(),weave=new Weave(set.length*3,POINTS,0xffffff,{sides:7,emission:.10,gloss:.45});
  for(const c of set)for(let j=0;j<3;j++)weave.tint(c.k*3+j,c.color.clone().multiplyScalar(1));
  const chrom=group(weave.mesh),chromPin=vec();
  const centromeres=set.flatMap(()=>[vec(),vec()]);
  chrom.userData.centromeres=centromeres;
  const caps=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),spheres([[vec(),1,0xffffff]],10,{emission:.35}).material,centromeres.length);
  for(let i=0;i<centromeres.length;i++)caps.setColorAt(i,new T.Color(0xffdf8e));
  caps.frustumCulled=false;chrom.add(caps);
  e.part('chromosomes',chrom,chromPin,1.52,1,-.48);

  const poles=group(),polePin=vec(),tubulePin=vec();
  const spindleFibers=set.length*2*2,polar=54,star=46,total=spindleFibers+polar+star*3;
  const tubules=new Weave(total,11,0x5beae0,{sides:4,emission:.26}),spun=group(tubules.mesh);
  e.part('spindle',spun,tubulePin,1.41,-1,.58);
  let spindleOn=true;
  e.parts.at(-1).show=()=>spindleOn;
  e.part('poles',poles,polePin,1.38,1,.15);
  for(let i=0;i<3;i++) {
    const dots=Array.from({length:42},()=>[direction(rand).multiplyScalar(.050*Math.cbrt(rand())),.0125,[0xffd057,0xffb347][Math.floor(rand()*2)]]);
    // Each centrosome holds a pair of centrioles with nine-fold walls.
    const barrel=[];
    for(const [turn,at] of [[0,vec(-.012,0,.02)],[1,vec(.026,.012,.02)]])for(let k=0;k<9;k++)for(let q=0;q<5;q++) {
      const a=k*TAU/9,p=vec((q-2)*.011,Math.cos(a)*.017,Math.sin(a)*.017);
      if(turn)p.set(p.y,p.x,p.z);
      barrel.push([p.add(at),.0068,0xfff0c0]);
    }
    poles.add(group(spheres(dots,7),spheres(barrel,7,{emission:.3}),motes([glow(vec(),.44,0xffbd35,.80)])));
  }
  const rays=Array.from({length:star},(_,i)=>{
    const y=1-2*(i+.5)/star,q=Math.sqrt(1-y*y),a=i*2.39996;
    return {d:vec(q*Math.cos(a),y,q*Math.sin(a)),n:3+Math.floor(rand()*5),phase:rand()*TAU,long:.30+.26*rand(),bow:direction(rand)};
  });
  const between=Array.from({length:polar},(_,i)=>({a:i*2.39996,r:Math.sqrt((i+.5)/polar),reach:.12+.22*rand(),side:i%2?1:-1}));

  // Cytoplasm: granules keep their relative place inside the changing shape.
  const grains=2600,clouds=[0,1,2].map(()=>[]),initial=[];
  for(let i=0;i<grains;i++) {
    const p=direction(rand).multiplyScalar(.56+.385*rand());p.x=Math.abs(p.x);
    const size=.004+rand()**3*.019,r=p.length();
    clouds.forEach((c,j)=>c.push([p.clone(),size,.069,.45,.88,.56]));
    initial.push({x:p.x,y:p.y,z:p.z,r,angle:Math.acos(p.x/r),theta:Math.atan2(p.z,p.y)});
  }
  const dust=clouds.map(c=>{const m=motes(c,false);e.root.add(m);return m});

  const mitos=[0,1,2].map(j=>[0,1,2].map(i=>{
    const m=mitochondrialModel(i+4);
    m.scale.setScalar(.141);e.root.add(m);
    return m;
  }));
  const berth=[[.27,.714,.21],[.54,.376,.21],[.30,-.69,.21]];

  const line=Array.from({length:POINTS},()=>vec()),dummy=new T.Object3D(),here=[vec(),vec(),vec()],ends=[vec(),vec()];
  const fiber=Array.from({length:11},()=>vec()),loop=Array.from({length:rounds},()=>vec());
  const p=vec(),dir=vec(),thread=vec(),a0=vec(),a1=vec(),offset=vec(),gone=vec();
  e.animate((t,f)=>{
    const s=divisionState(f),{align,separation,reform,split,neck,growth,away,condense,loosen}=s;
    const turn=t*TAU/e.duration;
    // The view follows the right daughter while the left one drifts off.
    stay.position.x=-separation*away;
    gone.set(-6.2,-.5,-2.6).multiplyScalar(smooth((f-.80)/.19)**1.5);
    const radius=mix(s.radius,1,growth),big=radius/s.radius;
    const centers=[vec(-separation+stay.position.x,0,0).add(gone),vec(separation+stay.position.x,0,0)];
    lobes.forEach((l,i)=>{l.update(s,s.radius);l.model.position.copy(centers[i]);l.model.scale.setScalar(i?big:1)});
    cellPin.copy(centers[f>.8?1:0]).add(vec(-radius*.714,radius*.687,0));

    const furrowing=smooth((f-.43)/.06)*(1-smooth((f-.70)/.06));
    ringOn=furrowing>.02;strands.visible=ringOn;
    if(ringOn)fibers.forEach(({x,a,b,r},k)=>{
      const wide=mix(.115,.030,s.furrow),around=(neck*1.004+.006*r);
      for(let i=0;i<rounds;i++) {
        const g=(i%(rounds-1))/(rounds-1)*TAU,z=x*wide+wide*.35*Math.sin(3*g+a+turn*6)+wide*.2*Math.sin(5*g+b-turn*4);
        // Follow the curve of the surface away from the narrowest point.
        const h=around*(1+.6*z*z*s.furrow);
        loop[i].set(z,Math.cos(g+a)*h,Math.sin(g+a)*h);
      }
      belt.set(k,loop,.0062*furrowing);
    });
    belt.flush();
    beltPin.set(0,-neck,0);
    const waist=smooth((f-.63)/.07)*(1-smooth((f-.755)/.03));
    midbody.scale.setScalar(Math.max(1e-4,waist));midbody.visible=waist>.01;
    midbody.rotation.x=turn*3;

    // Nuclear membranes.
    const old=s.envelope;
    envelope.node.visible=old>.004;
    envelope.node.scale.setScalar(.54);
    envelope.skin.material.uniforms.opacity.value=old*.60;
    envelope.dust.material.uniforms.gain.value=old*(1-condense);
    nucleiOn=reform>.01;nuclei.visible=nucleiOn;
    const cores=[-1,1].map((side,i)=>centers[i].clone().add(vec(side*mix(s.pole*.86-separation,0,smooth((f-.60)/.2)),0,0)));
    daughters.forEach(({node,skin,dust:grain},i)=>{
      const g=i?growth:0;
      node.position.copy(cores[i]);
      node.scale.setScalar(mix(mix(.30,.40,loosen),.54,g));
      skin.material.uniforms.opacity.value=reform*.60;
      grain.material.uniforms.gain.value=loosen;
    });
    newPin.copy(cores[1]).add(vec(.08,.16,.2));

    // Centrosomes. The third one is the copy made before the next division.
    const top=(1-smooth((f-.015)/.235))*.60,small=smooth((f-.70)/.12);
    for(let i=0;i<2;i++) {
      const side=i?1:-1;
      here[i].set(side*s.pole+stay.position.x,top,.02).addScaledVector(gone,i?0:1);
      // After division each centrosome returns to the side of its nucleus.
      here[i].lerp(cores[i].clone().add(vec(0,mix(.46,.60,i?growth:0),.02)),small);
    }
    here[1].x+=.10*growth;here[2].copy(cores[1]).add(vec(-.10*growth,mix(.46,.60,growth),.02));
    poles.children.forEach((c,i)=>{
      c.position.copy(here[i]);
      c.rotation.set(turn*2+i,turn+i,0);
      c.scale.setScalar(i===2?Math.max(1e-4,smooth((f-.86)/.06)):1);
    });
    polePin.copy(here[1]);

    // Chromosomes.
    const beat=turn*18;
    set.forEach(c=>{
      const {k,lag,arm,length}=c;
      const packed=smooth((f-.002-.030*lag)/.095)*(1-smooth((f-.565-.05*lag)/.17)),lined=smooth((f-.135-.05*lag)/.10);
      const middle=Math.round(arm*(POINTS-1)),apart=smooth((f-.39-.018*lag)/.125);
      const thick=mix(.0052,.0265,packed),knot=c.phase;
      for(let j=0;j<3;j++) {
        const side=j===0?-1:1,strand=k*3+j;
        if(j===2&&growth<=0){weave.set(strand,line,0);continue}
        // Chromosomes shuffle back and forth until every pair is balanced.
        const sway=.016*Math.sin(beat+knot)*lined*(1-apart);
        const center=thread.copy(c.home).multiplyScalar(1-.12*packed).lerp(c.seat,lined);
        const shrink=mix(1,.60,apart);
        a0.copy(center);a0.y*=mix(1,shrink,lined);a0.z*=mix(1,shrink,lined);
        a0.x+=sway+side*mix(.021,.026,lined)*(1-apart)*lined+side*(s.pole*.86-.035)*apart*(1-.05*lag);
        a0.x+=stay.position.x;
        if(j===0)a0.add(gone);
        for(let i=0;i<POINTS;i++) {
          // Condensed arms, measured from the centromere.
          const l=(i-middle)/(POINTS-1)*length,m=Math.abs(l),u=l<0?-1:1;
          dir.copy(c.axis).multiplyScalar(u).addScaledVector(c.bend,m*1.6);
          p.copy(dir).multiplyScalar(m).addScaledVector(c.away,side*.023*(1-lined));
          a1.copy(c.out).multiplyScalar(u<0?.42:.86).addScaledVector(c.tangent,u*.60);
          p.lerp(a1.multiplyScalar(m),lined);
          // Moving chromosomes trail behind their centromeres.
          if(apart>0) {
            const bow=.045,near=bow*(1-Math.exp(-m/bow)),far=m-near;
            a1.copy(c.out).multiplyScalar(.75*near+.20*far).addScaledVector(c.tangent,u*(.55*near+.16*far));
            a1.x-=side*far*.93;
            p.lerp(a1,apart);
          }
          p.add(a0);
          // Loose threads fill the nucleus before and after.
          if(packed<1) {
            const daughter=f>.5,center1=daughter?cores[j===0?0:1]:offset.set(0,0,0);
            const scale=daughter?mix(mix(.30,.40,loosen),.54,j===0?0:growth)/.54:1;
            const twin=(daughter?(j===0?1:growth)*(j===2?-1:j===1?1:0):side)*.0055;
            thread.copy(c.thread[i]);
            thread.x+=.010*Math.sin(turn*5+i*.8+knot);thread.y+=.010*Math.cos(turn*4+i*.7+knot);
            thread.multiplyScalar(scale).addScaledVector(c.away,twin).add(center1);
            p.lerpVectors(thread,p,packed);
          }
          line[i].copy(p);
        }
        const size=j===2?smooth(growth*6):1;
        weave.set(strand,line,i=>{
          const end=Math.min(i,POINTS-1-i),tip=end===0?.30:end===1?.86:1,waist=1-.38*packed*Math.exp(-(((i-middle)/1.05)**2));
          return thick*size*mix(1,tip,packed)*waist*(1+packed*.13*Math.sin(i*2.35+knot));
        });
        if(j<2) {
          const pin=centromeres[k*2+j].copy(line[middle]);
          const on=packed*smooth((f-.05)/.05)*(1-smooth((f-.55)/.05));
          dummy.position.copy(pin);dummy.position.x+=side*.018*lined;
          dummy.scale.setScalar(Math.max(1e-5,.0125*on));dummy.updateMatrix();
          caps.setMatrixAt(k*2+j,dummy.matrix);
        }
      }
    });
    weave.flush();caps.instanceMatrix.needsUpdate=true;
    chromPin.copy(centromeres[7]);

    // Fibers from pole to kinetochore, pole to pole, and out to the cortex.
    spindleOn=f>.05&&f<.755;
    let n=0;
    const last=1-smooth((f-.535)/.05);
    for(let i=0;i<centromeres.length;i++) {
      const pole=here[i%2?1:0],goal=centromeres[i],lag=set[i>>1].lag;
      const grown=smooth((f-.135-.05*lag)/.075)*last;
      for(let v=0;v<2;v++) {
        if(grown<.01){tubules.set(n++,fiber,0);continue}
        for(let j=0;j<11;j++) {
          const u=j/10*grown,arc=Math.sin(Math.PI*u);
          p.lerpVectors(pole,goal,u);
          p.y+=arc*(goal.y*.34+(v-.5)*.014);p.z+=arc*(goal.z*.34+(v-.5)*.012);
          fiber[j].copy(p);
        }
        if(i===5&&!v)tubulePin.copy(fiber[5]);
        tubules.set(n++,fiber,.0036);
      }
    }
    const bundle=smooth((f-.56)/.15),end=1-smooth((f-.735)/.03);
    for(const {a,r,reach,side} of between) {
      const grown=smooth((f-.10)/.10)*end;
      if(grown<.01){tubules.set(n++,fiber,0);continue}
      ends[0].set(-s.pole+stay.position.x,top,.02);ends[1].set(s.pole+stay.position.x,top,.02);
      const pole=ends[side>0?1:0],far=ends[side>0?0:1];
      a0.lerpVectors(pole,far,.5+reach*.55);
      // In late division the fibers gather into the bridge.
      const from=mix(0,.30,bundle);
      for(let j=0;j<11;j++) {
        const u=j/10*grown;
        p.lerpVectors(pole,a0,mix(from,1,u));
        const x=Math.abs(p.x-stay.position.x),dome=Math.cos(clamp(x/Math.max(.2,s.pole))*Math.PI/2);
        const wide=mix((.10+.36*r)*dome,Math.min(.16,neck*.66)*r*(.55+.5*clamp(x*2)),bundle);
        p.y+=Math.cos(a)*wide;p.z+=Math.sin(a)*wide;
        fiber[j].copy(p);
      }
      tubules.set(n++,fiber,.0036);
    }
    // Free ends grow and shrink all the time.
    for(let i=0;i<3;i++)for(const {d,n:count,phase,long,bow} of rays) {
      const mitotic=smooth((f-.03)/.12)*(1-smooth((f-.56)/.14)),calm=.36;
      const live=i===2?smooth((f-.87)/.06):1,saw=.72+.28*Math.sin(turn*count*2+phase+i*2);
      const size=long*saw*mix(calm,1,mitotic)*live;
      if(size<.02){tubules.set(n++,fiber,0);continue}
      for(let j=0;j<11;j++) {
        const u=j/10;
        p.copy(d).multiplyScalar(size*u).addScaledVector(bow,.10*size*u*u).add(here[i]);
        fiber[j].copy(p);
      }
      tubules.set(n++,fiber,.0032);
    }
    tubules.flush();

    // Cytoplasm and mitochondria follow the shape of their lobe.
    const open=1+Math.min(1,separation/s.radius);
    dust.forEach((cloud,i)=>{
      cloud.visible=i<2||growth>0;
      if(!cloud.visible)return;
      const pos=cloud.geometry.attributes.position,out=pos.array,right=i>0,g=right?growth:0,c=centers[right?1:0],mirror=i===1?1:-1,sign=right?1:-1;
      for(let k=0;k<grains;k++) {
        const {x,y,z,r,angle,theta}=initial[k],cos=1-(1-Math.cos(angle))*open,far=s.radius*r;
        const sin=far*Math.sqrt(Math.max(0,1-cos*cos));
        out[k*3]=c.x+mix(sign*far*cos,x*mirror,g);out[k*3+1]=c.y+mix(sin*Math.cos(theta),y,g);out[k*3+2]=c.z+mix(sin*Math.sin(theta),z,g);
      }
      pos.needsUpdate=true;
    });
    mitos.forEach((list,i)=>list.forEach((m,j)=>{
      const right=i>0,g=right?growth:0,c=centers[right?1:0],mirror=i===1?1:-1,sign=right?1:-1,[x,y,z]=berth[j];
      m.visible=i<2||growth>0;
      const r=Math.hypot(x,y,z),cos=1-(1-x/r)*open,far=s.radius*r,sin=far*Math.sqrt(Math.max(0,1-cos*cos))/Math.hypot(y,z);
      m.position.set(mix(sign*far*cos,mirror*x,g),mix(y*sin,y,g),mix(z*sin,z,g)).add(c);
      // Mitochondria multiply as the daughter grows.
      const angle=j===1?-.7:.25;
      m.rotation.set(.35*Math.sin(turn+j),0,mix(sign*angle,mirror*angle,g));
      m.scale.setScalar(.141*(i===2?smooth(growth*3):1)+1e-4);
    }));
  });
  return e;
}
