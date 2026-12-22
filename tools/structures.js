// Turn deposited PDB coordinates into the compact shapes used by the models.
//   node tools/structures.js <folder with *.cif.gz files from files.rcsb.org>
// Every shape keeps its measured size: one unit is one angstrom. Neighboring
// residues are averaged into beads, then packed as bytes. The viewer turns the
// beads back into a smooth surface, so no atomic detail is implied.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';

const folder=process.argv[2];
if(!folder) throw Error('Pass the folder that holds the downloaded .cif.gz files');

function load(id) {
  const lines=gunzipSync(readFileSync(join(folder,id+'.cif.gz'))).toString('utf8').split('\n');
  const chains={},ops=[];
  for(let i=0;i<lines.length;i++) {
    if(!lines[i].startsWith('loop_'))continue;
    const cols=[];
    while(lines[++i].startsWith('_'))cols.push(lines[i].trim());
    const [category]=cols[0].split('.'),at=name=>cols.indexOf(category+'.'+name);
    if(category==='_atom_site') {
      const [x,y,z,chain,seq,alt,model,res,name,group]=['Cartn_x','Cartn_y','Cartn_z','auth_asym_id',
        'auth_seq_id','label_alt_id','pdbx_PDB_model_num','label_comp_id','label_atom_id','group_PDB'].map(at);
      for(;!lines[i].startsWith('#');i++) {
        const t=lines[i].split(/\s+/);
        if(+t[model]>1||!'.A'.includes(t[alt])||t[group]==='HETATM')continue;
        const list=chains[t[chain]]??=[];
        let last=list.at(-1);
        if(last?.seq!==t[seq])list.push(last={seq:t[seq],res:t[res],atoms:{},sum:[0,0,0],n:0});
        const p=[+t[x],+t[y],+t[z]];
        last.atoms[t[name].replaceAll('"','')]=p;
        last.n++;p.forEach((v,k)=>last.sum[k]+=v);
      }
    } else if(category==='_pdbx_struct_oper_list') {
      let row=[];
      for(;!lines[i].startsWith('#');i++)row.push(...(lines[i].match(/'[^']*'|"[^"]*"|\S+/g)||[]));
      for(let k=0;k<row.length;k+=cols.length) {
        const get=name=>+row[k+at(name)];
        ops.push([1,2,3].map(r=>[1,2,3].map(c=>get(`matrix[${r}][${c}]`)).concat(get(`vector[${r}]`))));
      }
    }
  }
  for(const list of Object.values(chains))for(const r of list)r.p=r.sum.map(v=>v/r.n);
  return {id,chains,ops};
}

const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>a.map(v=>v/Math.hypot(...a)),scale=(a,s)=>a.map(v=>v*s);
const mean=list=>list.reduce((s,p)=>s.map((v,i)=>v+p[i]),[0,0,0]).map(v=>v/list.length);
const points=(s,ids)=>ids.flatMap(id=>s.chains[id].map(r=>r.p));
const center=(s,ids)=>mean(points(s,ids));

// Right-handed axes: the first direction is exact, the second approximate.
function frame(origin,{x,y,z}) {
  if(y&&x){y=unit(y);x=unit(sub(x,scale(y,dot(x,y))));z=cross(x,y)}
  else if(x&&z){x=unit(x);z=unit(sub(z,scale(x,dot(x,z))));y=cross(z,x)}
  return p=>{const d=sub(p,origin);return [dot(d,x),dot(d,y),dot(d,z)]};
}
// Direction of greatest or least spread, by power iteration.
function principal(list,least=false) {
  const c=mean(list),m=[0,1,2].map(i=>[0,1,2].map(j=>list.reduce((s,p)=>s+(p[i]-c[i])*(p[j]-c[j]),0)/list.length));
  const trace=m[0][0]+m[1][1]+m[2][2];
  if(least)for(let i=0;i<3;i++)for(let j=0;j<3;j++)m[i][j]=(i===j?trace:0)-m[i][j];
  let v=[.4,.7,.6];
  for(let k=0;k<400;k++)v=unit(m.map(r=>dot(r,v)));
  return v;
}

// Rigid motion that best maps one set of points to another (Horn's method).
// Returns a quaternion followed by a translation.
function superpose(from,to) {
  const a=mean(from),b=mean(to),m=[0,1,2].map(i=>[0,1,2].map(j=>from.reduce((t,p,k)=>t+(p[i]-a[i])*(to[k][j]-b[j]),0)));
  const [[xx,xy,xz],[yx,yy,yz],[zx,zy,zz]]=m,n=[
    [xx+yy+zz,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz,xy+yx,zx+xz],
    [zx-xz,xy+yx,yy-xx-zz,yz+zy],[xy-yx,zx+xz,yz+zy,zz-xx-yy]];
  const lift=2*Math.max(...n.map(r=>r.reduce((t,v)=>t+Math.abs(v),0)));
  let q=[1,.1,.1,.1];
  for(let k=0;k<2000;k++)q=unit(q.map((v,i)=>v*lift+n[i].reduce((t,w,j)=>t+w*q[j],0)));
  const [w,x,y,z]=q;
  const turn=p=>[(1-2*(y*y+z*z))*p[0]+2*(x*y-w*z)*p[1]+2*(x*z+w*y)*p[2],
    2*(x*y+w*z)*p[0]+(1-2*(x*x+z*z))*p[1]+2*(y*z-w*x)*p[2],
    2*(x*z-w*y)*p[0]+2*(y*z+w*x)*p[1]+(1-2*(x*x+y*y))*p[2]];
  const error=Math.sqrt(from.reduce((t,p,k)=>t+sub(turn(sub(p,a)),sub(to[k],b)).reduce((u,v)=>u+v*v,0),0)/from.length);
  console.log('tRNA superposition over '+from.length+' phosphates, rmsd '+error.toFixed(2)+' A');
  return [x,y,z,w,...sub(b,turn(a))];
}

const library={};
let beadTotal=0;
function shape(name,s,place,ids,step=2,note) {
  const beads=[],spans=[];
  for(const id of ids) {
    const list=s.chains[id];
    if(!list)throw Error(s.id+' has no chain '+id);
    let count=0;
    for(let i=0;i<list.length;) {
      const part=[list[i++]];
      while(i<list.length&&part.length<step&&Math.hypot(...sub(list[i].p,part.at(-1).p))<12)part.push(list[i++]);
      beads.push(place(mean(part.map(r=>r.p))));count++;
    }
    spans.push(count);
  }
  const low=[0,1,2].map(k=>Math.min(...beads.map(p=>p[k])));
  const size=Math.max(...[0,1,2].map(k=>Math.max(...beads.map(p=>p[k]))-low[k]));
  const bytes=Buffer.from(beads.flatMap(p=>p.map((v,k)=>Math.round((v-low[k])/size*255))));
  const round=v=>+v.toFixed(2);
  library[name]={pdb:s.id.toUpperCase(),step,low:low.map(round),size:round(size),spans,beads:bytes.toString('base64')};
  if(note)library[name].note=note;
  beadTotal+=beads.length;
}
const guides={};
const guide=(name,list)=>guides[name]=list.map(p=>p.map(v=>+v.toFixed(1)));
const phosphates=(s,id,place)=>s.chains[id].map(r=>place(r.atoms.P||r.p));

// ATP synthase. The rotor axis is y, with the catalytic head (matrix) below.
{
  const s=load('8h9s'),ring=['1','2','3','4','5','6','7','8'],mid=center(s,ring);
  const hubs=ring.map(id=>center(s,[id]));
  let y=principal(hubs,true);
  if(dot(y,sub(center(s,['A','B','C','D','E','F']),mid))>0)y=scale(y,-1);
  const place=frame(mid,{y,x:sub(center(s,['O','K']),mid)});
  ['A','B','C'].forEach((id,i)=>shape('synthaseAlpha'+i,s,place,[id],2));
  ['D','E','F'].forEach((id,i)=>shape('synthaseBeta'+i,s,place,[id],2));
  shape('synthaseRing',s,place,ring,1);
  shape('synthaseShaft',s,place,['G','H','I'],1);
  shape('synthaseStator',s,place,['K','L','M','O'],1);
  shape('synthaseChannel',s,place,['N','P','Q','R','S','T'],1);
}
// Respiratory supercomplex I-III2-IV. Membrane normal is y, matrix below.
{
  const s=load('5xth'),ids=Object.keys(s.chains);
  const four=['x','y','z','0','1','2','3','4','5','6','7','8','9'],three=ids.filter(i=>/^A[A-Z]$/.test(i));
  const one=ids.filter(i=>!four.includes(i)&&!three.includes(i));
  const membrane=['i','l','r','m','s','AJ','AV','x','z'];
  const mid=center(s,membrane);
  const place=frame(mid,{y:[0,0,-1],x:sub(center(s,four),center(s,['s','B','A']))});
  shape('complexOne',s,place,one,3);
  shape('complexThree',s,place,three,3);
  shape('complexFour',s,place,four,2);
  // Electrons pass from NADH at the tip of complex I to oxygen at complex IV.
  guide('electrons',['A','M','B','C','s','AJ','AH','y','x'].map(id=>place(center(s,[id]))));
  guide('pumps',['i','r','l','AV','x'].map(id=>place(center(s,[id]))));
}
// Human 80S ribosome. mRNA runs 5' to 3' along x and the large subunit is up.
{
  const s=load('6y0g'),ids=Object.keys(s.chains);
  const large=ids.filter(i=>i[0]==='L'),small=ids.filter(i=>i[0]==='S');
  const trna=['B4','D4'],mrna=s.chains.A4;
  const anticodon=trna.map(id=>s.chains[id].find(r=>r.seq==='35').p);
  const place0=frame(mean(anticodon),{y:sub(center(s,large),center(s,small)),x:sub(mrna.at(-1).p,mrna[0].p)});
  // Order the two transfer RNAs along the message, P site first.
  if(place0(anticodon[0])[0]>place0(anticodon[1])[0])trna.reverse();
  const place=place0;
  shape('large',s,place,large.filter(i=>!/^L[578]$/.test(i)),3);
  shape('largeRNA',s,place,['L5','L7','L8'],1);
  shape('small',s,place,small.filter(i=>i!=='S2'),3);
  shape('smallRNA',s,place,['S2'],1);
  shape('trnaP',s,place,[trna[0]],1);
  shape('trnaA',s,place,[trna[1]],1);
  guide('message',mrna.map(r=>place(r.atoms.P||r.p)));
  // Superpose the A-site tRNA on the P-site tRNA. The same step carries the
  // P-site tRNA on toward the exit site.
  {
    const atom=(id,k)=>s.chains[id].filter(r=>/^\d+$/.test(r.seq)).find(r=>+r.seq===k)?.atoms.P;
    const pairs=Array.from({length:76},(_,k)=>[atom(trna[1],k),atom(trna[0],k)]).filter(([a,b])=>a&&b).map(q=>q.map(place));
    guides.trnaStep=superpose(pairs.map(q=>q[0]),pairs.map(q=>q[1])).map(v=>+v.toFixed(4));
  }
  // Proteins uL22, uL23, uL24 and uL29 surround the polypeptide exit tunnel.
  guide('tunnelExit',[place(center(s,['LX','LY','Lh','LP'].filter(i=>s.chains[i])))]);
  guide('trnaEnds',trna.flatMap(id=>[s.chains[id].find(r=>r.seq==='35').p,s.chains[id].at(-1).p].map(place)));
}
// RNA polymerase II elongation complex. Downstream DNA lies along x.
{
  const s=load('5flm'),{N,T,P}=s.chains;
  const all='ABCDEFGHIJKL'.split('');
  const base=r=>r.atoms.N1||r.p;
  // The RNA 3' end marks the active site; follow the duplex ahead of it.
  const active=P.at(-1).p,pair=T.map(t=>{
    const near=N.map(n=>[Math.hypot(...sub(base(n),base(t))),n]).sort((a,b)=>a[0]-b[0])[0];
    return near[0]<3.6?mean([t.p,near[1].p]):null;
  }).filter(Boolean);
  const far=pair.map(p=>[Math.hypot(...sub(p,active)),p]).sort((a,b)=>a[0]-b[0]);
  const sides=[T[0],T.at(-1)].map(r=>r.p);
  const down=pair.filter(p=>Math.hypot(...sub(p,sides[0]))<Math.hypot(...sub(p,sides[1])));
  const axis=principal(down),dir=dot(axis,sub(mean(down),active))>0?axis:scale(axis,-1);
  const place=frame(active,{x:dir,z:sub(mean(sides),center(s,all))});
  const up=frame(active,{y:sub(center(s,['D','G']),active),x:dir});
  shape('polTwo',s,up,all.filter(c=>!'DG'.includes(c)),2);
  shape('polStalk',s,up,['D','G'],2);
  guide('polTemplate',T.map(r=>up(r.atoms.P||r.p)));
  guide('polCoding',N.map(r=>up(r.atoms.P||r.p)));
  guide('polRNA',P.map(r=>up(r.atoms.P||r.p)));
  void far;void place;
}
// Core human replisome: the CMG helicase around the leading-strand template.
{
  const s=load('7pfo'),mcm=['2','3','4','5','6','7'];
  const hubs=mcm.map(id=>center(s,[id])),mid=mean(hubs);
  let x=principal(hubs,true);
  // Parental DNA enters on the side of the fork protection complex.
  if(dot(x,sub(center(s,['K']),mid))<0)x=scale(x,-1);
  const place=frame(mid,{x,z:cross(x,sub(center(s,['A','B']),mid))});
  shape('mcm',s,place,mcm,3);
  shape('gins',s,place,['C','D','E','F','G'],3);
  shape('polEpsilon',s,place,['A','B'],2);
  shape('forkProtection',s,place,['K','L','Q'],3);
  guide('leadingTemplate',phosphates(s,'M',place));
  guide('laggingTemplate',phosphates(s,'N',place));
}
// Lagging-strand polymerase on its sliding clamp. DNA runs along x.
{
  const s=load('6tny'),clamp=['E','F','G'],hubs=clamp.map(id=>center(s,[id])),mid=mean(hubs);
  let x=principal(hubs,true);
  if(dot(x,sub(center(s,['A']),mid))<0)x=scale(x,-1);
  const place=frame(mid,{x,z:cross(x,sub(center(s,['B','C','D']),mid))});
  shape('polDelta',s,place,['A'],2);
  shape('polDeltaOther',s,place,['B','C','D'],2);
  shape('clamp',s,place,clamp,2);
  guide('deltaPrimer',phosphates(s,'P',place));
  guide('deltaTemplate',phosphates(s,'T',place));
}
{
  const s=load('5exr'),mid=center(s,['A','B','C','D']);
  const place=frame(mid,{x:principal(points(s,['A','B','C','D'])),z:[0,0,1]});
  shape('primase',s,place,['A','B'],3);
  shape('polAlpha',s,place,['C','D'],3);
}
{
  const s=load('1x9n'),mid=center(s,['B','C','D']);
  shape('ligase',s,frame(mid,{x:principal(points(s,['D'])),z:[0,0,1]}),['A'],2);
}
{
  const s=load('1jmc'),x=principal(points(s,['B'])),mid=center(s,['B']);
  shape('rpa',s,frame(mid,{y:sub(center(s,['A']),mid),x}),['A'],2);
}
// Nucleosome. The disk faces z.
{
  const s=load('2cv5'),histones='ABCDEFGH'.split(''),mid=center(s,['I','J']);
  const place=frame(mid,{x:[1,0,0],z:principal(points(s,['I','J']),true)});
  const axis=principal(points(s,['I','J']),true);
  const across=unit(cross(axis,[.3,.9,.2])),upright=cross(axis,across);
  const disk=p=>{const d=sub(p,mid);return [dot(d,across),dot(d,upright),dot(d,axis)]};
  shape('histones',s,disk,histones,1);
  guide('nucleosomeI',phosphates(s,'I',disk));
  guide('nucleosomeJ',phosphates(s,'J',disk));
  void place;
}
// Substrate-engaged 26S proteasome. The channel is x and the cap is at left.
{
  const s=load('6msb'),core=['G','H','I','J','K','L','M'],beta=['N','O','P','Q','R','S','T'];
  const low=t=>t.map(c=>c.toLowerCase()),mid=center(s,[...core,...beta,...low(core),...low(beta)]);
  const place=frame(mid,{x:sub(center(s,low(core)),center(s,core)),z:sub(mid,center(s,['U','V','Y']))});
  shape('alphaNear',s,place,core,2);
  shape('betaNear',s,place,beta,2);
  shape('betaFar',s,place,low(beta),2);
  shape('alphaFar',s,place,low(core),2);
  shape('unfoldase',s,place,'ABCDEF'.split(''),2);
  shape('lid',s,place,['U','V','W','X','Y','Z','a','b','c','d','e','f'],3);
}
{
  const s=load('1ubq'),mid=center(s,['A']);
  shape('ubiquitin',s,frame(mid,{x:[1,0,0],z:[0,0,1]}),['A'],1);
}
{
  const s=load('3zcf'),mid=center(s,['A']);
  shape('cytochromeC',s,frame(mid,{x:[1,0,0],z:[0,0,1]}),['A'],1);
}
// Kinesin on tubulin. The microtubule axis is x (plus end at right) and the
// protofilament faces +y, measured from the axis of the original tube.
{
  const s=load('3j8y'),tubulin=center(s,['A','B']);
  const y=unit([tubulin[0],tubulin[1],0]),mid=[tubulin[0],tubulin[1],tubulin[2]];
  const place=frame(mid,{y,x:[0,0,1]});
  shape('alphaTubulin',s,place,['A'],3);
  shape('betaTubulin',s,place,['B'],3);
  shape('kinesin',s,place,['K'],1);
}
{
  const s=load('1n7d'),mid=center(s,['A']);
  const y=principal(points(s,['A']));
  shape('receptor',s,frame(mid,{y,x:[1,.2,0]}),['A'],2);
}
// Clathrin coat. Nine heavy chains and the symmetry of the whole barrel.
{
  const s=load('1xi4'),heavy='ABCDEFGHI'.split('');
  const apply=(m,p)=>m.map(r=>r[0]*p[0]+r[1]*p[1]+r[2]*p[2]+r[3]);
  const ops=s.ops.filter((m,i)=>s.ops.findIndex(o=>JSON.stringify(o)===JSON.stringify(m))===i);
  const all=ops.flatMap(m=>points(s,heavy).map(p=>apply(m,p))),mid=mean(all);
  heavy.forEach((id,i)=>shape('clathrin'+i,s,p=>sub(p,mid),[id],10));
  guides.clathrinSymmetry=ops.map(m=>{
    const shift=sub(apply(m,mid),mid);
    return m.flatMap((r,k)=>[...r.slice(0,3),shift[k]].map(v=>+v.toFixed(4)));
  });
}

const text='// Generated by tools/structures.js from Protein Data Bank entries. Do not edit.\n'+
  '// Lengths are in angstroms. PDB data are free of copyright restrictions (CC0 1.0).\n'+
  'export const shapes='+JSON.stringify(library).replaceAll('},"','},\n"')+';\n'+
  'export const guides='+JSON.stringify(guides).replaceAll(']],"',']],\n"')+';\n';
writeFileSync(new URL('../src/structures.js',import.meta.url),text);
console.log(Object.keys(library).length+' shapes, '+beadTotal+' beads, '+Math.round(text.length/1024)+' KB');
for(const [k,v] of Object.entries(library))console.log(k.padEnd(18),v.pdb,v.low.map(Math.round).join(','),'size',Math.round(v.size),'beads',v.spans.reduce((a,b)=>a+b));
