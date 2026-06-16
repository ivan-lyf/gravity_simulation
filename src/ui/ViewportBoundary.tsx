import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  message: string | null
}

/** Keeps a failed WebGL context from unmounting the whole app. */
export class ViewportBoundary extends Component<Props, State> {
  state: State = { message: null }

  static getDerivedStateFromError(error: unknown): State {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Viewport failed to render', error, info.componentStack)
  }

  render() {
    if (this.state.message === null) return this.props.children

    return (
      <div style={{ position: 'absolute', left: 72, top: 96, width: 520, maxWidth: 'calc(100% - 96px)' }}>
        <div
          style={{
            paddingBottom: 8,
            borderBottom: '1px solid var(--ink)',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.16em',
            color: 'var(--accent)',
          }}
        >
          VIEWPORT UNAVAILABLE
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.01em', margin: '18px 0 6px' }}>
          The viewport failed to start.
        </h1>
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.55, color: 'var(--ink-muted)', maxWidth: 400 }}>
          Nothing can be drawn, so the simulation is halted. The usual cause is an unavailable WebGL
          context — check that hardware acceleration is enabled in this browser.
        </p>
        <p style={{ marginTop: 14, fontSize: 11, color: 'var(--ink-label)', maxWidth: 400 }}>{this.state.message}</p>
      </div>
    )
  }
}
