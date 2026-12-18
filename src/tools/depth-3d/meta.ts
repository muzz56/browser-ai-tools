import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'onnx-community/depth-anything-v2-small',
  name: 'Depth Anything V2 Small',
  sizeMB: 27,
  webgpuSizeMB: 50,
  license: 'Apache-2.0',
  licenseUrl: 'https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf',
  author: 'TikTok / HKU (Depth Anything team)',
  runtime: 'transformers.js',
  note: 'ONNX export by onnx-community; 8-bit on CPU, fp16 on WebGPU. Only the Small model is Apache-2.0.',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'depth-3d',
  name: 'Photo to 3D',
  title: 'Turn any photo into a 3D parallax picture, privately',
  blurb: 'Estimates depth, then makes your photo move in 3D.',
  description: 'Estimate a depth map from a single photo and play it back as a 3D parallax effect you can tilt, export as a looping video, or save as a depth map. Runs in your browser.',
  intro:
    'Depth Anything V2 looks at one ordinary photo and estimates how far away every pixel is. Hearthbench then uses that depth map to shift near and far parts of the picture by different amounts as you move the pointer, the classic "2.5D" parallax effect. Save the depth map for editing tools, or record a looping wiggle video to share.',
  category: 'image',
  keywords: ['depth map', 'depth estimation', '3d photo', 'parallax', '2.5d', 'wiggle', 'monocular depth', 'z-depth'],
  icon: 'depth',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Download the 27–50 MB model once; it is cached for next time.',
    'Drop a photo. It is analysed at 518 pixels on the short side in a background worker.',
    'Move the pointer over the result (or let it wiggle) to see the 3D effect, rendered with WebGL on your GPU.',
    'Download the depth map as a PNG or record a 3-second looping video.',
  ],
  faq: [
    { q: 'Is my photo uploaded?', a: 'No. The depth model runs in your browser and the 3D effect is drawn with WebGL on your device.' },
    { q: 'What photos work best?', a: 'Clear subjects with a sense of distance: a person in front of a background, a street, a landscape with a foreground. Flat graphics and reflections confuse it.' },
    { q: 'Can I use the depth map elsewhere?', a: 'Yes. Lighter means closer. It works as a depth or displacement map in Blender, After Effects, Photoshop and most 3D tools.' },
  ],
  order: 2,
  isNew: true,
  tile: 'hero',
  preview: 'depth',
};
export default meta;
