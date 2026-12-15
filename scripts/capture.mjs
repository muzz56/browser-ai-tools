// Generates Open Graph images (public/og*.png) and README screenshots (docs/screenshots/*.png)
// from a running preview server:  npm run build && npm run preview  (then)  node scripts/capture.mjs
// Uses your installed Chrome via puppeteer-core. Set CHROME=/path/to/chrome to override.
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const ORIGIN = process.env.ORIGIN ?? 'http://localhost:4321';
const BASE = `${ORIGIN}/browser-ai-tools/`;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ONLY = process.argv[2]; // "og" | "shots" | undefined (both)
const PICK = process.argv[3]; // optional: capture one screenshot, e.g. "remove-background"
const want = (name) => !PICK || PICK === name;
const SAMPLES = 'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/';

mkdirSync('public/og', { recursive: true });
mkdirSync('docs/screenshots', { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--window-size=1440,900'],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitText(page, text, timeout = 120000) {
  await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout, polling: 500 }, text);
}

async function feed(page, url, name, type) {
  await page.evaluate(
    async (u, n, t) => {
      const b = await (await fetch(u)).blob();
      const dt = new DataTransfer();
      dt.items.add(new File([b], n, { type: t }));
      const inp = document.querySelector('input[type=file]');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    },
    url,
    name,
    type,
  );
}

async function clickText(page, re) {
  await page.evaluate((src) => {
    const r = new RegExp(src);
    [...document.querySelectorAll('button')].find((b) => r.test(b.textContent ?? ''))?.click();
  }, re.source);
}

// ---------- Open Graph images ----------
async function og() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  const tools = await page.evaluate(() =>
    [...document.querySelectorAll('#tool-grid > li')].map((li) => ({
      slug: li.querySelector('a').getAttribute('href').split('/').filter(Boolean).pop(),
      name: li.querySelector('h3').textContent.trim(),
      desc: li.querySelector('p').textContent.trim(),
      icon: li.querySelector('svg').outerHTML,
    })),
  );
  const cards = [{ slug: '', name: 'AI tools that never upload your files.', desc: 'Background removal, transcription, OCR, alt text, summaries, private chat and more. Models download once and run on your device.', icon: '' }, ...tools];
  for (const c of cards) {
    await page.evaluate((card) => {
      document.documentElement.dataset.theme = 'dark';
      document.body.innerHTML = `
        <div style="width:1200px;height:630px;box-sizing:border-box;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between;
          background:radial-gradient(900px 420px at 80% -10%, #3a1a0b, transparent 70%), #100d0b;color:#f5ede4;font-family:'Inter Variable',sans-serif">
          <div style="display:flex;align-items:center;gap:16px;font-family:'Fraunces Variable',serif;font-size:34px;font-weight:600">
            <svg width="44" height="44" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="1" x2=".4" y2="0"><stop offset="0" stop-color="#ff8a4c"/><stop offset="1" stop-color="#ffc46b"/></linearGradient></defs><path d="M4 14.5 16 5l12 9.5V27a1.5 1.5 0 0 1-1.5 1.5h-21A1.5 1.5 0 0 1 4 27V14.5Z" fill="none" stroke="#f5ede4" stroke-width="2" stroke-linejoin="round"/><path d="M16 13.5c.4 2.6 3.8 4.1 3.8 7.6a3.8 3.8 0 0 1-7.6 0c0-1.6.8-2.6 1.6-3.3.1 1.2.8 1.9 1.5 1.9-.2-2.4-.4-4.2.7-6.2Z" fill="url(#g)"/></svg>
            Hearthbench
          </div>
          <div>
            ${card.icon ? `<div style="color:#ff8a4c;margin-bottom:20px;transform:scale(2.4);transform-origin:left top;height:48px">${card.icon}</div>` : ''}
            <div style="font-family:'Fraunces Variable',serif;font-size:${card.slug ? 76 : 84}px;line-height:1.02;font-weight:600;letter-spacing:-0.02em;max-width:1000px">${card.name}</div>
            <div style="margin-top:22px;font-size:28px;line-height:1.35;color:#b0a396;max-width:980px">${card.desc}</div>
          </div>
          <div style="display:flex;gap:12px;font-size:22px;color:#7fd6a4">
            <span style="border:1.5px solid #2f5b43;border-radius:999px;padding:6px 18px">Runs on your device</span>
            <span style="border:1.5px solid #342c26;border-radius:999px;padding:6px 18px;color:#b0a396">No uploads · No sign-up · Free</span>
          </div>
        </div>`;
    }, c);
    await page.evaluate(() => document.fonts.ready);
    await sleep(150);
    const file = c.slug ? `public/og/${c.slug}.png` : 'public/og.png';
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: 1200, height: 630 } });
    console.log('og:', file);
  }
  await page.close();
}

// ---------- README screenshots ----------
async function shots() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  page.on('console', (m) => m.type() === 'error' && console.log('  console error:', m.text().slice(0, 160)));

  if (want('home')) {
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    await page.screenshot({ path: 'docs/screenshots/home.png' });
    console.log('shot: home');
  }

  if (want('remove-background')) {
    // Background remover
    await page.goto(`${BASE}remove-background/`, { waitUntil: 'networkidle0' });
    await sleep(1500);
    await clickText(page, /Download model|Load model/);
    await waitText(page, 'Model ready');
    await feed(page, `${SAMPLES}portrait-of-woman.jpg`, 'portrait.jpg', 'image/jpeg');
    await waitText(page, 'nothing uploaded');
    await page.evaluate(() => window.scrollTo(0, 200));
    await sleep(500);
    await page.screenshot({ path: 'docs/screenshots/remove-background.png' });
    console.log('shot: remove-background');
  }

  if (want('transcribe')) {
    // Transcription
    await page.goto(`${BASE}transcribe/`, { waitUntil: 'networkidle0' });
    await sleep(1500);
    await clickText(page, /Download model|Load model/);
    await waitText(page, 'Model ready');
    await feed(page, `${SAMPLES}ted_60_16k.wav`, 'ted-talk.wav', 'audio/wav');
    await waitText(page, 'nothing uploaded', 240000);
    await page.evaluate(() => window.scrollTo(0, 330));
    await sleep(500);
    await page.screenshot({ path: 'docs/screenshots/transcribe.png' });
    console.log('shot: transcribe');
  }

  if (want('redact-pii')) {
    // PII redactor (patterns + AI)
    await page.goto(`${BASE}redact-pii/`, { waitUntil: 'networkidle0' });
    await sleep(1500);
    await clickText(page, /Try a sample/);
    await clickText(page, /Download NER|Load model/);
    await waitText(page, 'Model ready');
    await sleep(3000);
    await page.evaluate(() => window.scrollTo(0, 300));
    await sleep(500);
    await page.screenshot({ path: 'docs/screenshots/redact-pii.png' });
    console.log('shot: redact-pii');
  }

  if (want('private-chat')) {
    // Private chat (needs WebGPU)
    await page.goto(`${BASE}private-chat/`, { waitUntil: 'networkidle0' });
    await sleep(1500);
    const gpu = await page.evaluate(async () => !!(await navigator.gpu?.requestAdapter()));
    if (gpu) {
      await clickText(page, /Download model|Load model/);
      await page.waitForSelector('#chat-in', { timeout: 300000 });
      await page.type('#chat-in', 'Give me three ideas for a 20-minute dinner with chickpeas.');
      await page.keyboard.press('Enter');
      await waitText(page, 'tok/s', 180000);
      await page.evaluate(() => window.scrollTo(0, 220));
      await sleep(500);
      await page.screenshot({ path: 'docs/screenshots/private-chat.png' });
      console.log('shot: private-chat');
    } else console.log('skip: private-chat (no WebGPU in headless Chrome)');
  }

  if (want('mobile')) {
    // Mobile home
    await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    await page.screenshot({ path: 'docs/screenshots/mobile.png' });
    console.log('shot: mobile');
  }
  await page.close();
}

try {
  if (!ONLY || ONLY === 'og') await og();
  if (!ONLY || ONLY === 'shots') await shots();
} finally {
  await browser.close();
}
