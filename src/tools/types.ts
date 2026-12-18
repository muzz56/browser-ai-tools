/**
 * Tool registry types.
 *
 * Every tool lives in its own folder under src/tools/<slug>/ with:
 *   meta.ts   — default-exports a ToolMeta (drives the home grid, search, page SEO, sitemap)
 *   App.tsx   — default-exports the React island that runs the tool
 *   worker.ts — (optional) the Web Worker that loads and runs the model
 *
 * Nothing else needs to be registered: src/tools/registry.ts picks the folder up with import.meta.glob.
 */

export type Category = 'image' | 'video' | 'audio' | 'writing' | 'docs' | 'dev' | 'privacy';

export type Runtime = 'transformers.js' | 'web-llm' | 'tesseract.js' | 'mediapipe' | 'onnxruntime-web' | 'chrome-ai' | 'kokoro-js';

/** How the tool uses WebGPU. */
export type GpuNeed =
  /** Runs anywhere (WASM); WebGPU makes it faster when present. */
  | 'optional'
  /** Will not run without WebGPU. */
  | 'required'
  /** No model or GPU involved. */
  | 'none';

export interface ModelInfo {
  /** Hugging Face repo id (or WebLLM model id). */
  id: string;
  /** Human-friendly name. */
  name: string;
  /** Approximate download size in MB (the bytes fetched once and cached). */
  sizeMB: number;
  /** Download size when running on WebGPU, if a different precision is used there. */
  webgpuSizeMB?: number;
  /** Licence as stated on the original model card. */
  license: string;
  /** Link to the licence or model card. */
  licenseUrl: string;
  /** Who made it, for credits. */
  author: string;
  runtime: Runtime;
  /** Extra note shown in credits, e.g. "ONNX export by onnx-community". */
  note?: string;
}

export interface Faq {
  q: string;
  a: string;
}

export interface ToolMeta {
  slug: string;
  /** Short name for cards and nav: "Background remover". */
  name: string;
  /** Page <title> / H1: "Remove image backgrounds privately". */
  title: string;
  /** One sentence for cards and meta description (≤ 160 chars). */
  description: string;
  /** One short line for the tool index (keep it under ~60 characters). */
  blurb: string;
  /** Longer intro paragraph on the tool page. */
  intro: string;
  category: Category;
  /** Search keywords that aren't already in name/description. */
  keywords: string[];
  /** Emoji-free glyph name from src/components/Icon.astro. */
  icon: string;
  gpu: GpuNeed;
  models: ModelInfo[];
  /** Ordered list of "how it works" steps. */
  howItWorks: string[];
  faq: Faq[];
  /** Sort order on the home grid (lower first). */
  order: number;
  /** Optional "new" ribbon. */
  isNew?: boolean;
  /** Headline tools get a bigger tile on the home page. */
  tile?: 'hero' | 'wide' | 'normal';
  /** Which tiny looping preview the home tile shows (see src/components/TilePreview.astro). */
  preview?: string;
  /** Needs a camera (shown on the tile and page). */
  camera?: boolean;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  image: 'Image',
  video: 'Camera & video',
  audio: 'Audio & voice',
  writing: 'Writing & chat',
  docs: 'Documents & PDF',
  dev: 'Developer',
  privacy: 'Privacy',
};
