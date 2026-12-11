# Cell Explorer

Cell Explorer opens on a living 3D illustration of a human cell in interphase. Labels start hidden. Choose **Labels** or press **L** to show them. You can turn the cell, select objects and switch views with the labels on or off. There is no prescribed sequence.

## Run it

- Open `output/Cell-Explorer.html` directly in a browser for the self-contained edition. The file is generated locally and works offline.
- From a checkout, run `npm start` with Node.js 20 or newer and open [the local viewer](http://127.0.0.1:4390/). The server uses only Node's standard library. Opening the source `index.html` directly can block ES modules.
- Use a browser with JavaScript, WebGL 2 and graphics acceleration. The 3D models, shaders and library are local. Only the optional reading links need an internet connection.

## Explore

The **Organelles** index includes 21 structures and compartments. It can find objects that are behind the nucleus, too small to select easily, or missing from the current set of labels. Select a part to isolate it and see its role. Some panels link to related activity. In process views, the same menu lists the structures in that view.

| View | What you can watch |
| --- | --- |
| Whole cell | Membrane, nuclear pores, chromatin, nucleolus, cytoskeleton, mitochondria, ER, Golgi, vesicles and other structures |
| DNA & RNA | Helicase opens DNA, the two polymerases extend their strands, and RNA polymerase II transcribes a gene in a separate view |
| Proteins | Transfer RNAs deliver amino acids at the ribosome, or a proteasome breaks down a tagged protein |
| Transport | A protein travels through the secretory pathway, an endosome sorts incoming cargo, or kinesin steps along a microtubule |
| Energy | Protons move across the inner mitochondrial membrane and ATP synthase rotates |
| Division | Chromosomes align and separate, new nuclei form, and the cell divides |

| Control | Action |
| --- | --- |
| Drag or arrow keys | Rotate the model |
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

The cell is a generalized human somatic cell. Cell shapes and organelle populations vary by tissue. The whole-cell scale bar assumes an approximate diameter of 20 µm. Colors, shapes, component counts and relative sizes are illustrative. Small structures are enlarged. The zoom readout gives magnification relative to the current view.

Each molecular view follows a selected mechanism with its own scale and compressed timing. The DNA fork is observed in a moving frame. DNA replication takes place in S phase, before mitosis. Six example chromosomes make sister separation visible in the division loop. A typical diploid human somatic cell has 46 chromosomes. The loop returns to a new parent cell after cytokinesis.

This is a conceptual model. It omits many intermediates and specialized cell functions. It does not provide quantitative measurements or molecular structures at atomic resolution. Open **About and controls** in the viewer for context and the bibliography, including [OpenStax on cellular organelles](https://openstax.org/books/anatomy-and-physiology-2e/pages/3-2-the-cytoplasm-and-cellular-organelles), [Molecular Biology of the Cell on nuclear transport](https://www.ncbi.nlm.nih.gov/books/NBK26932/), [DNA replication](https://www.ncbi.nlm.nih.gov/books/NBK26850/) and [OpenStax on the cell cycle](https://openstax.org/books/biology/pages/10-2-the-cell-cycle).

## Package and maintain

The site can be hosted at a subpath. For GitHub Pages, serve the repository root on the branch containing this project, or extract the web archive into the directory served by Pages. Keep `index.html`, `.nojekyll`, `assets/`, `src/` and `vendor/` together. No production build service or backend is required.

```sh
npm test
npm ci
npm run standalone
git archive --format=zip --output=output/cell-explorer.zip HEAD -- .nojekyll index.html assets src vendor
```

The archive uses the committed revision. Generated files in `output/` are ignored by Git. Run `npm run vendor` only to refresh the committed Three.js module after changing the version or exports. Three.js is distributed under the [MIT license](vendor/three.LICENSE.txt).

## Social preview

[Cell Explorer on GitHub Pages](https://robert-mcdermott.github.io/cellexplorer/) uses the Open Graph and X card tags in `index.html`. If the site moves, update the absolute canonical, page and image URLs there. The artwork is a static JPEG so a link preview needs no WebGL or JavaScript.

To regenerate the artwork, run `npm start` and open [the share composition](http://127.0.0.1:4390/tools/social-preview.html) in Chromium at 1200 × 630 CSS pixels with device scale factor 1. Capture the viewport as `assets/cell-explorer-social.jpg` at JPEG quality 94 after `body[data-ready="true"]` appears. The composition uses the same cell model and logo as the viewer.

## Tests and source files

The model tests exercise all ten scenes at multiple times in both directions, check mesh and anchor data, verify navigation and confirm that the chromatids move into two sets. Browser checks should also cover rendered appearance, selection, rotating, pinching, reduced motion, time controls and the standalone file with networking disabled.

- `src/cell.js`, `src/genetics.js`, `src/metabolism.js`, `src/traffic.js` and `src/division.js` contain model geometry and animation.
- `src/art.js`, `src/optics.js` and `src/world.js` define rendering primitives, shaders and the microscope environment.
- `src/lens.js` controls projection, camera movement, picking and label placement.
- `src/main.js`, `src/ui.js`, `src/processes.js`, `src/catalog.js` and `src/about.js` connect the views, controls, descriptions and reading links.
