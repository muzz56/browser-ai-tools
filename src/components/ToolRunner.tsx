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
  return (
    <div className="card space-y-3 p-5" aria-busy="true" aria-label="Loading tool">
      <div className="shimmer h-5 w-1/3 rounded-md bg-surface-2" />
      <div className="shimmer h-40 rounded-xl bg-surface-2" />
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
