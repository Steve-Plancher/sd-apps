import { Component, type ReactNode } from 'react'

/** Keeps one broken screen from blanking the app. Another tab, or Try again, starts fresh. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="rounded-2xl border border-border bg-surface-1 p-5">
        <p className="text-[18px] font-bold text-ink">This screen hit a problem</p>
        <p className="mt-1 text-[15px] text-ink-secondary">What you’ve logged is still saved. The other tabs keep working.</p>
        <button type="button" onClick={() => this.setState({ failed: false })}
          className="mt-4 h-12 rounded-xl bg-accent px-5 text-[16px] font-semibold text-accent-ink">
          Try again
        </button>
      </div>
    )
  }
}
