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
  translation:'The ribosome reads RNA three letters at a time. Each transfer RNA delivers the next amino acid. This chain is the start of human insulin.',
  transport:'Follow a secreted protein from the rough ER through the Golgi. A vesicle fuses with the cell surface and releases its cargo.',
  motor:'Kinesin walks along a microtubule, 8 nanometers a step. Its two heads take turns holding the track as it carries a vesicle.',
  uptake:'A clathrin cage pulls in LDL and its receptors. The receptors return to the surface while LDL travels to a lysosome.',
  breakdown:'The proteasome removes a ubiquitin tag, unfolds the marked protein and cuts the chain into short peptides.',
  energy:'The respiratory chain pumps protons out of the matrix. They return through ATP synthase, which makes three ATP per turn.'
};
export function caption(id,f) {
  if(id==='division'){
    const [,title,text]=divisionState(f).stage;
    return '<strong>'+title+'</strong> '+text;
  }
  return captions[id]||'';
}
