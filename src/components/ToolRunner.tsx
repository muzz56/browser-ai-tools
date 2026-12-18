import { Component, lazy, Suspense, useMemo, type ReactNode } from 'react';
import { loadToolApp } from '../tools/registry';

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error)
      return (
        <div className="card p-5 text-sm" role="alert">
          <p className="font-semibold text-danger">Something went wrong loading this tool.</p>
          <p className="mt-1 text-muted">{this.state.error.message}</p>
          <button type="button" className="btn-ghost mt-3" onClick={() => location.reload()}>
            Reload the page
          </button>
        </div>
      );
    return this.props.children;
  }
}

function Skeleton() {
  // Shaped like what's coming: the model card, then the drop zone.
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading tool">
      <div className="card flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-2.5 w-14 rounded-sm bg-surface-2" />
              <div className="shimmer h-4 w-20 rounded-sm bg-surface-2" />
            </div>
          ))}
        </div>
        <div className="shimmer h-11 w-52 rounded-lg bg-surface-2" />
      </div>
      <div className="shimmer min-h-64 rounded-[24px] border-2 border-dashed border-line-strong bg-surface sm:min-h-80" />
    </div>
  );
}

/** Client-only island that lazy-loads the tool's own React app (one JS chunk per tool). */
export default function ToolRunner({ slug }: { slug: string }) {
  const App = useMemo(() => lazy(() => loadToolApp(slug)), [slug]);
  return (
    <Boundary>
      <Suspense fallback={<Skeleton />}>
        <App />
      </Suspense>
    </Boundary>
  );
}
