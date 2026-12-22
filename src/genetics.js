// DNA and RNA at work. Every protein here is a measured structure at its true
// size, and the nucleic acids keep B-form spacing. See structures.js.
import {T,TAU,vec,group,orb,clamp,smooth,mix,Exhibit} from './art.js';
import {complex,protein,guides} from './protein.js';
import {Track,Cord,Swarm,spot,around,crowd,helix,plateGeometry,sequence,palette,pairOf,
  RISE,TURN,GROOVE,RADIUS} from './strand.js';

const oldA=0x3fb4f2,oldB=0x4a6df0,fresh=0xc65cf5,rna=0xff8a3c;
const points=list=>list.map(p=>vec(...p));
const at=(i,n)=>((i%n)+n)%n;

// A scene measured in angstroms. `scale` is the number that fit in one unit.
export function molecularStage(e,scale) {
  const stage=group();
  stage.scale.setScalar(1/scale);
  e.root.add(stage);
  e.nm=scale/10;
  return stage;
}
// Attach a labelled structure without moving it out of the measured stage.
export const place=(stage,e,...args)=>{stage.add(args[1]);return e.part(...args)};

const basis=new T.Matrix4();
function orient(node,place,turn=0,flip=1) {
  const y=around({p:vec(),u:place.u,v:place.v},turn,1),x=place.t.clone().multiplyScalar(flip);
  node.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,x.clone().cross(y)));
}
// Free nucleotides arrive from solution, one after another.
function supply(stage,e,count,color,path,period,size=2.2) {
  const list=Array.from({length:count},(_,i)=>orb(size,typeof color==='number'?color:color[i%color.length]));
  stage.add(...list);
  const line=new T.CatmullRomCurve3(path);
  e.animate(t=>list.forEach((o,i)=>{
    const f=at(t/period+i/count,1),p=line.getPoint(smooth(f));
    p.x+=9*(1-f)*Math.sin(t*1.3+i*4);p.y+=9*(1-f)*Math.cos(t*1.1+i*3);p.z+=9*(1-f)*Math.sin(t+i);
    o.position.copy(p);
    o.scale.setScalar(smooth(Math.min(f*5,(1-f)*7))+1e-4);
  }));
}

export function replicationScene() {
  const e=new Exhibit('replication',16);
  e.radius=1.30;
  const stage=molecularStage(e,162);
  stage.position.y=.27;e.mood=[.030,.075,.26];
  crowd(e,162,[{names:['histones'],colors:[0x3f5f9c],weight:3},{names:['polAlpha','primase'],colors:[0x2c6f86,0x3a5c92]},
    {names:['polTwo'],colors:[0x37548a]},{names:['clamp'],colors:[0x2e7a80],weight:2}],{seed:23,count:44});
  // The fork stays in view, so parental DNA feeds in from the right. Rates are
  // chosen so that sixteen seconds copy exactly twelve turns of the helix.
  const rate=126/16,period=4,fragment=rate*period,span=126,bare=27,lead=22;
  const text=sequence(span,41);
  const letter=i=>text[at(i,span)];
  const leading=new Track([vec(-960,10,-250),vec(-440,70,-80),vec(-205,78,0),vec(-116,56,22),vec(-76,24,14),vec(-46,4,4),
    vec(0,0,0),vec(42,-3,0),vec(62,-11,-3),vec(94,-26,-12),vec(230,-52,-34),vec(900,-108,-150)],560);
  const lagging=new Track([vec(62,-11,-3),vec(60,-36,26),vec(36,-74,46),vec(-10,-98,40),vec(-82,-104,18),
    vec(-180,-104,2),vec(-360,-112,-34),vec(-960,-134,-150)],460);
  const nearest=(track,p)=>{
    let best=0,d=1e9;
    track.p.forEach((q,i)=>{const v=q.distanceTo(p);if(v<d){d=v;best=i}});
    return best/track.n*track.length;
  };
  const fork=nearest(leading,vec(60,-10,-3)),site=nearest(leading,vec(-88,38,18));
  const along=u=>u>=0?fork+u*RISE:u>-bare?fork+u*(fork-site)/bare:site+(u+bare)*RISE;

  const helicase=group();
  const cut={value:new T.Vector4(0,-.18,.984,26)};
  const core=complex(['mcm','gins','polEpsilon','forkProtection']);
  const cmg=protein(core.mcm,0xf7a531,{cut});
  helicase.add(cmg,protein(core.gins,0xe07a3a),protein(core.forkProtection,0x9a7b52));
  const pol=group(protein(core.polEpsilon,0x2fc896));
  place(stage,e,'helicase',helicase,vec(-6,-52,22),1.75,1,-.30);
  place(stage,e,'leadingPol',pol,vec(-66,92,30),2.0,1,-.52);

  const delta=complex(['polDelta','polDeltaOther','clamp']);
  const makeDelta=()=>group(protein(delta.polDelta,0x36d0a0),protein(delta.polDeltaOther,0x2a9fae),protein(delta.clamp,0xe7639b));
  const pair=[makeDelta(),makeDelta()],workers=group(...pair),workPin=vec(),clampPin=vec();
  place(stage,e,'laggingPol',workers,workPin,1.7,-1,.58);
  const ring=group();
  place(stage,e,'clamp',ring,clampPin,2.6,-1,.36);
  const ligase=group(protein(complex(['ligase']).ligase,0xff5f86));
  place(stage,e,'ligase',ligase,vec(0,14,22),2.4,-1,.12);
  const starter=complex(['primase','polAlpha'],1.15);
  const primase=group(protein(starter.primase,0xff7440),protein(starter.polAlpha,0xb3683f));
  place(stage,e,'primase',primase,vec(-20,-12,30),2.0,1,.44);
  const shield=new T.InstancedMesh(complex(['rpa']).rpa,protein(complex(['rpa']).rpa,0xffffff,{emission:.05}).material,30);
  shield.material.uniforms.color.value.set(0x8fa8ff);
  shield.frustumCulled=false;
  const shieldPin=vec();
  place(stage,e,'rpa',group(shield),shieldPin,2.5,1,.30);

  const oldLead=new Cord(566,oldA),oldLag=new Cord(566,oldB),plates=new Swarm(3400,plateGeometry(),.07);
  const src=vec(),upper=vec(),lower=vec();
  place(stage,e,'template',group(oldLead.mesh,oldLag.mesh,plates.mesh),src,1.5,1,-.10);
  const newLead=new Cord(300,fresh);
  place(stage,e,'leading',group(newLead.mesh),upper,1.5,-1,-.3);
  const pieces=Array.from({length:12},()=>new Cord(44,0xffffff,{emission:.12}));
  place(stage,e,'lagging',group(...pieces.map(p=>p.mesh)),lower,1.5,-1,.02);
  supply(stage,e,7,[palette.A,palette.T,palette.G,palette.C],[vec(-190,190,130),vec(-120,110,90),vec(-92,58,40),vec(-88,40,20)],3.2);

  const here=spot(),dummy=new T.Object3D(),violet=new T.Color(fresh),amber=new T.Color(rna);
  const strandB=(u,i)=>{  // lagging template, single-stranded or paired
    if(u>=0){leading.at(along(u),here);return around(here,i*TURN+GROOVE,RADIUS)}
    lagging.at(-u*RISE,here);
    const w=smooth(-u/6),p=around(here,i*TURN+GROOVE,RADIUS);
    return w<1?leading.at(fork,here)&&p.lerp(around(here,i*TURN+GROOVE,RADIUS),1-w):p;
  };
  e.animate(t=>{
    const shift=rate*t,first=Math.ceil(shift-300),last=Math.floor(shift+262);
    const cycle=Math.floor(t/period),tau=t-cycle*period;
    const a=[],b=[],c=[];
    // Coverage of the lagging template at a given base.
    const start=k=>k*fragment-lead;
    const copied=i=>{
      const k=Math.ceil((i+lead)/fragment);
      return smooth((shift-k*fragment-(start(k)-i))/1.6+.5);
    };
    for(let i=first;i<=last;i++) {
      const u=i-shift;
      leading.at(along(u),here);
      const paired=u>=0?smooth(u/3):smooth((-u-bare+1)/4);
      const r=mix(2.4,RADIUS,paired),angle=i*TURN;
      const p=around(here,angle,r),axis=here.t.clone(),inner=around(here,angle,r*.62);
      a.push(p);
      const base=letter(i),mate=pairOf[base];
      if(u>1.5) {
        const q=around(here,angle+GROOVE,RADIUS*.64),mid=inner.clone().lerp(q,.5);
        plates.plate(inner,mid,axis,6.2,1.3,palette[base]);plates.plate(mid,q,axis,6.2,1.3,palette[mate]);
      } else if(u<-bare) {
        const q=around(here,angle+GROOVE,RADIUS*.64),mid=inner.clone().lerp(q,.5);
        c.push(around(here,angle+GROOVE,RADIUS));
        plates.plate(inner,mid,axis,6.2,1.3,palette[base]);plates.plate(mid,q,axis,6.2,1.3,palette[mate]);
      } else plates.plate(p,around(here,angle+2.4,7),axis,4.6,1.3,palette[base]);
      const d=strandB(u,i);
      b.push(d);
      if(u<=1.5) {
        const cover=copied(i),place=here;
        const e1=around(place,i*TURN+GROOVE,RADIUS*.62),far=around(place,i*TURN,RADIUS*.62),mid=e1.clone().lerp(far,.5);
        plates.plate(e1,mid,place.t,6.2,1.3,palette[mate]);
        if(cover>.02)plates.plate(mid,mid.clone().lerp(far,cover),place.t,6.2*cover,1.3,palette[base]);
      }
    }
    // The growing end of the leading strand slides smoothly between bases.
    leading.at(site-1.5,here);
    c.push(around(here,(shift-bare)*TURN+GROOVE,RADIUS*.9));
    oldLead.set(a,2.4);oldLag.set(b,2.4);newLead.set(c,2.5);plates.flush();

    for(let k=cycle+1;k>cycle-9;k--) {
      const cord=pieces[at(k,12)],from=start(k),age=shift-k*fragment;
      const to=Math.max(from-fragment+.7,from-Math.max(0,age));
      if(age<=.4){cord.set([]);continue}
      const line=[],n=Math.max(2,Math.ceil(from-to)+1);
      for(let j=0;j<n;j++) {
        const i=mix(from,to,j/(n-1));
        lagging.at(-(i-shift)*RISE,here);
        line.push(around(here,i*TURN,RADIUS));
      }
      // RNA primers are replaced by DNA before the fragments are joined.
      const replaced=smooth((age-fragment*1.18)/7),tone=j=>{
        const primer=(1-smooth((j/(n-1)*(from-to)-8)/1.5))*(1-replaced);
        return [mix(violet.r,amber.r,primer)*2,mix(violet.g,amber.g,primer)*2,mix(violet.b,amber.b,primer)*2];
      };
      cord.set(line,2.5,tone);
      cord.mesh.material.uniforms.color.value.setScalar(.5);
    }

    // Two polymerases take turns. One works while the other returns.
    pair.forEach((m,j)=>{
      const k=at(cycle-j,2),x=(tau+k*period)/period,u=-lead-2*fragment*Math.min(x,1);
      const s=-u*RISE;
      lagging.at(s,here);
      orient(m,here,.4);
      const work=here.p.clone().addScaledVector(here.t,-43);
      if(x>1) {
        const g=x-1,back=smooth(g);
        const turn=m.quaternion.clone();
        lagging.at(lead*RISE,here);
        orient(m,here,.4);
        m.quaternion.slerp(turn,1-back);
        work.lerp(here.p.clone().addScaledVector(here.t,-43),back);
        const away=Math.sin(Math.PI*g)**1.4;
        work.y-=92*away;work.z-=70*away;
        m.rotateX(1.1*Math.sin(Math.PI*g));
      } else {workPin.copy(work).addScaledVector(here.t,48);clampPin.copy(work).add(vec(0,-30,18))}
      m.position.copy(work);
    });
    {
      const ride=tau/period,u=-lead-2*fragment-rate*Math.min(tau,2.5);
      lagging.at(-u*RISE,here);
      const p=here.p.clone(),leave=smooth((ride-.60)/.34);
      orient(ligase,here,-.5);
      lagging.at((lead+2*fragment)*RISE,here);
      p.lerp(here.p,leave);
      const lift=Math.sin(Math.PI*clamp((ride-.60)/.40))**1.2;
      ligase.position.copy(p).add(vec(0,72*lift,64*lift));
      ligase.rotateX(.9*lift);
    }
    {
      const near=smooth(Math.cos((tau/period-.03)*TAU)*.5+.5);
      lagging.at(lead*RISE,here);
      primase.position.copy(here.p).add(vec(70,mix(-96,-56,near),mix(-110,-62,near)));
      primase.rotation.set(.12*Math.sin(t*TAU/8),.2+.1*Math.sin(t*TAU/16),-.5+.12*near);
    }
    // RPA guards exposed single strands until a polymerase needs them.
    let n=0;
    for(let q=Math.ceil((shift-108)/10.5);q<=(shift+4)/10.5;q++) {
      const i=q*10.5,k=Math.ceil((i+lead)/fragment),u=i-shift;
      const bound=(shift-i-5)/rate,cover=(shift-k*fragment-(start(k)-i))/rate;
      const on=smooth(bound/.55)*(1-smooth((cover+.75)/.6));
      if(on<.004)continue;
      lagging.at(-u*RISE,here);
      orient(dummy,here,i*.5+1.2);
      dummy.position.copy(here.p).add(vec(22*(1-on),-58*(1-on),40*(1-on)));
      dummy.scale.setScalar(.35+.65*on);
      if(on<.5)dummy.scale.multiplyScalar(on*2);
      dummy.updateMatrix();
      shield.setMatrixAt(n++,dummy.matrix);
      if(u>-22&&u<-9)shieldPin.copy(dummy.position);
    }
    shield.count=n;shield.instanceMatrix.needsUpdate=true;
    src.copy(leading.at(fork+190,here).p);upper.copy(leading.at(site-110,here).p);
    lower.copy(lagging.at((lead+fragment*1.55)*RISE,here).p);
    helicase.rotation.x=.035*Math.sin(t*TAU/4);
    pol.position.set(0,1.2*Math.sin(t*TAU/2),0);
  });
  return e;
}

export function transcriptionScene() {
  const e=new Exhibit('transcription',14);
  e.radius=1.30;e.mood=[.030,.075,.26];
  const scale=92,stage=molecularStage(e,scale);
  crowd(e,scale,[{names:['histones'],colors:[0x44639e],weight:4},{names:['polTwo'],colors:[0x2b6a86]},{names:['ubiquitin'],colors:[0x5a4a96],weight:2}],{seed:31,count:34});
  // Turn the measured complex so that the two arms of DNA open toward us.
  const turn=new T.Quaternion().setFromEuler(new T.Euler(.10,-.72,0)),spin=p=>p.applyQuaternion(turn);
  const track=new Track([vec(-430,120,470),vec(-250,86,330),vec(-90,48,205),vec(-18,27,118),vec(0,21,78),vec(3,17,52),vec(-1,10,30),vec(2,5,12),
    vec(16,8,7),vec(36,12,8),vec(62,18,10),vec(125,32,12),vec(300,66,-20),vec(560,110,-90)].map(spin),420);
  let site=0,d=1e9;
  const active=spin(vec(3,5,11));
  track.p.forEach((p,i)=>{const v=p.distanceTo(active);if(v<d){d=v;site=i/track.n*track.length}});
  const exit=new Track([vec(-7,18,24),vec(-13,28,20),vec(-22,34,12),vec(-44,54,6),vec(-74,88,10),vec(-122,118,24),vec(-190,150,20),vec(-300,220,-10),vec(-420,400,-60),vec(-400,640,-90)].map(spin),320);

  const cut={value:new T.Vector4(...vec(-.08,.10,.99).applyQuaternion(turn.clone().invert()).toArray(),24)};
  const parts=complex(['polTwo','polStalk']);
  const body=group(protein(parts.polTwo,0x35c9a4,{cut}),protein(parts.polStalk,0x3a9fd8)),polymerase=group(body);
  body.quaternion.copy(turn);
  place(stage,e,'polII',polymerase,spin(vec(20,48,10)),1.7,1,-.49);
  const one=new Cord(260,oldA),two=new Cord(260,oldB),plates=new Swarm(1200,plateGeometry(),.07);
  const pinD=vec(),pinR=vec();
  place(stage,e,'doubleHelix',group(one.mesh,two.mesh,plates.mesh),pinD,1.6,1,.36);
  const message=new Cord(134,rna,{emission:.16}),stubs=new Swarm(140,plateGeometry(),.1);
  place(stage,e,'preRNA',group(message.mesh,stubs.mesh),pinR,1.6,-1,-.34);
  const spark=orb(3.4,0xffd84e);
  stage.add(spark);
  supply(stage,e,6,[palette.A,palette.U,palette.G,palette.C],[vec(40,-150,130),vec(20,-90,80),vec(8,-34,34),vec(3,4,12)].map(spin),2.8);

  // A stretch of packed chromatin hangs behind the active gene.
  const fiber=group(),histones=complex(['histones']).histones;
  const wrapA=points(guides.nucleosomeI),wrapB=points(guides.nucleosomeJ);
  for(let i=0;i<5;i++) {
    const a=new Cord(146,oldA),b=new Cord(146,oldB),bead=group(protein(histones,[0x8d74e8,0xb06ae0][i%2]),a.mesh,b.mesh);
    a.set(wrapA,2.4);b.set(wrapB,2.4);
    bead.position.set(-250+i*128,(i%2?46:-36)-150,-230-24*i);
    bead.rotation.set(.5+i*.9,.6*i,.4*i);
    fiber.add(bead);
    const spun=bead.rotation.y;
    e.animate(t=>{bead.rotation.y=spun+.12*Math.sin(t*TAU/14+i);bead.position.z=-230-24*i+5*Math.sin(t*TAU/14*2+i*2)});
  }
  fiber.traverse(o=>o.userData.scenery=true);
  stage.add(fiber);

  const rate=84/14,span=84,text=sequence(span,97),here=spot(),hybrid=8.5,bubble=11;
  const sideways=vec();
  e.animate(t=>{
    // The enzyme advances one base at a time.
    const step=t*rate,shift=step-.115*Math.sin(step*TAU);
    const a=[],b=[],r=[];
    const from=Math.ceil(shift-92),to=Math.floor(shift+92);
    for(let i=from;i<=to;i++) {
      const u=i-shift,s=site+u*RISE;
      track.at(s,here);
      const open=smooth((u+bubble+2)/4)*(1-smooth((u-1)/3)),angle=i*TURN+1.1;
      const base=text[at(i,span)],mate=pairOf[base],axis=here.t.clone();
      const p=around(here,angle,mix(RADIUS,7.5,open)),q=around(here,angle+GROOVE,RADIUS);
      // The coding strand swings aside while its partner is read.
      sideways.copy(here.v).multiplyScalar(17).addScaledVector(here.u,12).add(here.p);
      q.lerp(sideways,open);
      a.push(p);b.push(q);
      // Paired bases meet in the middle. Open ones point to the center.
      const inner=around(here,angle,RADIUS*.62),w=around(here,angle+GROOVE,RADIUS*.62),mid=inner.clone().lerp(w,.5);
      plates.plate(inner.lerp(p,open),mid.clone().lerp(here.p.clone().lerp(p,.25),open),axis,6.2,1.3,palette[base]);
      plates.plate(mid.lerp(q.clone().lerp(here.p,.33),open),w.lerp(q,open),axis,mix(6.2,4.8,open),1.3,palette[mate]);
    }
    // The chain ends at the active site itself, between two whole bases.
    for(let k=-1,i=shift;i>shift-128;i=Math.floor(shift)-++k) {
      const u=i-shift;
      track.at(site+Math.min(0,u)*RISE,here);
      const p=around(here,i*TURN+1.1+GROOVE,RADIUS*.92),axis=here.t.clone(),leave=smooth((-u-hybrid+1.5)/3.5);
      const inner=here.p.clone();
      if(leave>0) {
        const s=Math.max(0,-u-hybrid)*5.2;
        exit.at(s,here);
        const loose=smooth(s/120),w=around(here,i*1.02,mix(2.5,13,loose));
        w.addScaledVector(here.u,9*loose*Math.sin(i*.33+t*TAU/7));
        p.lerp(w,leave);
        inner.lerp(around(here,i*1.02,mix(9,21,loose)),leave);
      }
      r.push(p);
      if(k<0)continue;
      const grown=smooth((u+128)/9)*smooth(-u/.7)+.004,base=text[at(i,span)];
      stubs.plate(p,p.clone().lerp(inner,.72*grown),axis,5*grown,1.4,palette[base==='A'?'U':pairOf[base]]);
    }
    one.set(a,2.4);two.set(b,2.4);plates.flush();message.set(r,i=>2.7*smooth((r.length-2-i+at(shift,1))/9));stubs.flush();
    polymerase.position.y=.6*Math.sin(step*TAU);
    spark.position.copy(active);
    spark.scale.setScalar(.55+.4*Math.sin(step*TAU));
    pinD.copy(track.at(site+150,here).p);pinR.copy(exit.at(150,here).p);
  });
  return e;
}

// The message starts with the first codons of human insulin, followed here by
// a stop codon to keep the example short.
const start='GCCGCCACC',codons=['AUG','GCC','CUG','UGG','AUG','CGC','CUC','CUG','CCC','CUG','CUG','GCG','UAA'];
export const peptide='MALWMRLLPLLA';
const acids={M:0xffd257,A:0x9fe0ff,L:0x58d8a0,W:0xb88bff,R:0x5f8dff,P:0xff8fc4};
export function translationScene() {
  const e=new Exhibit('translation',24);
  e.radius=1.30;
  const scale=124,stage=molecularStage(e,scale);
  stage.position.y=-.34;
  crowd(e,scale,[{names:['large','small'],colors:[0x4c4a9a,0x2c6d96],weight:1},{names:['trnaA'],colors:[0x2a8f88],weight:2.4},
    {names:['ubiquitin'],colors:[0x7a5a9a],weight:2},{names:['clamp'],colors:[0x3a5f96],weight:1}],{seed:47,count:34});
  const open={value:new T.Vector4(0,.677,.736,400)},window={value:new T.Vector4(0,.10,.995,400)};
  const parts=complex(['large','largeRNA','small','smallRNA']);
  const large=group(protein(parts.largeRNA,0x7f63ee,{cut:open}),protein(parts.large,0xb98cf5,{cut:open}));
  const small=group(protein(parts.smallRNA,0x2f8fd4,{cut:window}),protein(parts.small,0x74c8f2,{cut:window}));
  place(stage,e,'subunits',group(large,small),vec(-62,120,40),1.45,-1,-.41);
  const track=new Track([vec(-560,-70,90),vec(-330,-34,60),vec(-190,-20,12),vec(-110,-14,-26),vec(-64,-2,-32),vec(-33.6,4.8,-19.8),
    vec(-18,6.6,-11),vec(-6.8,4.6,-8),vec(4,1,-7),vec(14,-6,-8),vec(26,-17,-10),vec(46,-34,-9),vec(82,-48,2),vec(160,-54,20),vec(330,-66,50),vec(560,-100,70)],420);
  const guide=guides.trnaStep,step={q:new T.Quaternion(...guide.slice(0,4)),p:vec(...guide.slice(4))};
  const chainTo=(a,b)=>({q:a.q.clone().multiply(b.q),p:b.p.clone().applyQuaternion(a.q).add(a.p)});
  const A={q:new T.Quaternion(),p:vec()},P=step,E=chainTo(step,step);
  const far=(site,offset,axis,angle)=>({q:new T.Quaternion().setFromAxisAngle(vec(...axis).normalize(),angle).multiply(site.q),p:site.p.clone().add(vec(...offset))});
  const arriveA=far(A,[230,70,150],[.3,1,.4],1.5),arriveP=far(P,[90,190,170],[1,.2,.3],1.2),leave=far(E,[-250,120,150],[.4,1,.2],-1.5);
  // The first codon sits in the P site when the large subunit joins.
  const near=p=>{let best=0,d=1e9;track.p.forEach((q,i)=>{const v=q.distanceTo(p);if(v<d){d=v;best=i}});return best/track.n*track.length};
  const siteP=near(vec(-7,4.6,-8)),spacing=(near(vec(12,-5,-8))-siteP)/3;
  const tip=vec(...guides.trnaEnds[3]);

  const tape=new Cord(200,rna,{emission:.14}),letters=new Swarm(200,plateGeometry(),.12);
  const pinM=vec(),pinC=vec(),pinT=vec();
  place(stage,e,'message',group(tape.mesh,letters.mesh),pinM,1.6,-1,.34);
  const shape=complex(['trnaA']).trnaA,adaptors=group(),carriers=codons.slice(0,-1).map((c,i)=>{
    const g=group(protein(shape,0x2fd6a8,{emission:.10})),acid=orb(4.6,acids[peptide[i]]);
    acid.position.copy(tip);
    g.add(acid);adaptors.add(g);
    return {g,acid};
  });
  place(stage,e,'trna',adaptors,pinT,2.0,1,.36);
  // The chain follows the measured tunnel through the large subunit.
  const tunnel=new Track([vec(10,72,-22),tip.clone(),vec(6,90,-42),vec(-4,110,-62),vec(-16,132,-82),vec(-24,156,-100),vec(-26,190,-112),vec(-14,240,-96),vec(20,320,-60),vec(60,470,0)],260);
  const mouth=tunnel.length*tunnel.p.reduce((b,p,i)=>p.distanceTo(tip)<tunnel.p[b].distanceTo(tip)?i:b,0)/tunnel.n;
  const thread=new Cord(16,0xe9b98a,{emission:.10}),residues=new Swarm(14,new T.IcosahedronGeometry(1,3),.16);
  place(stage,e,'polypeptide',group(thread.mesh,residues.mesh),pinC,1.9,1,-.13);

  const cycle=1.5,begin=2.6,whole=start+codons.join(''),n=whole.length,here=spot(),lap=TAU/n;
  const pose=(g,a,b,f)=>{g.position.lerpVectors(a.p,b.p,f);g.quaternion.slerpQuaternions(a.q,b.q,f)};
  const beat=(t,c)=>begin+c*cycle;
  e.animate((_,f)=>{
    const t=f*e.duration,end=beat(0,12);
    const joined=smooth((t-.7)/1.7)*(1-smooth((t-end-.5)/2.3));
    // Completed translocations, then a pause before the next start codon.
    let moved=0;
    for(let c=0;c<12;c++)moved+=smooth((t-beat(0,c)-.92)/.46);
    const scan=smooth((t-end-.9)/2.4)*.5+smooth(t/1.5)*.5-.5;
    const shift=moved*3+scan*12;
    const gap=1-joined;
    large.position.set(-26*gap,205*gap,-150*gap);
    large.rotation.set(-.30*gap,.22*gap,.20*gap);
    // Subunits ratchet a few degrees as the message advances.
    const phase=clamp((t-begin)/cycle),beatNow=(t-begin)/cycle%1;
    small.rotation.z=phase>0&&t<end?.045*Math.sin(Math.PI*smooth((beatNow-.45)/.5))**2:0;
    const view=smooth((t-1.6)/1.6)*(1-smooth((t-end-.1)/1.5));
    open.value.w=mix(230,37,view);window.value.w=mix(110,15,view);

    const line=[],reach=74;
    for(let i=Math.ceil(shift-reach);i<=shift+reach;i++) {
      const s=siteP+(i-1-shift)*spacing;
      track.at(s,here);
      const inside=Math.exp(-(((i-2.5-shift)/9)**2)),slack=1-inside;
      const p=here.p.clone().add(vec(0,slack*(7*Math.sin(i*2*lap+t*TAU/12)+4*Math.sin(i*4*lap-t*TAU/8)),slack*9*Math.cos(i*2*lap+t*TAU/12)));
      line.push(p);
      const up=vec(0,1,.25).projectOnPlane(here.t).normalize();
      up.applyAxisAngle(here.t,(1-inside)*(.8*Math.sin(i*5*lap)));
      const base=whole[at(i+start.length,n)];
      letters.plate(p.clone().addScaledVector(up,1),p.clone().addScaledVector(up,10.5),here.t,4.4,1.6,palette[base]);
    }
    tape.set(line,2.5);letters.flush();

    carriers.forEach(({g,acid},c)=>{
      const mine=beat(0,c),before=mine-cycle;
      let show=1;
      if(c===0) {
        pose(g,arriveP,P,smooth((t-.15)/1.5));
        show=smooth(t/.6);
      } else {
        pose(g,arriveA,A,smooth((t-before+.35)/.95));
        const f=smooth((t-before-.92)/.46);
        if(f>0)pose(g,A,P,f);
        show=smooth((t-before+.35)/.4);
      }
      const e1=smooth((t-mine-.92)/.46),out=smooth((t-mine-cycle-.05)/1.25);
      if(e1>0)pose(g,P,E,e1);
      if(out>0){pose(g,E,leave,out);show=1-smooth((out-.62)/.38)}
      g.scale.setScalar(Math.max(1e-4,show));
      g.visible=show>.002;
      // Its amino acid joins the chain when the bond forms.
      const joinedChain=c===0?mine-.5:before+.80;
      acid.visible=t<joinedChain;
      if(c===Math.max(0,Math.min(11,Math.floor((t-begin)/cycle+.6))))pinT.copy(vec(6,36,8).applyQuaternion(g.quaternion).add(g.position));
    });

    // Peptide bonds pass the whole chain to the newest amino acid.
    let length=t>begin-.5?1:0;
    for(let c=1;c<12;c++)length+=smooth((t-beat(0,c-1)-.74)/.18);
    const release=smooth((t-end-.05)/2.0),count=Math.ceil(length-1e-6),beadsAt=[];
    const free=release*300;
    for(let i=0;i<count;i++) {
      const s=mouth+(length-1-i)*8.7+free;
      tunnel.at(Math.max(0,s),here);
      const sway=clamp((s-150)/120);
      const p=here.p.clone().add(vec(11*sway*Math.sin(i*1.9+t*.7),5*sway*Math.cos(i*2.3+t*.6),11*sway*Math.cos(i*1.6-t*.5)));
      beadsAt.push(p);
      const size=4.7*(1-smooth((release-.70)/.30))*Math.min(1,length-i+.0001);
      residues.add(p,null,Math.max(.001,size),acids[peptide[i]]);
      if(i===0)pinC.copy(p);
    }
    if(!count)pinC.copy(tip);
    residues.flush();
    thread.set(count>1?beadsAt:[],1.9*(1-smooth((release-.70)/.30))+.001);
    pinM.copy(track.at(siteP-150,here).p);
  });
  return e;
}
