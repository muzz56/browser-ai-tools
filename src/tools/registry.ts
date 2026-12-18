import type { ComponentType } from 'react';
import type { Category, ToolMeta } from './types';
import { CATEGORY_LABELS } from './types';

/**
 * The tool registry. Every folder in src/tools/ with a meta.ts is a tool.
 * Metadata is loaded eagerly (it's tiny); the React app is a lazy chunk per tool.
 */
const metaModules = import.meta.glob<{ default: ToolMeta }>('./*/meta.ts', { eager: true });

export const tools: ToolMeta[] = Object.values(metaModules)
  .map((m) => m.default)
  .sort((a, b) => a.order - b.order);

export function getTool(slug: string): ToolMeta | undefined {
  return tools.find((t) => t.slug === slug);
}

export const categories = (Object.keys(CATEGORY_LABELS) as Category[])
  .map((id) => ({ id, label: CATEGORY_LABELS[id], count: tools.filter((t) => t.category === id).length }))
  .filter((c) => c.count > 0);

/** Lazy loaders for each tool's React app, keyed by slug (folder name must equal slug). */
const appModules = import.meta.glob<{ default: ComponentType }>('./*/App.tsx');

export function loadToolApp(slug: string) {
  const loader = appModules[`./${slug}/App.tsx`];
  if (!loader) throw new Error(`No App.tsx for tool "${slug}"`);
  return loader();
}

/** Every model used by any tool, de-duplicated by id (for credits and the models page). */
export function allModels() {
  const seen = new Map<string, ToolMeta['models'][number] & { tools: string[] }>();
  for (const t of tools) {
    for (const m of t.models) {
      const entry = seen.get(m.id) ?? { ...m, tools: [] };
      entry.tools.push(t.name);
      seen.set(m.id, entry);
    }
  }
  return [...seen.values()];
}

export function formatMB(mb: number) {
  return mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : mb < 1 ? `${Math.max(1, Math.round(mb * 1000))} KB` : `${Math.round(mb)} MB`;
}
