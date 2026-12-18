import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'mediapipe/selfie_segmenter',
  name: 'MediaPipe Selfie Segmenter',
  sizeMB: 0.25,
  license: 'Apache-2.0',
  licenseUrl: 'https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf',
  author: 'Google (MediaPipe)',
  runtime: 'mediapipe',
  note: 'Served from this site with the MediaPipe Tasks WebAssembly runtime',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'camera-backdrop',
  name: 'Camera backdrop',
  title: 'Blur or replace your webcam background, live and privately',
  blurb: 'Blur, recolour or swap your background, live.',
  description: 'Blur or replace the background behind you on your webcam in real time, then take a photo or record a clip. The video never leaves your browser.',
  intro:
    'A tiny 250 KB segmentation model from Google\'s MediaPipe finds you in every camera frame, about 30 times a second, on your GPU. Hearthbench then blurs, recolours or replaces everything behind you. Use it to check a backdrop before a call, take a clean profile photo, or record a short clip without showing your room.',
  category: 'video',
  keywords: ['webcam blur', 'virtual background', 'background blur', 'green screen', 'portrait mode', 'selfie segmentation', 'video call background'],
  icon: 'camera',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Turn on the camera. Nothing is recorded unless you press Record.',
    'The selfie model separates you from the background in each frame, on your GPU through WebGL.',
    'Choose blur, a colour, your own picture, or transparent.',
    'Save a photo (PNG) or record a clip (WebM or MP4).',
  ],
  faq: [
    { q: 'Is my video sent anywhere?', a: 'No. Frames go from your camera to this tab and are processed there. Even the model file is served from this site.' },
    { q: 'Can I use it in Zoom or Meet?', a: 'Not directly: browsers can\'t create a system-wide virtual camera. Use it to record clips or photos, or share this tab\'s window in a call.' },
    { q: 'Why does hair look soft at the edges?', a: 'The model is tiny so it can run every frame. It works at 256 × 256 and is scaled up, so fine strands blend into the background.' },
  ],
  order: 4,
  isNew: true,
  tile: 'hero',
  preview: 'blur',
  camera: true,
};
export default meta;
