/** WebLLM models shared by the writing and developer tools (downloaded once, used by all of them). */
import type { LlmModel } from './webllm';

const qwen3 = (size: '0.6B' | '1.7B', mb: number, blurb: string): LlmModel => ({
  id: `Qwen3-${size}-q4f16_1-MLC`,
  name: `Qwen3 ${size}`,
  sizeMB: mb,
  license: 'Apache-2.0',
  licenseUrl: `https://huggingface.co/Qwen/Qwen3-${size}`,
  author: 'Qwen team, Alibaba Cloud',
  runtime: 'web-llm',
  note: 'MLC build, 4-bit',
  blurb,
  thinking: true,
});

export const WRITING_MODELS: LlmModel[] = [
  qwen3('1.7B', 982, 'Better writing. Needs about 2 GB of GPU memory.'),
  qwen3('0.6B', 350, 'Smaller and quicker. Fine for short texts and phones.'),
];

const coder = (size: '0.5B' | '1.5B', mb: number, blurb: string): LlmModel => ({
  id: `Qwen2.5-Coder-${size}-Instruct-q4f16_1-MLC`,
  name: `Qwen2.5 Coder ${size}`,
  sizeMB: mb,
  license: 'Apache-2.0',
  licenseUrl: `https://huggingface.co/Qwen/Qwen2.5-Coder-${size}-Instruct`,
  author: 'Qwen team, Alibaba Cloud',
  runtime: 'web-llm',
  note: 'MLC build, 4-bit',
  blurb,
});

export const CODE_MODELS: LlmModel[] = [
  coder('1.5B', 869, 'Trained on code. Needs about 1.7 GB of GPU memory.'),
  coder('0.5B', 278, 'A quick, small download. Good for short snippets.'),
];

export const WRITING_MOBILE = WRITING_MODELS[1].id;
export const CODE_MOBILE = CODE_MODELS[1].id;
