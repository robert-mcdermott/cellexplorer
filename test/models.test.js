import test from 'node:test';
import assert from 'node:assert/strict';
import {factories, modes, caption} from '../src/processes.js';
import {divisionState, stages} from '../src/division.js';
import {views, scenes} from '../src/ui.js';
import {catalog} from '../src/catalog.js';
import {dispose} from '../src/world.js';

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
  const aligned=divisionState(.41);
  assert.equal(aligned.align,1);
  assert.equal(aligned.envelope,0);
  assert.equal(aligned.split,0);
  assert.equal(divisionState(.61).reform,0);
  assert.equal(divisionState(.70).split,1);
  let previous=1;
  for(let i=0;i<=100;i++){
    const s=divisionState(i/100);
    assert.ok(s.neck<=previous&&s.neck>=0);
    if(s.neck===0)assert.equal(s.reform,1);
    previous=s.neck;
  }
  const daughters=divisionState(.99);
  assert.equal(daughters.neck,0);
  assert.ok(daughters.separation>daughters.radius);
  assert.ok(Math.abs(2*daughters.radius**3-1)<.003);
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

test('chromosome pairs travel to opposite daughters',()=>{
  const scene=factories.division();
  const {node}=scene.parts.find(p=>p.key==='chromosomes');
  scene.update(scene.duration*.41);
  const chromatids=node.children.filter(c=>c.isGroup);
  const kinetochores=node.children.find(c=>c.isInstancedMesh);
  assert.equal(chromatids.length,12);
  assert.equal(kinetochores.count,12);
  for(const c of chromatids)assert.ok(Math.abs(c.position.x)<.03);
  scene.update(scene.duration*.68);
  for(const side of [-1,1]){
    assert.equal(chromatids.filter(c=>c.position.x*side>.6).length,6);
  }
  dispose(scene.root);
});
