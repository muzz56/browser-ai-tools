import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'Xenova/slimsam-77-uniform',
  name: 'SlimSAM (77% pruned SAM)',
  sizeMB: 14,
  webgpuSizeMB: 21,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/nielsr/slimsam-77-uniform',
  author: 'Zigeng Chen et al., from Meta\'s Segment Anything',
  runtime: 'transformers.js',
  note: 'ONNX export by Xenova; a compressed Segment Anything model',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'click-segment',
  name: 'Click to cut out',
  title: 'Click any object to cut it out, privately',
  blurb: 'Click an object, get a clean cut-out. Any object.',
  description: 'Click on any object in a photo and a Segment Anything model outlines it instantly. Refine with more clicks, then download a transparent PNG. Runs in your browser.',
  intro:
    'Segment Anything models don\'t know what a "cat" or a "mug" is; they find the edges of whatever you point at. Hearthbench runs SlimSAM, a 14 MB compressed version of Meta\'s model, in your browser: the photo is analysed once, then every click outlines the object under it in a fraction of a second. Add clicks to grow the selection, remove clicks to trim it, and save the cut-out.',
  category: 'image',
  keywords: ['segment anything', 'sam', 'object selection', 'magic wand', 'cut out object', 'mask', 'select subject', 'sticker'],
  icon: 'segment',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Download SlimSAM once (14–21 MB).',
    'Drop a photo. The model encodes it once, which takes a second or two.',
    'Click an object. Each click is decoded into an outline almost instantly; use Remove clicks to trim.',
    'Download the object as a transparent PNG, or the mask on its own.',
  ],
  faq: [
    { q: 'How is this different from the background remover?', a: 'The background remover guesses the main subject for you. This tool cuts out exactly what you click, including things that aren\'t the main subject, like one person in a group or a single product on a shelf.' },
    { q: 'Is my photo uploaded?', a: 'No. Both the image encoder and the click decoder run in your browser.' },
    { q: 'Why is the edge a little soft?', a: 'SlimSAM predicts the mask at a lower resolution and it is scaled up to your photo. For hair and fur, the background remover\'s matting models give finer edges.' },
  ],
  order: 3,
  isNew: true,
  tile: 'wide',
  preview: 'segment',
};
export default meta;
