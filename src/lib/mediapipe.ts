/**
 * MediaPipe Tasks (vision), served from this site: the WebAssembly runtime is copied to
 * /vendor/mediapipe at build time and the small .tflite models live in /models/mediapipe.
 * Tasks run on the GPU through WebGL when possible, otherwise on the CPU.
 */
import type { FaceDetector, ImageSegmenter, ObjectDetector } from '@mediapipe/tasks-vision';

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const MP_MODEL = (file: string) => `${BASE}models/mediapipe/${file}`;

let fileset: Promise<any> | null = null;
async function vision() {
  const mp = await import('@mediapipe/tasks-vision');
  fileset ??= mp.FilesetResolver.forVisionTasks(`${BASE}vendor/mediapipe`);
  return { mp, files: await fileset };
}

async function withDelegate<T>(make: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try {
    return await make('GPU');
  } catch (e) {
    console.warn('[hearthbench] MediaPipe GPU delegate failed, using CPU:', e);
    return make('CPU');
  }
}

export async function createSegmenter(): Promise<ImageSegmenter> {
  const { mp, files } = await vision();
  return withDelegate((delegate) =>
    mp.ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: MP_MODEL('selfie_segmenter.tflite'), delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    }),
  );
}

export async function createObjectDetector(mode: 'VIDEO' | 'IMAGE', scoreThreshold = 0.4): Promise<ObjectDetector> {
  const { mp, files } = await vision();
  return withDelegate((delegate) =>
    mp.ObjectDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: MP_MODEL('efficientdet_lite0.tflite'), delegate },
      runningMode: mode,
      scoreThreshold,
      maxResults: 20,
    }),
  );
}

export async function createFaceDetector(): Promise<FaceDetector> {
  const { mp, files } = await vision();
  return withDelegate((delegate) =>
    mp.FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: MP_MODEL('blaze_face_short_range.tflite'), delegate },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.45,
    }),
  );
}

/** Ask for the camera, with friendly errors. */
export async function openCamera(facingMode: 'user' | 'environment' = 'user') {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not offer camera access on this page.');
  try {
    return await navigator.mediaDevices.getUserMedia({ video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (e) {
    const name = (e as DOMException).name;
    if (name === 'NotAllowedError') throw new Error('Camera permission was declined. Allow it in the address bar and try again.');
    if (name === 'NotFoundError' || name === 'OverconstrainedError') throw new Error('No camera was found on this device.');
    if (name === 'NotReadableError') throw new Error('The camera is in use by another app. Close it and try again.');
    throw e;
  }
}
