# Cell Explorer

Cell Explorer opens on a living 3D illustration of a human cell in interphase. Labels start hidden. Choose **Labels** or press **L** to show them. You can turn the cell, select objects and switch views with the labels on or off. There is no prescribed sequence.

Choose a process and the camera dives through the organelle where it happens. The molecular views are built from measured protein structures at their true relative sizes, and every loop joins its own beginning without a jump.

## Run it

- Open `output/Cell-Explorer.html` directly in a browser for the self-contained edition. The file is generated locally and works offline.
- From a checkout, run `npm start` with Node.js 20 or newer and open [the local viewer](http://127.0.0.1:4390/). The server uses only Node's standard library. Opening the source `index.html` directly can block ES modules.
- Use a browser with JavaScript, WebGL 2 and graphics acceleration. The 3D models, shaders and library are local. Only the optional reading links need an internet connection.

## Explore

The **Organelles** index includes 21 structures and compartments. It can find objects that are behind the nucleus, too small to select easily, or missing from the current set of labels. Select a part to isolate it and see its role. Some panels link to related activity. In process views, the same menu lists the structures in that view.

| View | What you can watch |
| --- | --- |
| Whole cell | Membrane, nuclear pores, chromatin, nucleolus, cytoskeleton, mitochondria, ER, Golgi, vesicles and other structures |
| DNA & RNA | The human replisome opens DNA and copies both strands, and RNA polymerase II transcribes a gene in a separate view |
| Proteins | A ribosome, cut open, translates the start of human insulin, or a 26S proteasome unfolds and cuts a tagged protein |
| Transport | A vesicle fuses with the cell surface, a clathrin cage takes in LDL and its receptors, or kinesin walks along a microtubule |
| Energy | Electrons cross the respiratory chain, protons turn the ring of ATP synthase, and its head makes three ATP per turn |
| Division | All 46 chromosomes condense, align and separate, the cell divides, and one daughter grows into the next parent |

| Control | Action |
| --- | --- |
| Drag or arrow keys | Rotate the model. A quick drag keeps it turning for a moment |
| Wheel, pinch, + or − | Zoom toward a point or change magnification |
| Shift-drag, right-drag or two fingers | Pan |
| Click or tap a structure or label | Inspect it |
| R or Reset view | Close the inspection and restore the camera |
| Esc | Dismiss a panel |
| Space with the viewer focused | Pause or resume |
| L | Toggle annotations |
| Speed menu | Choose a rate from 0.25× to 4× |
| Process timeline | Drag to any moment in the loop |

Reduced-motion preferences start the model paused. Choosing a transient structure can pause the animation and seek to a moment when it is visible. Closing the panel resumes playback if it was running.

## Reading the illustration

The cell is a generalized human somatic cell. Cell shapes and organelle populations vary by tissue. The whole-cell scale bar assumes an approximate diameter of 20 µm. In that view, colors, shapes, component counts and relative sizes are illustrative, and small structures are enlarged. The zoom readout gives magnification relative to the current view.

Each molecular view follows a selected mechanism with its own scale bar and adjusted timing. The DNA fork and the walking motor are observed in a moving frame. DNA replication takes place in S phase, before mitosis. The secretion view is a diagram and has no scale bar.

| What is measured | What is illustrated |
| --- | --- |
| Shapes and relative sizes of the main proteins, from the Protein Data Bank | Colors, timing, crowding and the paths molecules take |
| DNA width, base spacing and twist (10.5 base pairs per turn) | The curve of each DNA strand and the size of loops |
| Eight protons and three ATP for each turn of the human ATP synthase | The number of protons in view |
| Kinesin steps of about 8 nm on a lattice of 13 protofilaments | The length of the kinesin stalk, shortened to fit |
| Relative lengths and centromere positions of 46 human chromosomes | How each chromosome folds and where it sits |
| Membrane area as buds form and vesicles fuse | Lipids, drawn larger and fewer in the organelle views |

The proteins are adapted from these entries, which the Protein Data Bank provides under CC0: [7PFO](https://www.rcsb.org/structure/7PFO), [6TNY](https://www.rcsb.org/structure/6TNY), [5EXR](https://www.rcsb.org/structure/5EXR), [1X9N](https://www.rcsb.org/structure/1X9N), [1JMC](https://www.rcsb.org/structure/1JMC), [2CV5](https://www.rcsb.org/structure/2CV5), [5FLM](https://www.rcsb.org/structure/5FLM), [6Y0G](https://www.rcsb.org/structure/6Y0G), [5XTH](https://www.rcsb.org/structure/5XTH), [8H9S](https://www.rcsb.org/structure/8H9S), [3ZCF](https://www.rcsb.org/structure/3ZCF), [6MSB](https://www.rcsb.org/structure/6MSB), [1UBQ](https://www.rcsb.org/structure/1UBQ), [3J8Y](https://www.rcsb.org/structure/3J8Y), [1XI4](https://www.rcsb.org/structure/1XI4) and [1N7D](https://www.rcsb.org/structure/1N7D). Most are human. Clathrin and RNA polymerase II come from cattle, and tubulin from pigs.

This is a conceptual model. It omits many intermediates and specialized cell functions. It does not provide quantitative measurements. Protein surfaces are smoothed from residue positions, so they do not show atoms. Open **About and controls** in the viewer for context and the bibliography, including [OpenStax on cellular organelles](https://openstax.org/books/anatomy-and-physiology-2e/pages/3-2-the-cytoplasm-and-cellular-organelles), [Molecular Biology of the Cell on nuclear transport](https://www.ncbi.nlm.nih.gov/books/NBK26932/), [DNA replication](https://www.ncbi.nlm.nih.gov/books/NBK26850/) and [OpenStax on the cell cycle](https://openstax.org/books/biology/pages/10-2-the-cell-cycle).

## Package and maintain

The site can be hosted at a subpath. For GitHub Pages, serve the repository root on the branch containing this project, or extract the web archive into the directory served by Pages. Keep `index.html`, `.nojekyll`, `assets/`, `src/` and `vendor/` together. No production build service or backend is required.

```sh
npm run stamp
npm test
npm ci
npm run standalone
git archive --format=zip --output=output/cell-explorer.zip HEAD -- .nojekyll index.html assets src vendor
```

Run `npm run stamp` after changing any file in `src/` or `vendor/`, then commit `index.html` with it. It writes a version for each script and style sheet into `index.html`, so a browser never mixes saved files from an older release with new ones. `npm test` fails if a version is out of date.

The archive uses the committed revision. Generated files in `output/` are ignored by Git. Run `npm run vendor` only to refresh the committed Three.js module after changing the version or exports. Three.js is distributed under the [MIT license](vendor/three.LICENSE.txt).

`src/structures.js` is generated. To rebuild it, download the entries listed above as `.cif.gz` files from the Protein Data Bank into one folder and run `npm run structures -- path/to/folder`. The site itself never contacts the data bank.

## Social preview

[Cell Explorer on GitHub Pages](https://robert-mcdermott.github.io/cellexplorer/) uses the Open Graph and X card tags in `index.html`. If the site moves, update the absolute canonical, page and image URLs there. The artwork is a static JPEG so a link preview needs no WebGL or JavaScript.

To regenerate the artwork, run `npm start` and open [the share composition](http://127.0.0.1:4390/tools/social-preview.html) in Chromium at 1200 × 630 CSS pixels with device scale factor 1. Capture the viewport as `assets/cell-explorer-social.jpg` at JPEG quality 94 after `body[data-ready="true"]` appears. The composition uses the same cell model and logo as the viewer.

## Tests and source files

The model tests exercise all ten scenes at multiple times in both directions, check mesh and anchor data, verify navigation, confirm that all 46 chromosomes divide equally, and confirm that every loop ends where it began. Browser checks should also cover rendered appearance, selection, rotating, pinching, reduced motion, time controls and the standalone file with networking disabled.

- `src/cell.js`, `src/genetics.js`, `src/metabolism.js`, `src/traffic.js` and `src/division.js` contain model geometry and animation.
- `src/structures.js` holds the measured shapes. `src/protein.js` turns them into surfaces, `src/strand.js` draws DNA, RNA and fibers, and `src/membrane.js` bends, buds and fuses lipid bilayers.
- `src/art.js`, `src/optics.js` and `src/world.js` define rendering primitives, shaders and the microscope environment.
- `src/lens.js` controls projection, camera movement, picking and label placement.
- `src/main.js`, `src/ui.js`, `src/processes.js`, `src/catalog.js` and `src/about.js` connect the views, controls, descriptions and reading links.
