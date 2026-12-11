import {replicationScene,transcriptionScene,translationScene} from './genetics.js';
import {transportScene,energyScene} from './metabolism.js';
import {divisionScene,divisionState} from './division.js';
import {cellScene} from './cell.js';
export const factories={
  cell:cellScene,replication:replicationScene,transcription:transcriptionScene,
  translation:translationScene,transport:transportScene,energy:energyScene,division:divisionScene
};
export const modes={
  replication:['replication','transcription'],
  transcription:['replication','transcription'],
  translation:['translation','transport'],
  transport:['translation','transport']
};
export const captions={
  replication:'The fork advances to the right. Both new strands grow 5′ to 3′. One grows continuously, the other in short fragments.',
  transcription:'DNA opens briefly at RNA polymerase II. One strand guides a new RNA message as the double helix closes behind it.',
  translation:'The ribosome reads RNA three letters at a time. Transfer RNAs deliver amino acids that join the growing chain.',
  transport:'Follow a secreted protein from the rough ER through the Golgi. A vesicle fuses with the cell surface and releases its cargo.',
  energy:'The respiratory chain pumps protons out of the matrix. Their return through ATP synthase drives the production of ATP.'
};
export function caption(id,f) {
  if(id==='division'){
    const [,title,text]=divisionState(f).stage;
    return '<strong>'+title+'</strong> '+text;
  }
  return captions[id]||'';
}
