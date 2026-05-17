import { create } from 'zustand'
import { PRESETS, presetByKey, type PresetKey } from '../physics/presets'
import { DEFAULT_PARAMS, Simulation, type BodySpec } from '../physics/simulation'
import type { Body, Ink, SimEvent, SimParams } from '../physics/types'
import { kmToAu } from '../physics/units'
import type { Vec3 } from '../physics/vec3'

export type Tool = 'select' | 'add'
export type CameraMode = 'orbit' | 'follow' | 'top'
export type RightPanel = 'physics' | 'inspector'

export interface Draft {
  pos: Vec3
  vel: Vec3
  mass: number // M☉
  radiusKm: number
  ink: Ink
  type: Body['type']
  name: string
}

interface StatusMessage {
  text: string
  tone: 'muted' | 'accent'
  expires: number
}

const STORAGE_KEY = 'gravity-sandbox-3d.scene'
const TRANSIENT_MS = 6000

let draftCounter = 0
const nextDraftName = () => `Kepler-${String.fromCharCode(98 + draftCounter++ % 25)}`

export interface AppState {
  /** Mutable, non-reactive. Components read it during the frame loop. */
  sim: Simulation
  /** Bumped when readouts should refresh; the 3D scene does not depend on it. */
  version: number

  running: boolean
  timeScale: number
  fps: number
  tool: Tool
  selectedId: number | null
  cameraMode: CameraMode
  resetViewToken: number
  draft: Draft | null
  /** Live drag state while aiming a new body. */
  placing: { pos: Vec3; vel: Vec3 } | null
  status: StatusMessage | null

  bump: () => void
  setFps: (fps: number) => void
  applyEvents: (events: SimEvent[]) => void

  toggleRunning: () => void
  stepOnce: () => void
  resetScene: () => void
  setParam: <K extends keyof SimParams>(key: K, value: SimParams[K]) => void
  setTimeScale: (value: number) => void
  clearTrails: () => void

  selectBody: (id: number | null) => void
  deleteSelected: () => void
  updateSelected: (patch: Partial<Pick<Body, 'mass' | 'radius' | 'ink' | 'pinned'>>) => void

  armAddTool: () => void
  cancelAdd: () => void
  beginPlacement: (pos: Vec3) => void
  updatePlacement: (vel: Vec3) => void
  openDraft: () => void
  setDraft: (patch: Partial<Draft>) => void
  commitDraft: () => void

  setCameraMode: (mode: CameraMode) => void
  resetView: () => void
  loadPreset: (key: PresetKey) => void
  saveScene: () => void
  loadScene: () => void
  shareScene: () => void
  setStatus: (text: string, tone?: 'muted' | 'accent') => void
}

const toSpec = (body: Body): BodySpec => ({
  name: body.name,
  mass: body.mass,
  radius: body.radius,
  pos: body.pos,
  vel: body.vel,
  ink: body.ink,
  type: body.type,
  pinned: body.pinned,
})

export const useStore = create<AppState>((set, get) => ({
  sim: new Simulation(),
  version: 0,

  running: false,
  timeScale: 1,
  fps: 0,
  tool: 'select',
  selectedId: null,
  cameraMode: 'orbit',
  resetViewToken: 0,
  draft: null,
  placing: null,
  status: { text: 'Ready', tone: 'muted', expires: Number.POSITIVE_INFINITY },

  bump: () => set((state) => ({ version: state.version + 1 })),
  setFps: (fps) => set({ fps }),

  applyEvents: (events) => {
    if (events.length === 0) return
    const merge = events.find((event) => event.kind === 'merge')
    const clamp = events.find((event) => event.kind === 'clamp')

    if (merge && merge.kind === 'merge') {
      get().setStatus(`${merge.name} absorbed ${merge.absorbed}`)
    } else if (clamp && clamp.kind === 'clamp') {
      get().setStatus(`Speed clamped to 0.5 c — ${clamp.name}`, 'accent')
    }

    // A merge can delete the selected body.
    const { sim, selectedId } = get()
    if (selectedId !== null && !sim.bodies.some((body) => body.id === selectedId)) {
      set({ selectedId: null })
    }
  },

  toggleRunning: () => set((state) => ({ running: !state.running })),

  stepOnce: () => {
    const { sim, applyEvents, bump } = get()
    set({ running: false })
    applyEvents(sim.step())
    bump()
  },

  resetScene: () => {
    get().sim.reset()
    set({ running: false, selectedId: null, draft: null, placing: null, tool: 'select' })
    get().setStatus('Scene cleared')
    get().bump()
  },

  setParam: (key, value) => {
    const { sim } = get()
    sim.params = { ...sim.params, [key]: value }
    if (key === 'maxTrailLength' || key === 'trailsVisible') {
      const limit = sim.params.maxTrailLength * 3
      for (const body of sim.bodies) {
        if (body.trail.length > limit) body.trail.splice(0, body.trail.length - limit)
      }
    }
    get().bump()
  },

  setTimeScale: (value) => set({ timeScale: value }),

  clearTrails: () => {
    get().sim.clearTrails()
    get().bump()
  },

  selectBody: (id) => {
    set({ selectedId: id })
    get().bump()
  },

  deleteSelected: () => {
    const { sim, selectedId } = get()
    if (selectedId === null) return
    const body = sim.bodies.find((candidate) => candidate.id === selectedId)
    sim.removeBody(selectedId)
    set({ selectedId: null, cameraMode: get().cameraMode === 'follow' ? 'orbit' : get().cameraMode })
    if (body) get().setStatus(`Deleted ${body.name}`)
    get().bump()
  },

  updateSelected: (patch) => {
    const { sim, selectedId } = get()
    const body = sim.bodies.find((candidate) => candidate.id === selectedId)
    if (!body) return
    Object.assign(body, patch)
    get().bump()
  },

  armAddTool: () => {
    set({ tool: 'add', running: false, placing: null, draft: null })
    get().setStatus('Add Body — click plane, drag to aim', 'accent')
  },

  cancelAdd: () => {
    set({ tool: 'select', placing: null, draft: null })
    get().setStatus('Ready')
  },

  beginPlacement: (pos) => set({ placing: { pos, vel: { x: 0, y: 0, z: 0 } } }),

  updatePlacement: (vel) => {
    const { placing } = get()
    if (placing) set({ placing: { ...placing, vel } })
  },

  openDraft: () => {
    const { placing } = get()
    if (!placing) return
    set({
      draft: {
        pos: placing.pos,
        vel: placing.vel,
        mass: 3.0e-6,
        radiusKm: 6371,
        ink: 'ink',
        type: 'planet',
        name: nextDraftName(),
      },
    })
    get().setStatus('Configuring new body', 'accent')
  },

  setDraft: (patch) => {
    const { draft } = get()
    if (draft) set({ draft: { ...draft, ...patch } })
  },

  commitDraft: () => {
    const { sim, draft } = get()
    if (!draft) return
    const body = sim.addBody({
      name: draft.name,
      mass: draft.mass,
      radius: kmToAu(draft.radiusKm),
      pos: draft.pos,
      vel: draft.vel,
      ink: draft.ink,
      type: draft.type,
    })
    set({ draft: null, placing: null, tool: 'select', selectedId: body.id, running: true })
    get().setStatus(`Added ${body.name}`)
    get().bump()
  },

  setCameraMode: (mode) => set({ cameraMode: mode }),

  resetView: () =>
    set((state) => ({ cameraMode: 'orbit', resetViewToken: state.resetViewToken + 1 })),

  loadPreset: (key) => {
    const preset = presetByKey(key)
    const { sim } = get()
    sim.reset()
    for (const spec of preset.build()) sim.addBody(spec)
    set({ running: true, selectedId: null, draft: null, placing: null, tool: 'select' })
    get().setStatus(`Loaded ${preset.name} — ${sim.bodies.length} bodies`)
    get().bump()
  },

  saveScene: () => {
    const { sim } = get()
    const payload = {
      params: sim.params,
      time: sim.time,
      bodies: sim.bodies.map(toSpec),
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
      get().setStatus(`Scene saved — ${sim.bodies.length} bodies`)
    } catch {
      get().setStatus('Save failed — storage unavailable', 'accent')
    }
  },

  loadScene: () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        get().setStatus('No saved scene', 'accent')
        return
      }
      const payload = JSON.parse(raw) as {
        params: SimParams
        time: number
        bodies: BodySpec[]
      }
      const { sim } = get()
      sim.reset()
      sim.params = { ...DEFAULT_PARAMS, ...payload.params }
      sim.time = payload.time ?? 0
      for (const spec of payload.bodies) sim.addBody(spec)
      set({ running: false, selectedId: null, draft: null, placing: null })
      get().setStatus(`Scene loaded — ${sim.bodies.length} bodies`)
      get().bump()
    } catch {
      get().setStatus('Load failed — file unreadable', 'accent')
    }
  },

  shareScene: () => {
    const { sim } = get()
    const payload = { params: sim.params, bodies: sim.bodies.map(toSpec) }
    try {
      const encoded = btoa(encodeURIComponent(JSON.stringify(payload)))
      const url = `${location.origin}${location.pathname}#scene=${encoded}`
      history.replaceState(null, '', `#scene=${encoded}`)
      void navigator.clipboard?.writeText(url)
      get().setStatus('Share link copied to clipboard')
    } catch {
      get().setStatus('Share failed — scene too large', 'accent')
    }
  },

  setStatus: (text, tone = 'muted') =>
    set({ status: { text, tone, expires: performance.now() + TRANSIENT_MS } }),
}))

/** Reads a `#scene=` payload on first load, falling back to a preset. */
export function bootstrapScene(): void {
  const hash = location.hash.match(/#scene=(.+)$/)
  if (hash) {
    try {
      const payload = JSON.parse(decodeURIComponent(atob(hash[1]))) as {
        params: SimParams
        bodies: BodySpec[]
      }
      const { sim } = useStore.getState()
      sim.reset()
      sim.params = { ...DEFAULT_PARAMS, ...payload.params }
      for (const spec of payload.bodies) sim.addBody(spec)
      useStore.setState({ running: true })
      useStore.getState().setStatus(`Shared scene — ${sim.bodies.length} bodies`)
      return
    } catch {
      useStore.getState().setStatus('Shared link unreadable', 'accent')
    }
  }
}

export const selectedBody = (state: AppState): Body | null =>
  state.sim.bodies.find((body) => body.id === state.selectedId) ?? null

export const presetList = PRESETS
