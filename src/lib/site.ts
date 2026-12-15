export const SITE = {
  name: 'Hearthbench',
  tagline: 'AI tools that never upload your files',
  description:
    'Free AI tools that run 100% in your browser: remove backgrounds, transcribe audio, OCR, captions, summaries, private chat and more. No uploads, no sign-up, no API keys.',
  repo: 'https://github.com/muzz56/browser-ai-tools',
  author: 'Muzammil',
  authorUrl: 'https://muzz56.github.io/portfolio/',
};

/** Prefix a site-relative path with the deploy base ("/browser-ai-tools/"). */
export function url(path = '') {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return base + path.replace(/^\//, '');
}
