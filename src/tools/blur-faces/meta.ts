import type { ToolMeta } from '../types';

export const MODEL = {
  id: 'mediapipe/blaze_face_short_range',
  name: 'BlazeFace (short range)',
  sizeMB: 0.23,
  license: 'Apache-2.0',
  licenseUrl: 'https://storage.googleapis.com/mediapipe-assets/MediaPipe%20BlazeFace%20Model%20Card%20(Short%20Range).pdf',
  author: 'Google (MediaPipe)',
  runtime: 'mediapipe',
  note: 'Served from this site; run on the whole photo and on overlapping tiles to catch small faces',
} as const satisfies ToolMeta['models'][number];

const meta: ToolMeta = {
  slug: 'blur-faces',
  name: 'Face blur',
  title: 'Blur or pixelate faces in photos automatically, privately',
  blurb: 'Finds every face and blurs it before you share.',
  description: 'Automatically find and blur, pixelate or block out faces in photos before you post them. Click to add or remove a blur. Your photos never leave your device.',
  intro:
    'Sharing a photo from a protest, a classroom or a street? Hearthbench finds the faces with Google\'s BlazeFace detector, scanning the whole picture and then overlapping tiles so small faces in a crowd aren\'t missed. Choose blur, pixelate or a solid block, click any spot to add one it missed or remove one you want to keep, and save. The detection and the blurring happen in your browser.',
  category: 'privacy',
  keywords: ['blur faces', 'anonymize photo', 'pixelate faces', 'hide faces', 'redact faces', 'face detection', 'gdpr', 'protest photos'],
  icon: 'faces',
  gpu: 'optional',
  models: [MODEL],
  howItWorks: [
    'Drop one or more photos.',
    'BlazeFace scans the full image and overlapping tiles for faces, on your device.',
    'Pick blur, pixelate or block. Click a face to remove its blur, or click anywhere else to add one.',
    'Download the anonymised photo. The location and camera details (EXIF) are not copied into it.',
  ],
  faq: [
    { q: 'Will it catch every face?', a: 'Not always: faces in profile, very small, or partly covered can be missed. Always check the result, and click to add any it missed.' },
    { q: 'Can the blur be reversed?', a: 'Pixelate and block replace the pixels. A strong blur is also hard to reverse, but block is the safest choice for sensitive photos.' },
    { q: 'Is location data removed?', a: 'Yes. The saved file is a fresh image, so GPS position, camera model and other metadata are not carried over.' },
  ],
  order: 60,
  isNew: true,
  preview: 'faces',
};
export default meta;
