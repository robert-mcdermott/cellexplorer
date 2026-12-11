import {motorScene,breakdownScene,uptakeScene} from './traffic.js';
import {replicationScene,transcriptionScene,translationScene} from './genetics.js';
import {transportScene,energyScene} from './metabolism.js';
import {divisionScene,divisionState} from './division.js';
import {cellScene} from './cell.js';
export const factories={
  cell:cellScene,motor:motorScene,uptake:uptakeScene,breakdown:breakdownScene,replication:replicationScene,transcription:transcriptionScene,
  translation:translationScene,transport:transportScene,energy:energyScene,division:divisionScene
};
export const modes={
  replication:['replication','transcription'],
  transcription:['replication','transcription'],
  translation:['translation','breakdown'],breakdown:['translation','breakdown'],
  ...Object.fromEntries(['transport','uptake','motor'].map(k=>[k,['transport','uptake','motor']]))
};
export const captions={
  replication:'The fork advances to the right. Both new strands grow 5′ to 3′. One grows continuously, the other in short fragments.',
  transcription:'DNA opens briefly at RNA polymerase II. One strand guides a new RNA message as the double helix closes behind it.',
  translation:'The ribosome reads RNA three letters at a time. Transfer RNAs deliver amino acids that join the growing chain.',
  transport:'Follow a secreted protein from the rough ER through the Golgi. A vesicle fuses with the cell surface and releases its cargo.',
  motor:'Kinesin uses ATP to step along a microtubule. Its two heads take turns holding the track as it carries a vesicle.',
  uptake:'A receptor brings cargo into an endosome. The receptor returns to the surface while the cargo travels to a lysosome.',
  breakdown:'The proteasome removes a ubiquitin tag, unfolds the marked protein and cuts the chain into short peptides.',
  energy:'The respiratory chain pumps protons out of the matrix. Their return through ATP synthase drives the production of ATP.'
};
export function caption(id,f) {
  if(id==='division'){
    const [,title,text]=divisionState(f).stage;
    return '<strong>'+title+'</strong> '+text;
  }
  return captions[id]||'';
}
