import { useEffect, useState } from 'react'
import { Viewport } from './scene/Viewport'
import { useStore } from './state/store'
import { AddBodyPanel } from './ui/AddBodyPanel'
import { EmptyState } from './ui/EmptyState'
import { LeftRail } from './ui/LeftRail'
import { MobileActionBar, MobileAppBar, MobileSheet } from './ui/MobileChrome'
import { RightPanel } from './ui/RightPanel'
import { StatusBar } from './ui/StatusBar'
import { TopBar } from './ui/TopBar'

function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)')
    const onChange = (event: MediaQueryListEvent) => setMobile(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return mobile
}

function useKeyboard() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (target.tagName === 'INPUT' || target.isContentEditable) {
        if (event.key === 'Escape') target.blur()
        return
      }

      const state = useStore.getState()
      switch (event.key) {
        case ' ':
          event.preventDefault()
          state.toggleRunning()
          break
        case 'a':
        case 'A':
          state.tool === 'add' ? state.cancelAdd() : state.armAddTool()
          break
        case 'f':
        case 'F':
          if (state.selectedId !== null) {
            state.setCameraMode(state.cameraMode === 'follow' ? 'orbit' : 'follow')
          }
          break
        case 'Delete':
        case 'Backspace':
          state.deleteSelected()
          break
        case 'Escape':
          if (state.tool === 'add') state.cancelAdd()
          else state.selectBody(null)
          break
        case 'Enter':
          if (state.draft) state.commitDraft()
          break
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

export default function App() {
  const mobile = useIsMobile()
  const version = useStore((state) => state.version)
  const draft = useStore((state) => state.draft)
  const empty = useStore.getState().sim.bodies.length === 0
  void version
  useKeyboard()

  if (mobile) {
    return (
      <div className="app">
        <MobileAppBar />
        <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
          <Viewport />
          {empty && <EmptyState />}
          {draft && <AddBodyPanel />}
        </div>
        <MobileSheet />
        <MobileActionBar onPresets={() => useStore.getState().resetScene()} />
        <StatusBar />
      </div>
    )
  }

  return (
    <div className="app">
      <TopBar />
      <div className="app-body">
        <LeftRail />
        <div style={{ position: 'relative', minWidth: 0 }}>
          <Viewport />
          {empty && <EmptyState />}
          {draft && <AddBodyPanel />}
        </div>
        <RightPanel />
      </div>
      <StatusBar />
    </div>
  )
}
