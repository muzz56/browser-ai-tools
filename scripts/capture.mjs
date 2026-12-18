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
  await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
  const tools = await page.evaluate(() =>
    [...document.querySelectorAll('#tool-grid > li')].map((li) => {
      const a = li.querySelector('a.tile');
      const cs = getComputedStyle(a);
      return {
        slug: a.getAttribute('href').split('/').filter(Boolean).pop(),
        name: li.querySelector('.tile-name').textContent.trim(),
        desc: li.querySelector('.tile-blurb').textContent.trim(),
        cat: document.querySelector(`button.cat-btn[data-cat="${li.dataset.cat}"]`)?.textContent.replace(/\d+\s*$/, '').trim() ?? li.dataset.cat,
        size: li.querySelector('.tile-meta span')?.textContent.trim() ?? '',
        color: cs.getPropertyValue('--cat').trim(),
        soft: cs.getPropertyValue('--cat-soft').trim(),
        icon: li.querySelector('.tile-icon svg').outerHTML,
      };
    }),
  );
  const home = {
    slug: '',
    name: 'AI tools that <span style="color:#ff9a5f">never upload</span> your files.',
    desc: `${tools.length} free tools: cut-outs, 3D photos, voices, translation, chat with PDFs and more. Models download once and run on your device.`,
    cat: 'On-device AI',
    size: 'Free',
    color: '#ff9a5f',
    soft: '#33221a',
    icon: '',
  };
  const mark = `<svg width="44" height="44" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#27211c"/><g transform="translate(2.4 2.4) scale(0.8)"><path fill="#f8f1e9" fill-rule="evenodd" d="M7 2h10a5 5 0 0 1 5 5v15h-6v-5.5a4 4 0 0 0-8 0V22H2V7a5 5 0 0 1 5-5Z"/><path fill="#ff7a3d" d="M12 13.2c1.9 1.5 2.6 3 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-.9.4-1.7 1-2.3.1.9.6 1.4 1.1 1.4.2-1.1.1-2.4.5-3.7Z"/></g></svg>`;
  for (const c of [home, ...tools]) {
    await page.evaluate(
      (card, logo) => {
        const pill = (t, bg, fg) => `<span style="display:inline-flex;align-items:center;padding:10px 20px;border-radius:999px;background:${bg};color:${fg};font:600 22px 'Inter Variable',sans-serif">${t}</span>`;
        document.body.innerHTML = `
        <div style="width:1200px;height:630px;box-sizing:border-box;padding:56px 64px;display:flex;flex-direction:column;background:#14110e;color:#f8f1e9;font-family:'Inter Variable',sans-serif;position:relative;overflow:hidden">
          <div style="position:absolute;right:-120px;top:-120px;width:520px;height:520px;border-radius:50%;background:${card.soft}"></div>
          <div style="position:absolute;right:80px;top:150px;width:220px;height:220px;border-radius:64px;background:${card.color};opacity:.9;transform:rotate(-8deg)"></div>
          <div style="position:relative;display:flex;align-items:center;gap:14px;font:700 30px 'Bricolage Grotesque Variable',sans-serif;letter-spacing:-.02em">${logo}Hearthbench</div>
          <div style="position:relative;flex:1;display:flex;flex-direction:column;justify-content:center;max-width:${card.slug ? 760 : 900}px">
            ${card.icon ? `<div style="width:76px;height:76px;border-radius:22px;background:${card.soft};display:grid;place-items:center;margin-bottom:26px;color:${card.color}"><div style="transform:scale(2)">${card.icon}</div></div>` : ''}
            <div style="font:750 ${card.slug ? 78 : 84}px/1.02 'Bricolage Grotesque Variable',sans-serif;letter-spacing:-.035em">${card.name}</div>
            <div style="margin-top:22px;font-size:28px;line-height:1.35;color:#c7baad">${card.desc}</div>
          </div>
          <div style="position:relative;display:flex;gap:12px">
            ${pill('Runs on your device', '#142a1d', '#5fdc98')}${pill('0 bytes uploaded', '#27211c', '#f8f1e9')}${pill(card.cat, card.soft, card.color)}${card.size ? pill(card.size, '#27211c', '#c7baad') : ''}
          </div>
        </div>`;
      },
      c,
      mark,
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
