import { useEffect, useState } from 'react'
import { projection } from '../scene/projection'
import { useStore } from '../state/store'

export function StatusBar() {
  const version = useStore((state) => state.version)
  const status = useStore((state) => state.status)
  const tool = useStore((state) => state.tool)
  const draft = useStore((state) => state.draft)
  const cameraMode = useStore((state) => state.cameraMode)
  const [now, setNow] = useState(() => performance.now())
  const sim = useStore.getState().sim
  void version

  // Transient messages expire; the right-hand readouts are permanent.
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), 500)
    return () => clearInterval(id)
  }, [])

  const live = status && status.expires > now ? status : null
  const hint = draft
    ? '⏎ to add · esc to cancel'
    : tool === 'add'
      ? 'esc to cancel'
      : cameraMode === 'follow'
        ? 'f to unfollow'
        : null

  return (
    <div className="statusbar">
      {live && (
        <div className={`status-cell divide-right${live.tone === 'accent' ? ' warn' : ''}`}>
          {live.text}
        </div>
      )}
      {hint && <div className="status-cell divide-right">{hint}</div>}
      <div className="spacer" />
      <div className="status-cell divide-left">t = {sim.time.toFixed(2)} yr</div>
      <div className="status-cell divide-left">
        scale 1 au = {Math.round(projection.pxPerAu)} px
      </div>
    </div>
  )
}
