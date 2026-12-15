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

/** Scroll so the tool itself sits just under the sticky header. */
async function toTool(page) {
  await page.evaluate(() => {
    const el = document.querySelector('main section[aria-label]');
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 72);
  });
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
    [...document.querySelectorAll('#tool-grid > li')].map((li, i) => {
      const q = (k) => li.querySelector(`[data-og="${k}"]`)?.textContent.trim() ?? '';
      return {
        slug: li.querySelector('a').getAttribute('href').split('/').filter(Boolean).pop(),
        no: String(i + 1).padStart(2, '0'),
        name: li.querySelector('h3').textContent.trim(),
        desc: q('blurb'),
        cat: q('cat'),
        size: q('size'),
        hw: q('hw'),
        icon: li.querySelector('[data-og="icon"] svg').outerHTML,
      };
    }),
  );
  const home = {
    slug: '',
    no: '',
    name: 'AI tools that <span style="color:#7c9bff">never upload</span> your files.',
    desc: 'Background removal, transcription, OCR, alt text, summaries, private chat and more. Models download once and run on your device.',
    cat: `${tools.length} tools`,
    size: 'Free',
    hw: 'GPU or CPU',
    icon: '',
  };
  const mark = (s) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path fill="#f1f3f6" fill-rule="evenodd" d="M4 2h16a2 2 0 0 1 2 2v18h-6.5v-6.5a3.5 3.5 0 0 0-7 0V22H2V4a2 2 0 0 1 2-2Z"/><rect x="10.25" y="17.25" width="3.5" height="3.5" rx=".6" fill="#2f5bff"/></svg>`;
  for (const c of [home, ...tools]) {
    await page.evaluate(
      (card, logo) => {
        document.documentElement.dataset.theme = 'dark';
        const fact = (k, v, ok) =>
          `<div><div style="font:500 15px 'JetBrains Mono Variable',monospace;letter-spacing:.12em;text-transform:uppercase;color:#7e8694">${k}</div><div style="margin-top:6px;font:500 24px 'JetBrains Mono Variable',monospace;color:${ok ? '#4fd18b' : '#f1f3f6'}">${v}</div></div>`;
        document.body.innerHTML = `
        <div style="width:1200px;height:630px;box-sizing:border-box;padding:64px 72px 56px;display:flex;flex-direction:column;background:#0a0b0d;color:#f1f3f6;font-family:'Inter Variable',sans-serif">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <div style="display:flex;align-items:center;gap:14px;font:600 30px 'Schibsted Grotesk Variable',sans-serif;letter-spacing:-.02em">${logo}Hearthbench</div>
            <div style="font:500 16px 'JetBrains Mono Variable',monospace;letter-spacing:.12em;text-transform:uppercase;color:#7e8694">${card.no ? `Tool ${card.no} / ${card.cat}` : 'On-device AI tools'}</div>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:center">
            ${card.icon ? `<div style="width:64px;height:64px;border:1.5px solid #353a44;border-radius:12px;display:grid;place-items:center;margin-bottom:28px;color:#f1f3f6"><div style="transform:scale(1.6)">${card.icon}</div></div>` : ''}
            <div style="font:600 ${card.slug ? 80 : 86}px/1 'Schibsted Grotesk Variable',sans-serif;letter-spacing:-.04em;max-width:1040px">${card.name}</div>
            <div style="margin-top:22px;font-size:29px;line-height:1.35;color:#a6adb9;max-width:960px">${card.desc}</div>
          </div>
          <div style="display:flex;gap:64px;border-top:1.5px solid #f1f3f6;padding-top:20px">
            ${fact('Uploads', '0 bytes', true)}${fact('Runs on', 'Your device')}${fact(card.slug ? 'Model' : 'Cost', card.size)}${fact('Hardware', card.hw)}
          </div>
        </div>`;
      },
      c,
      mark(40),
    );
    await page.evaluate(() => document.fonts.ready);
    await sleep(200);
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
    await toTool(page);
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
    await toTool(page);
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
    await toTool(page);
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
      await toTool(page);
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
