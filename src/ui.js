const icons={
  cell:'<path d="M3 9Q5 2 12 3t9 7q2 8-6 11Q7 23 4 17Q1 13 3 9Z"/><circle cx="11" cy="12" r="4"/><path d="M16 8h.1M17 15h.1M10 18h.1"/>',
  dna:'<path d="M4 2c0 16 16 4 16 20M4 22C4 6 20 18 20 2M4 5h16M4 19h16M6 9h12M6 15h12" transform="rotate(37 12 12)"/>',
  transport:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M3 12q1 8 8 8m-3-3 3 3-3 3M21 12q-1-8-8-8m3 3-3-3 3-3"/>',
  protein:'<circle cx="12" cy="4" r="2.5"/><circle cx="5" cy="12" r="3"/><circle cx="14" cy="18" r="3.5"/><circle cx="19.5" cy="10" r="2.4"/><path d="m10 6-3 4m7-4 4 3m0 3-2 3m-5 2-4-3"/>',
  energy:'<path d="m14 2-11 12h8l-1 8 11-13h-8Z"/>',
  division:'<path d="M6 5a7 7 0 0 0 2 14c3 0 3-2 6-1a7 7 0 1 0 0-12c-3 1-4-2-8-1Z"/><circle cx="8" cy="12" r="2.3"/><circle cx="16.5" cy="12" r="2"/>',
  play:'<path fill="currentColor" stroke="none" d="M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1Z"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  plus:'<path d="M5 12h14m-7-7v14"/>',
  minus:'<path d="M5 12h14"/>',
  reset:'<path d="M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3"/><circle cx="12" cy="12" r="4"/>',
  help:'<circle cx="12" cy="12" r="9.3"/><path d="M9.4 9a2.7 2.7 0 1 1 4.5 2c-1 .8-1.9 1-1.9 2.4m0 3h.01"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  shrink:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h.5M3 12h.5M3 18h.5" stroke-width="2.3"/>',
  down:'<path d="m6 9 6 6 6-6"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>',
  tag:'<path d="m3 4 8-1 10 10-8 8L3 11Z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  move:'<path d="M16 5c4 1 6 4 6 7q0 6-10 6T2 12q0-5 9-7m-3-3 3 3-3 3"/><circle cx="12" cy="12" r="2"/>',
  back:'<path d="M4 12h16M10 6l-6 6 6 6"/>',
};
export const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
export const views=[
  ['cell','Whole cell','cell'],
  ['replication','DNA & RNA','dna'],
  ['translation','Proteins','protein'],
  ['transport','Transport','transport'],
  ['energy','Energy','energy'],
  ['division','Division','division']
];
export const scenes={
  cell:['Human cell','Interphase'],
  replication:['DNA replication','Nucleus · S phase'],
  transcription:['Transcription','Nucleus · Interphase'],
  translation:['Translation','Cytoplasm'],
  transport:['Protein transport','Secretory pathway'],
  motor:['Molecular motors','Cytoskeleton'],uptake:['Endocytosis','Cell surface'],
  breakdown:['Protein breakdown','Cytosol'],
  energy:['ATP synthesis','Mitochondrion'],
  division:['Cell division','M phase'],
};
export const $=s=>document.querySelector(s);
export const action=(el,id,text)=>{
  el.innerHTML=icon(id);
  el.title=text;
  el.setAttribute('aria-label',text);
};
export const closeBtn=`<button class="close" aria-label="Close">${icon('close')}</button>`;
