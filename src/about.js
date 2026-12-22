import {closeBtn} from './ui.js';
// Every measured structure used in the molecular views.
export const structures=[
  ['7PFO','Replisome core'],['6TNY','DNA polymerase delta and clamp'],['5EXR','Primase complex'],['1X9N','DNA ligase 1'],
  ['1JMC','Replication protein A'],['2CV5','Nucleosome'],['5FLM','RNA polymerase II'],['6Y0G','Ribosome with tRNA'],
  ['5XTH','Respiratory supercomplex'],['8H9S','ATP synthase'],['3ZCF','Cytochrome c'],['6MSB','26S proteasome'],
  ['1UBQ','Ubiquitin'],['3J8Y','Kinesin on a microtubule'],['1XI4','Clathrin coat'],['1N7D','LDL receptor'],
];
export const about=closeBtn+`
  <div class="eyebrow">About the model</div>
  <h2>Cell Explorer</h2>
  <p>Explore a generalized human somatic cell. The whole-cell view shows interphase. The other views follow selected processes at different scales and times. DNA replication occurs in S phase, before mitosis.</p>
  <h3>Move around</h3>
  <p>Drag to rotate. Scroll or pinch to zoom. Shift-drag, right-drag or use two fingers to pan. Select a label, a model or a name in the structure list to inspect it. The reset button restores the view.</p>
  <p>Use the time slider in process views to watch any moment again. Space toggles playback, arrows rotate, + and − zoom, L toggles labels, R resets and Esc closes a panel.</p>
  <h3>What the animation represents</h3>
  <p>The main proteins in the molecular views are measured structures at their true relative sizes. DNA keeps its real width, spacing and twist. Scale bars apply to the subject in focus, because the view has perspective.</p>
  <p>Other parts are illustration. Colors, timing and counts are chosen for clarity, and many steps are left out. Real molecules move far faster, jostle at random and work in even more crowded surroundings. Lipids, adapters, enzymes and LDL are simplified. The whole-cell scale assumes a diameter of about 20 µm, and small objects there are enlarged.</p>
  <p>Actual human cells differ in shape and organelle content. Some never divide. The division view shows all 46 chromosomes of a female cell, then follows one daughter into its next division.</p>
  <h3>Molecular structures</h3>
  <p>Surfaces are computed from entries in the Protein Data Bank, which are free to use under CC0. Most are human proteins. Clathrin and RNA polymerase II come from cattle, and tubulin from pigs.</p>
  <div class="structures">${structures.map(([id,name])=>`<a href="https://www.rcsb.org/structure/${id}"><b>${id}</b> ${name}</a>`).join('')}</div>
  <h3>Further reading</h3>
  <div class="sources">
    <a href="https://openstax.org/books/anatomy-and-physiology-2e/pages/3-2-the-cytoplasm-and-cellular-organelles">OpenStax · Cellular organelles</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK26932/">Molecular Biology of the Cell · Nuclear transport</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK26850/">Molecular Biology of the Cell · DNA replication</a>
    <a href="https://www.genome.gov/about-genomics/fact-sheets/Transcriptome-Fact-Sheet">NHGRI · The transcriptome</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK26829/">Molecular Biology of the Cell · Translation</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK9889/">The Cell · Endoplasmic reticulum</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK9885/">The Cell · Oxidative phosphorylation</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK26888/">Molecular Biology of the Cell · Molecular motors</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK9831/">The Cell · Endocytosis</a>
    <a href="https://www.ncbi.nlm.nih.gov/books/NBK9957/">The Cell · Protein degradation</a>
    <a href="https://openstax.org/books/biology/pages/10-2-the-cell-cycle">OpenStax · The cell cycle</a>
  </div>`;
