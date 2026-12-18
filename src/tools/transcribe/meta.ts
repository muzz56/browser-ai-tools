import type { ToolMeta } from '../types';

export const MODELS = {
  base: {
    id: 'onnx-community/whisper-base_timestamped',
    name: 'Whisper base',
    sizeMB: 77,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/openai/whisper-base',
    author: 'OpenAI',
    runtime: 'transformers.js',
    note: 'ONNX export with word-level alignment by onnx-community, 8-bit',
  },
  tiny: {
    id: 'onnx-community/whisper-tiny_timestamped',
    name: 'Whisper tiny',
    sizeMB: 41,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/openai/whisper-tiny',
    author: 'OpenAI',
    runtime: 'transformers.js',
    note: 'ONNX export with word-level alignment by onnx-community, 8-bit',
  },
} as const satisfies Record<string, ToolMeta['models'][number]>;

const meta: ToolMeta = {
  slug: 'transcribe',
  name: 'Transcribe & subtitles',
  title: 'Transcribe audio and video to text and subtitles, privately',
  blurb: 'Transcripts plus SRT and VTT subtitles with word timing.',
  description: 'Turn recordings, podcasts and videos into a transcript plus SRT, VTT and TXT subtitles with Whisper running in your browser. Nothing is uploaded.',
  intro:
    'OpenAI\'s Whisper speech-recognition model runs inside this tab. Your file is decoded to 16 kHz audio by the browser, split into short windows at quiet moments, and each window is transcribed with timestamps down to individual words. Those timings become subtitle cues you can download or preview on the video.',
  category: 'audio',
  keywords: ['speech to text', 'whisper', 'srt', 'vtt', 'captions', 'subtitles', 'podcast', 'interview', 'meeting notes', 'translate to english', 'mp3', 'mp4'],
  icon: 'waveform',
  gpu: 'optional',
  models: [MODELS.base, MODELS.tiny],
  howItWorks: [
    'Choose Whisper base (better accuracy) or Whisper tiny (smaller and faster). It downloads once.',
    'Drop an audio or video file. Your browser decodes the audio track locally; the file is never uploaded.',
    'The audio is cut into windows of up to 30 seconds at quiet moments, and each window is transcribed in a background worker.',
    'Word timings are grouped into readable subtitle lines (at most 42 characters, split at pauses and punctuation).',
    'Play the media with live captions, click any line to jump to it, then download SRT, VTT or plain text.',
  ],
  faq: [
    { q: 'Is my recording sent to a server?', a: 'No. The audio is decoded and transcribed on your device. After the model has downloaded, transcription makes no network requests, which you can check in your browser\'s developer tools.' },
    { q: 'Which languages are supported?', a: 'Whisper understands about 100 languages and can detect the language automatically. Accuracy is best for widely spoken languages such as English, Spanish, French, German, Portuguese and Japanese. Pick "Translate to English" to get an English transcript of foreign-language audio.' },
    { q: 'How long can the file be?', a: 'There is no hard limit, but everything happens in your browser\'s memory, so a one-hour file needs roughly 250 MB of RAM for the decoded audio. Expect several minutes for long recordings on a laptop CPU, and much less with WebGPU.' },
    { q: 'What are word timestamps?', a: 'Instead of one time range per sentence, every word gets its own start and end time. That makes subtitle lines tighter and lets you click any line to jump to exactly where it is said.' },
    { q: 'Which file types work?', a: 'Anything your browser can play: MP3, WAV, M4A, AAC, OGG, FLAC, WebM, MP4 and MOV (with a supported codec).' },
  ],
  order: 2,
  tile: 'wide',
  preview: 'wave',
};

export default meta;
