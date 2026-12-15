/** Browser capability detection, done once and memoised. */

export interface Capabilities {
  webgpu: boolean;
  /** GPU adapter supports 16-bit floats (needed by q4f16 / fp16 models). */
  shaderF16: boolean;
  gpuName: string;
  crossOriginIsolated: boolean;
  threads: number;
  mobile: boolean;
  /** navigator.deviceMemory (GB) where the browser exposes it. */
  memoryGB: number | null;
}

let cached: Promise<Capabilities> | null = null;

export function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  const uaData = (navigator as any).userAgentData;
  if (uaData && typeof uaData.mobile === 'boolean') return uaData.mobile;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
}

export function getCapabilities(): Promise<Capabilities> {
  cached ??= (async () => {
    let webgpu = false;
    let shaderF16 = false;
    let gpuName = '';
    try {
      const gpu = (navigator as any).gpu;
      if (gpu) {
        const adapter = await gpu.requestAdapter();
        if (adapter) {
          webgpu = true;
          shaderF16 = adapter.features?.has?.('shader-f16') ?? false;
          const info = adapter.info ?? (await adapter.requestAdapterInfo?.());
          gpuName = [info?.vendor, info?.architecture].filter(Boolean).join(' ');
        }
      }
    } catch {
      webgpu = false;
    }
    return {
      webgpu,
      shaderF16,
      gpuName,
      crossOriginIsolated: typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated,
      threads: navigator.hardwareConcurrency || 4,
      mobile: isMobile(),
      memoryGB: (navigator as any).deviceMemory ?? null,
    };
  })();
  return cached;
}
