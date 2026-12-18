import type { ModelInfo, ToolMeta } from '../types';

export interface ChatModel extends ModelInfo {
  blurb: string;
  /** Qwen3 models think out loud unless told not to. */
  thinking?: boolean;
}

export const CHAT_MODELS: ChatModel[] = [
  {
    id: 'Qwen3-0.6B-q4f16_1-MLC',
    name: 'Qwen3 0.6B',
    sizeMB: 350,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/Qwen/Qwen3-0.6B',
    author: 'Qwen team, Alibaba Cloud',
    runtime: 'web-llm',
    note: 'MLC build, 4-bit',
    blurb: 'Quick and capable. A good default for most laptops.',
    thinking: true,
  },
  {
    id: 'Qwen3-1.7B-q4f16_1-MLC',
    name: 'Qwen3 1.7B',
    sizeMB: 982,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/Qwen/Qwen3-1.7B',
    author: 'Qwen team, Alibaba Cloud',
    runtime: 'web-llm',
    note: 'MLC build, 4-bit',
    blurb: 'Noticeably smarter. Needs about 2 GB of GPU memory.',
    thinking: true,
  },
  {
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    name: 'SmolLM2 360M',
    sizeMB: 207,
    license: 'Apache-2.0',
    licenseUrl: 'https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct',
    author: 'Hugging Face',
    runtime: 'web-llm',
    note: 'MLC build, 4-bit',
    blurb: 'Tiny and fast. Best for phones and older GPUs.',
  },
  {
    id: 'Phi-4-mini-instruct-q4f16_1-MLC',
    name: 'Phi-4 mini',
    sizeMB: 2178,
    license: 'MIT',
    licenseUrl: 'https://huggingface.co/microsoft/Phi-4-mini-instruct',
    author: 'Microsoft',
    runtime: 'web-llm',
    note: 'MLC build, 4-bit',
    blurb: 'The strongest option here. A 2.2 GB download; desktop GPUs only.',
  },
];

const meta: ToolMeta = {
  slug: 'private-chat',
  name: 'Private AI chat',
  title: 'Private AI chat that runs on your device',
  blurb: 'An assistant that runs on your GPU. Nothing is logged.',
  description: 'Chat with an open-source language model running entirely in your browser on WebGPU. Your messages never leave this device: no account, no logs.',
  intro:
    'WebLLM compiles open models such as Qwen3 and Phi-4 mini to WebGPU shaders, so the whole conversation runs on your own graphics card. There is no server to send your messages to, no account and no chat history kept anywhere but this tab.',
  category: 'writing',
  keywords: ['chatgpt alternative', 'local llm', 'offline ai', 'webllm', 'qwen', 'phi', 'private assistant', 'no logs'],
  icon: 'chat',
  gpu: 'required',
  models: CHAT_MODELS,
  howItWorks: [
    'Pick a model. Sizes range from 207 MB to 2.2 GB; it downloads once and is cached.',
    'WebLLM compiles the model to WebGPU shaders for your graphics card (the first load takes a little longer).',
    'Type a message. Tokens are generated on your GPU and streamed into the chat as they are produced.',
    'Close the tab and the conversation is gone. Nothing is stored or sent anywhere.',
  ],
  faq: [
    { q: 'Do my messages leave my device?', a: 'No. The model runs on your GPU inside this tab. After the model downloads, chatting makes no network requests at all: you can even switch off Wi-Fi and keep chatting.' },
    { q: 'Why does it need WebGPU?', a: 'Language models do billions of calculations per word. WebGPU lets the browser use your graphics card for that, which is roughly 10–50× faster than the CPU. It is available in recent Chrome and Edge on desktop, and in Safari 26.' },
    { q: 'How good are these models?', a: 'They are small, so think "helpful assistant for drafting, rewriting and quick questions", not an expert. They can be confidently wrong, so double-check facts.' },
    { q: 'Is my chat history saved?', a: 'No. The conversation lives only in this tab\'s memory and is gone when you close or reload it. Use Copy to keep a transcript.' },
    { q: 'What do the licences allow?', a: 'Qwen3 and SmolLM2 are Apache-2.0 and Phi-4 mini is MIT, all of which allow commercial use.' },
  ],
  order: 6,
  tile: 'wide',
  preview: 'chat',
};

export default meta;
