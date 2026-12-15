import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

// WebLLM ships its own worker protocol; this file only hosts the engine off the main thread.
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg: MessageEvent) => handler.onmessage(msg);
