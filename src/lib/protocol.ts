/** Messages between a tool's UI (main thread) and its model worker. */

export type Device = 'webgpu' | 'wasm';

export interface FileProgress {
  file: string;
  loaded: number;
  total: number;
}

export type ToWorker =
  | { type: 'load'; device: Device; options?: Record<string, unknown> }
  | { type: 'run'; id: number; input: unknown };

export type FromWorker =
  | { type: 'progress'; file: string; loaded: number; total: number }
  | { type: 'status'; text: string }
  | { type: 'ready'; device: Device; info?: string }
  | { type: 'partial'; id: number; data: unknown }
  | { type: 'result'; id: number; data: unknown }
  | { type: 'error'; id?: number; message: string };
