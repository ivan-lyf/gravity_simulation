import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useRef } from 'react'
import { Mesh } from 'three'
import { useStore } from '../state/store'

/** Drag length that maps to one au/yr of launch speed. */
const SPEED_PER_AU = 2.4

/** Invisible y = 0 catcher: click sets position, drag sets velocity. */
export function AddBodyPlane() {
  const mesh = useRef<Mesh>(null)
  const dragging = useRef(false)
  const { gl } = useThree()

  const tool = useStore((state) => state.tool)
  if (tool !== 'add') return null

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const { beginPlacement } = useStore.getState()
    dragging.current = true
    gl.domElement.setPointerCapture(event.pointerId)
    beginPlacement({ x: event.point.x, y: 0, z: event.point.z })
  }

  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    if (!dragging.current) return
    const { placing, updatePlacement } = useStore.getState()
    if (!placing) return

    const dx = event.point.x - placing.pos.x
    const dz = event.point.z - placing.pos.z

    // Shift converts the drag's depth component into vertical velocity.
    const vertical = event.shiftKey ? -dz * SPEED_PER_AU : 0
    updatePlacement({
      x: dx * SPEED_PER_AU,
      y: vertical,
      z: event.shiftKey ? 0 : dz * SPEED_PER_AU,
    })
  }

  const onPointerUp = (event: ThreeEvent<PointerEvent>) => {
    if (!dragging.current) return
    dragging.current = false
    gl.domElement.releasePointerCapture(event.pointerId)
    useStore.getState().openDraft()
  }

  return (
    <mesh
      ref={mesh}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <planeGeometry args={[2000, 2000]} />
      <meshBasicMaterial visible={false} />
    </mesh>
  )
}
