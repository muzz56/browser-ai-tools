import type { ToolMeta } from '../types';

const meta: ToolMeta = {
  slug: 'strip-metadata',
  name: 'Photo metadata remover',
  title: 'Remove GPS location and EXIF data from photos, privately',
  blurb: 'See and strip hidden GPS, camera and date data.',
  description: 'See the hidden location, camera, date and software details stored in your photos, then remove them without re-compressing the image. Works in your browser; nothing is uploaded.',
  intro:
    'Phone photos quietly record where they were taken, down to a few metres, plus the exact time, the device and often its serial number. Before you post a photo or send it to a stranger, drop it here: Hearthbench shows what is inside and saves a clean copy. JPEG and PNG files are cleaned losslessly by removing the metadata blocks, so the pixels are untouched.',
  category: 'privacy',
  keywords: ['remove exif', 'strip metadata', 'remove gps from photo', 'exif viewer', 'photo location', 'privacy', 'anonymize photo', 'geotag'],
  icon: 'metadata',
  gpu: 'none',
  models: [],
  howItWorks: [
    'Drop one or more photos. They are read in your browser only.',
    'See what each contains: GPS position, date taken, camera and software.',
    'Save clean copies. JPEG and PNG metadata is removed without re-compressing; other formats are re-saved.',
    'Rotation is preserved: photos that rely on a rotation tag are re-saved upright.',
  ],
  faq: [
    { q: 'Does it reduce quality?', a: 'Not for JPEG and PNG: only the metadata blocks are removed, the image data is copied byte for byte. Photos that rely on a rotation tag, and other formats, are re-saved at high quality.' },
    { q: 'Do social networks remove this anyway?', a: 'Many do, but messaging apps, email, cloud links and marketplaces often send the original file, location included.' },
    { q: 'Is anything uploaded?', a: 'No. The files are read and rewritten entirely in your browser.' },
  ],
  order: 61,
  isNew: true,
  preview: 'metadata',
};
export default meta;
