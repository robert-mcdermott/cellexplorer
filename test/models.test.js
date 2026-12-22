import test from 'node:test';
import assert from 'node:assert/strict';
import {factories, modes, caption} from '../src/processes.js';
import {divisionState, stages} from '../src/division.js';
import {views, scenes} from '../src/ui.js';
import {catalog} from '../src/catalog.js';
import {structures} from '../src/about.js';
import {shapes} from '../src/structures.js';
import {dispose} from '../src/world.js';
import {readFile} from 'node:fs/promises';
import {stamp} from '../tools/stamp.js';

// The shared noise texture needs a canvas to receive pixel data. Everything
// else here uses the actual model geometry and animation code without a GPU.
globalThis.document={
  createElement(name){
    assert.equal(name,'canvas');
    return {getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData(){}
    })};
  }
};

test('the navigation and structure links reach all the scenes',()=>{
  const ids=views.flatMap(([id])=>modes[id]||[id]);
  assert.deepEqual(ids.sort(),Object.keys(factories).sort());
  for(const id of ids) {
    assert.ok(scenes[id]?.[0]);
    if(id!=='cell')assert.ok(caption(id,.1).length>20);
  }
  for(const [name,color,description,related] of Object.values(catalog)) {
    assert.ok(name.length>2);
    assert.match(color,/^#[0-9a-f]{6}$/i);
    assert.ok(description.length>50,name);
    if(related)assert.ok(ids.includes(related),name);
  }
});

test('chromosome separation precedes envelope reassembly and cell separation',()=>{
  assert.deepEqual(stages.map(([start])=>divisionState(start).stage),stages);
  const aligned=divisionState(.34);
  assert.equal(aligned.align,1);
  assert.equal(aligned.condense,1);
  assert.equal(aligned.envelope,0);
  assert.equal(aligned.split,0);
  assert.equal(divisionState(.53).reform,0);
  assert.equal(divisionState(.54).split,1);
  let previous=1;
  const whole=divisionState(0).shape.volume;
  for(let i=0;i<=84;i++){
    const s=divisionState(i/100);
    assert.ok(s.neck<=previous+1e-9&&s.neck>=0);
    if(s.neck===0)assert.equal(s.reform,1);
    // Volume is shared out, never gained or lost, until the daughter grows.
    assert.ok(Math.abs(s.radius**3*s.shape.volume-whole)<1e-9);
    assert.equal(s.growth,0);
    previous=s.neck;
  }
  const daughters=divisionState(.84);
  assert.equal(daughters.neck,0);
  assert.ok(daughters.separation>daughters.radius);
  assert.ok(Math.abs(2*daughters.radius**3-1)<.01);
  assert.equal(divisionState(.999).growth,1);
});

for(const [id,create] of Object.entries(factories)) {
  test(id+' has valid geometry, selectable parts and a seekable animation',()=>{
    const scene=create();
    assert.equal(scene.id,id);
    assert.ok(scene.duration>0);
    const keys=scene.parts.map(p=>p.key);
    if(id==='cell')assert.equal(keys.length,21);
    assert.equal(new Set(keys).size,keys.length);
    const seen=new Set();
    const checked=new WeakMap();
    function validate(buffer) {
      if(!buffer||checked.get(buffer)===buffer.version)return;
      checked.set(buffer,buffer.version);
      assert.ok(buffer.array.every(Number.isFinite),id+' has invalid vertex or instance data');
    }
    for(const f of [...Array.from({length:65},(_,i)=>i/64),.92,.114,.62,0]){
      scene.update(scene.duration*f);
      scene.root.updateMatrixWorld(true);
      scene.root.traverse(node=>{
        assert.ok(node.matrixWorld.elements.every(Number.isFinite));
        if(node.userData.key)assert.ok(keys.includes(node.userData.key),node.userData.key);
        if(node.geometry) {
          validate(node.geometry.attributes.position);
          validate(node.geometry.attributes.normal);
        }
        if(node.isInstancedMesh) {
          assert.ok(node.count>=0&&node.count<=node.instanceMatrix.count);
          validate(node.instanceMatrix);
        }
      });
      for(const part of scene.parts){
        assert.ok(catalog[part.key],part.key);
        assert.ok(scene.root.getObjectById(part.node.id));
        const pin=typeof part.anchor==='function'?part.anchor():part.anchor;
        assert.ok(part.node.localToWorld(pin.clone()).toArray().every(Number.isFinite));
        if(!part.show||part.show())seen.add(part.key);
      }
    }
    assert.deepEqual(seen,new Set(keys));
    dispose(scene.root);
  });
}

test('all 46 chromosomes divide equally between the daughters',()=>{
  const scene=factories.division();
  const {centromeres}=scene.parts.find(p=>p.key==='chromosomes').node.userData;
  assert.equal(centromeres.length,92);
  scene.update(scene.duration*.34);
  for(const c of centromeres)assert.ok(Math.abs(c.x)<.06);
  scene.update(scene.duration*.55);
  for(const side of [0,1]){
    const set=centromeres.filter((_,i)=>i%2===side);
    assert.equal(set.filter(c=>c.x*(side?1:-1)>.45).length,46);
  }
  dispose(scene.root);
});

test('index.html names the current version of every file',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.ok(html===await stamp(html),'A file has changed since index.html was stamped. Run: npm run stamp');
});

test('every measured structure in use is credited',()=>{
  const used=new Set(Object.values(shapes).map(s=>s.pdb));
  assert.deepEqual(used,new Set(structures.map(([id])=>id)));
});

// A particle's random rhythm must come from where it rests. If the shader takes
// it from a point that is already moving, the particle jumps on every frame.
test('drifting particles keep one rhythm',()=>{
  let checked=0;
  for(const create of Object.values(factories)) {
    const scene=create();
    scene.root.traverse(({isPoints,material})=>{
      if(!isPoints||!material.uniforms.drift?.value)return;
      const seeds=[...material.vertexShader.matchAll(/=\s*vec3\((hash\(.*)\)\*6\.283/g)].map(m=>m[1]);
      assert.ok(seeds.length);
      for(const seed of seeds)assert.doesNotMatch(seed,/(?<!\w)p\.[xyz]/);
      checked++;
    });
    dispose(scene.root);
  }
  assert.ok(checked>0);
});

// Compare what is visible just before and just after a loop restarts. Objects
// may trade places, so each one is matched with its nearest counterpart.
function visible(scene,t) {
  scene.update(t);
  scene.root.updateMatrixWorld(true);
  const found=[],p=scene.root.position.clone();
  scene.root.traverseVisible(node=>{
    if(!node.isInstancedMesh)return;
    const {array}=node.instanceMatrix,{elements:w}=node.matrixWorld;
    node.geometry.boundingSphere||node.geometry.computeBoundingSphere();
    for(let i=0;i<node.count;i++) {
      const o=i*16,size=Math.hypot(array[o],array[o+1],array[o+2])*Math.hypot(w[0],w[1],w[2])*node.geometry.boundingSphere.radius;
      p.fromArray(array,o+12).applyMatrix4(node.matrixWorld);
      // Ignore specks and anything beyond the edge of a wide screen.
      if(size>.006&&Math.abs(p.x)<4&&Math.abs(p.y)<3.5)found.push([p.x,p.y,p.z,size]);
    }
  });
  return found;
}
for(const [id,create] of Object.entries(factories)) {
  test(id+' repeats without a visible jump',()=>{
    const scene=create(),frame=1/60;
    const before=visible(scene,scene.duration-frame/2),after=visible(scene,scene.duration+frame/2);
    const cells=new Map(),key=(x,y,z)=>Math.round(x*10)+','+Math.round(y*10)+','+Math.round(z*10);
    for(const q of before){const k=key(...q);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(q)}
    for(const [x,y,z,size] of after) {
      let near=Infinity;
      for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)
        for(const q of cells.get(key(x+i/10,y+j/10,z+k/10))||[])near=Math.min(near,Math.hypot(x-q[0],y-q[1],z-q[2]));
      assert.ok(near<.05,`${id}: an object of size ${size.toFixed(3)} at ${[x,y,z].map(v=>v.toFixed(2))} moved ${near.toFixed(3)}`);
    }
    dispose(scene.root);
  });
}
