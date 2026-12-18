import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'mediapipe/efficientdet_lite0',
  name: 'EfficientDet-Lite0 (COCO)',
  sizeMB: 4.6,
  license: 'Apache-2.0',
  licenseUrl: 'https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector#efficientdet-lite0_model_recommended',
  author: 'Google (MediaPipe / TensorFlow Lite)',
  runtime: 'mediapipe',
  note: '8-bit model served from this site; recognises 80 everyday object types',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'object-detector',
  name: 'Object detector',
  title: 'Detect and count objects in your camera or photos, privately',
  blurb: 'Boxes and labels on 80 kinds of objects, live.',
  description: 'Point your camera or drop a photo and an on-device model draws boxes around people, cars, pets, cups and 76 other kinds of objects, with counts. Nothing is uploaded.',
  intro:
    'EfficientDet-Lite0 is a 4.6 MB detector trained on the COCO dataset\'s 80 everyday categories. It runs on your device through MediaPipe, many times a second on the camera feed, and labels what it sees with a confidence score. Use it to count things in a photo, check what a model "sees", or just point it around the room.',
  category: 'video',
  keywords: ['object detection', 'yolo', 'coco', 'count objects', 'bounding box', 'computer vision', 'what is this'],
  icon: 'detect',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: ['Turn on the camera or drop a photo.', 'The detector runs on your GPU (or CPU) and finds objects with a confidence above your threshold.', 'Boxes and a running count are drawn on top; save a snapshot if you like.'],
  faq: [
    { q: 'What can it recognise?', a: 'The 80 COCO categories: people, vehicles, animals, furniture, kitchen items, sports gear, electronics and more. Anything else won\'t be labelled, or may be labelled as the closest thing it knows.' },
    { q: 'Is the camera feed uploaded?', a: 'No. Frames are analysed in this tab and the model is served from this site.' },
  ],
  order: 5,
  isNew: true,
  tile: 'wide',
  preview: 'detect',
  camera: true,
};
export default meta;
