# Hearthbench: AI tools that never upload your files

**Live: https://muzz56.github.io/browser-ai-tools/**

Hearthbench is a collection of free AI tools that run entirely in your browser. Each model downloads once, with your consent, and is cached on your device. After that, your photos, recordings and documents are processed locally on your GPU (WebGPU) or CPU (WebAssembly). Nothing is uploaded, there's no sign-up, no API key and no server bill.

![Hearthbench home page](docs/screenshots/home.png)

| Background remover | Transcribe & subtitles |
| --- | --- |
| ![Background remover with a portrait cut out on a transparent background](docs/screenshots/remove-background.png) | ![Transcription of a TED talk clip with clickable subtitle lines](docs/screenshots/transcribe.png) |
| **PII redactor** | **Private AI chat** |
| ![PII redactor highlighting names, emails, cards and addresses](docs/screenshots/redact-pii.png) | ![Private chat running Qwen3 on WebGPU](docs/screenshots/private-chat.png) |

<p align="center"><img src="docs/screenshots/mobile.png" alt="Hearthbench home page on a phone" width="300"></p>

## Tools

| Tool | What it does | Model | Licence | Download | WebGPU |
| --- | --- | --- | --- | --- | --- |
| [Background remover](https://muzz56.github.io/browser-ai-tools/remove-background/) | Cut-outs to transparent PNG or a solid colour | [ORMBG](https://huggingface.co/schirrmacher/ormbg) or [MODNet](https://github.com/ZHKKKe/MODNet) | Apache-2.0 | 44 MB / 7 MB | Optional |
| [Transcribe & subtitles](https://muzz56.github.io/browser-ai-tools/transcribe/) | Audio/video to transcript, SRT, VTT, TXT with word timestamps | [Whisper base / tiny](https://huggingface.co/openai/whisper-base) (timestamped ONNX) | Apache-2.0 | 77 MB / 41 MB | Optional |
| [Image to text (OCR)](https://muzz56.github.io/browser-ai-tools/image-to-text/) | Text from screenshots, scans and photos, 13 languages | [Tesseract 5 LSTM](https://github.com/naptha/tesseract.js) | Apache-2.0 | ~6 MB | Not used |
| [Alt text generator](https://muzz56.github.io/browser-ai-tools/alt-text/) | Alt text, detailed captions, `<img>` snippet | [Florence-2 base](https://huggingface.co/microsoft/Florence-2-base-ft) | MIT | 275 MB | Optional |
| [Summarizer](https://muzz56.github.io/browser-ai-tools/summarize/) | Key points / paragraph / TL;DR of text or PDFs (PDF.js) | [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) | Apache-2.0 | 512 MB | Not used (CPU) |
| [Private AI chat](https://muzz56.github.io/browser-ai-tools/private-chat/) | Streaming chat, "your messages never leave this device" | [Qwen3 0.6B / 1.7B](https://huggingface.co/Qwen/Qwen3-0.6B), [SmolLM2 360M](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct), [Phi-4 mini](https://huggingface.co/microsoft/Phi-4-mini-instruct) via WebLLM | Apache-2.0 / MIT | 207 MB – 2.2 GB | **Required** |
| [PII redactor](https://muzz56.github.io/browser-ai-tools/redact-pii/) | Masks names, places, emails, phones, cards (Luhn), SSN/SIN, IBANs, IPs, addresses | [DistilBERT NER](https://huggingface.co/dslim/distilbert-NER) + regex | Apache-2.0 | 66 MB (optional) | Optional |
| [Image upscaler 2×](https://muzz56.github.io/browser-ai-tools/upscale-image/) | Tiled super-resolution with before/after slider | [Swin2SR ×2 lightweight / classical](https://huggingface.co/caidas/swin2SR-classical-sr-x2-64) | Apache-2.0 | 8 MB / 54 MB | Optional |
| [Photo to 3D](https://muzz56.github.io/browser-ai-tools/depth-3d/) | Depth map + WebGL parallax, looping video export | [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf) | Apache-2.0 | 27 MB / 50 MB | Optional |
| [Click to select](https://muzz56.github.io/browser-ai-tools/click-segment/) | Click objects to cut them out (positive and negative points) | [SlimSAM](https://huggingface.co/Xenova/slimsam-77-uniform) | Apache-2.0 | 14 MB / 21 MB | Optional |
| [Ask an image](https://muzz56.github.io/browser-ai-tools/ask-image/) | Chat with a photo, chart or screenshot | [SmolVLM 256M / 500M](https://huggingface.co/HuggingFaceTB/SmolVLM-256M-Instruct) | Apache-2.0 | 180 MB / 345 MB | Optional |
| [Photo restorer](https://muzz56.github.io/browser-ai-tools/restore-photo/) | Removes noise and JPEG blocks, rebuilds detail ×4 | [Swin2SR real-world ×4](https://huggingface.co/caidas/swin2SR-realworld-sr-x4-64-bsrgan-psnr) | Apache-2.0 | 53 MB | Optional |
| [Photo search](https://muzz56.github.io/browser-ai-tools/photo-search/) | Search a folder of photos by describing them; find similar | [CLIP ViT-B/32](https://github.com/openai/CLIP) | MIT | 154 MB | Optional |
| [Camera backdrop](https://muzz56.github.io/browser-ai-tools/camera-backdrop/) | Live background blur, colour or picture swap; photo and video | [MediaPipe selfie segmenter](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) | Apache-2.0 | 250 KB | GPU delegate |
| [Object detector](https://muzz56.github.io/browser-ai-tools/object-detector/) | Live camera or photo, 80 object classes | [EfficientDet-Lite0](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector) | Apache-2.0 | 4.6 MB | GPU delegate |
| [Face blur](https://muzz56.github.io/browser-ai-tools/blur-faces/) | Finds faces (tiled for crowds) and blurs, pixelates or blocks them | [BlazeFace short range](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector) | Apache-2.0 | 230 KB | GPU delegate |
| [Photo metadata remover](https://muzz56.github.io/browser-ai-tools/strip-metadata/) | Shows GPS/camera/date EXIF and strips it losslessly | No model | – | – | Not used |
| [Text to speech](https://muzz56.github.io/browser-ai-tools/text-to-speech/) | 28 voices, dialogue mode with a voice per speaker, WAV | [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) via kokoro-js | Apache-2.0 | 92 MB | Not used |
| [Translator](https://muzz56.github.io/browser-ai-tools/translate/) | 24 languages; Chrome built-in Translator or Opus-MT fallback | [Opus-MT](https://huggingface.co/Helsinki-NLP) / Chrome Translator API | CC-BY-4.0 | 0 or ~106 MB per pair | Optional |
| [Chat with a PDF](https://muzz56.github.io/browser-ai-tools/chat-pdf/) | Local embeddings search + cited answers | [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) + Qwen3 via WebLLM | Apache-2.0 | 23 MB (+350 MB / 982 MB) | Optional (answers need it) |
| [Tone rewriter](https://muzz56.github.io/browser-ai-tools/rewrite-tone/) | Rewrite text as formal, friendly, concise… | Qwen3 0.6B / 1.7B via WebLLM | Apache-2.0 | 350 MB / 982 MB | **Required** |
| [Grammar fixer](https://muzz56.github.io/browser-ai-tools/fix-grammar/) | Corrections with a word-level diff | Qwen3 0.6B / 1.7B via WebLLM | Apache-2.0 | 350 MB / 982 MB | **Required** |
| [Reply drafter](https://muzz56.github.io/browser-ai-tools/reply-drafter/) | Draft replies to emails and messages | Qwen3 0.6B / 1.7B via WebLLM | Apache-2.0 | 350 MB / 982 MB | **Required** |
| [Code explainer](https://muzz56.github.io/browser-ai-tools/explain-code/) | Plain-English walkthrough of a snippet | [Qwen2.5 Coder 0.5B / 1.5B](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct) via WebLLM | Apache-2.0 | 278 MB / 869 MB | **Required** |
| [Regex builder](https://muzz56.github.io/browser-ai-tools/regex-builder/) | Describe a pattern, get a regex and a live tester | Qwen2.5 Coder via WebLLM | Apache-2.0 | 278 MB / 869 MB | **Required** |
| [SQL writer](https://muzz56.github.io/browser-ai-tools/sql-writer/) | Questions to SQL for your schema and dialect | Qwen2.5 Coder via WebLLM | Apache-2.0 | 278 MB / 869 MB | **Required** |
| [Commit message writer](https://muzz56.github.io/browser-ai-tools/commit-message/) | Conventional commit messages from a diff | Qwen2.5 Coder via WebLLM | Apache-2.0 | 278 MB / 869 MB | **Required** |
| [Text to JSON](https://muzz56.github.io/browser-ai-tools/text-to-json/) | Messy text to validated JSON | Qwen2.5 Coder via WebLLM | Apache-2.0 | 278 MB / 869 MB | **Required** |

Only models whose licences allow commercial use are included (for example, BRIA's RMBG is non-commercial and ISNet's ONNX card is AGPL, so both were left out). ONNX exports are by [onnx-community](https://huggingface.co/onnx-community) and [Xenova](https://huggingface.co/Xenova); WebLLM builds by [MLC AI](https://huggingface.co/mlc-ai). Full credits are on the [How it works page](https://muzz56.github.io/browser-ai-tools/about/#credits).

**Only the WebLLM tools (chat, writing and developer tools) require WebGPU.** Everything else runs on any modern browser with WebAssembly and uses WebGPU when it's there; Chat with a PDF falls back to ranked passages without it. If a GPU can't run a model's kernels, the worker automatically falls back to the CPU. Camera tools use MediaPipe on the main thread with its GPU delegate (CPU fallback); their small `.tflite` models are served from this site. Text to speech converts text to phonemes with the phonemizer package (Apache-2.0), which is built on eSpeak NG (GPL-3.0).

## Design

v3 is a playful bento: warm charcoal and kraft neutrals, one ember accent, a soft colour per category, Bricolage Grotesque headings, 20–24 px rounded tiles and chunky buttons that press down. The home page is a bento grid with bigger tiles for headline tools; each tile has a tiny CSS-only looping preview that pauses off-screen and under reduced motion, with category chips, instant search and "New" badges. Tool pages share one workspace: a drop zone (with paste), a model card (name, size, licence, "runs on your device"), live download progress and a springy reveal for the result. Only `transform` and `opacity` are animated. Tokens live in one place: [`src/styles/global.css`](src/styles/global.css).

| v2 (Swiss monochrome) | v3 (playful bento) |
| --- | --- |
| ![v2 home page](docs/design/after-home-1440-dark.png) | ![v3 home page](docs/design/v3-home-1440-dark.png) |
| ![v2 tool page, light](docs/design/after-tool-1440-light.png) | ![v3 tool page, light](docs/design/v3-tool-1440-light.png) |

The critique behind v2 is in [`docs/design/CRITIQUE.md`](docs/design/CRITIQUE.md); v1 screenshots are in [`docs/design/`](docs/design/).

## How it works

- **Consent before download.** Every tool shows the model's size and licence and fetches nothing until you press "Download model (xx MB)". Downloads stream progress and can be cancelled. Phones get a warning before large downloads.
- **Models run in Web Workers.** Transformers.js (ONNX Runtime Web) picks WebGPU when available and falls back to multi-threaded WASM. WebLLM runs the chat models on WebGPU. tesseract.js runs OCR.
- **Cached on device.** Files live in Cache Storage (and IndexedDB for Tesseract). The [Manage downloaded models](https://muzz56.github.io/browser-ai-tools/models/) page lists them by size and deletes them.
- **No uploads.** After a model has loaded, processing makes zero network requests. Check the Network tab, or switch on airplane mode.
- **Cross-origin isolation** (needed for multi-threaded WASM): GitHub Pages can't set COOP/COEP headers, so [`public/coi-sw.js`](public/coi-sw.js), a small service worker, adds them to same-origin responses (it never caches or touches cross-origin requests). [`vercel.json`](vercel.json) sets the real headers for a Vercel deploy.
- **SEO.** Every tool has its own static page with title, description, Open Graph image, JSON-LD (WebApplication, FAQPage, BreadcrumbList), a how-it-works section and an FAQ. `sitemap-index.xml` and `robots.txt` are generated.

## How to add a tool

Every tool is one folder in [`src/tools/`](src/tools). The registry finds it automatically: the home grid, category filters, search, tool page, credits table and sitemap are all generated from the metadata.

1. Create `src/tools/<slug>/meta.ts` exporting a `ToolMeta` ([`src/tools/types.ts`](src/tools/types.ts)): name, title, description, category, keywords, icon, `gpu` (`optional` | `required` | `none`), models (id, size, licence, link), how-it-works steps and FAQ.
2. Create `src/tools/<slug>/worker.ts` with `defineWorker({ load, run })` from [`src/lib/worker-runtime.ts`](src/lib/worker-runtime.ts). `load` receives the device and a `progress` callback to pass to Transformers.js; `run` gets the input and can stream `partial()` results.
3. Create `src/tools/<slug>/App.tsx` (default export). Use `useModelWorker` for the worker plus `<ModelGate>`, `<DropZone>`, `<CopyButton>` and `<DownloadButton>` from `src/components/kit/` to get consent, progress, cancel, caching and the WebGPU and mobile checks for free.
4. Add an icon path to [`src/components/ToolIcon.astro`](src/components/ToolIcon.astro) if you need a new one. Run `npm run build`: the page `/<slug>/` exists and appears on the home page.

See [`src/tools/remove-background/`](src/tools/remove-background) for a compact example.

## Stack

- [Astro 7](https://astro.build) static output with [React 19](https://react.dev) islands (one lazy JS chunk per tool), TypeScript and [Tailwind CSS 4](https://tailwindcss.com)
- [Transformers.js 4](https://github.com/huggingface/transformers.js) on [ONNX Runtime Web](https://onnxruntime.ai) (WebGPU + WASM), [WebLLM](https://github.com/mlc-ai/web-llm), [tesseract.js](https://github.com/naptha/tesseract.js), [PDF.js](https://mozilla.github.io/pdf.js/)
- Self-hosted fonts (Schibsted Grotesk for display, Inter for text, JetBrains Mono for numbers) and [Lucide](https://lucide.dev) icons. There are no third-party requests except model downloads from Hugging Face and the WebLLM/Tesseract runtime files
- Dark theme by default plus a designed light theme; responsive from 360 px; keyboard and screen-reader friendly (skip link, labelled controls, live regions, arrow-key navigation on the tool index, reduced-motion support)

## Develop

Requires Node 22.23+ (Astro 7).

```bash
npm install
npm run dev        # http://localhost:4321/browser-ai-tools/
npm run build      # static site in dist/
npm run preview
```

Workers are most reliable in the production build, so test models with `npm run build && npm run preview`. Add `?device=wasm` to any tool URL to force the CPU path.

`node scripts/capture.mjs` (with the preview server running) regenerates the Open Graph images and these screenshots using your local Chrome (`node scripts/capture.mjs shots transcribe` retakes one).

## Deploy

GitHub Pages serves the `gh-pages` branch root. There's no Actions workflow:

```bash
npm run deploy     # builds and force-pushes dist/ to gh-pages
```

For Vercel (root path), import the repo; `vercel.json` builds with `BASE_PATH=/` and sends the COOP/COEP headers, so the service worker is not needed there. Set `SITE_URL` to your domain for canonical URLs and the sitemap.

---

Code is [MIT](LICENSE); each model keeps its own licence (above). Built by [Muzammil](https://muzz56.github.io/portfolio/). Built with AI-assisted engineering (Claude Code).
