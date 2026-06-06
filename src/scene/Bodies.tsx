import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { useStore } from '../state/store'
import { displayRadius, INK_HEX } from './scale'

/** Flat ink circles, not lit spheres. Positions are mutated each frame. */
export function Bodies() {
  const version = useStore((state) => state.version)
  const selectedId = useStore((state) => state.selectedId)
  const selectBody = useStore((state) => state.selectBody)
  const groups = useRef(new Map<number, Group>())

  const bodies = useMemo(() => useStore.getState().sim.bodies.slice(), [version])

  useFrame(() => {
    const live = useStore.getState().sim.bodies
    for (const body of live) {
      const group = groups.current.get(body.id)
      if (group) group.position.set(body.pos.x, body.pos.y, body.pos.z)
    }
  })

  const handleClick = (id: number) => (event: ThreeEvent<MouseEvent>) => {
    if (useStore.getState().tool === 'add') return
    event.stopPropagation()
    selectBody(id)
  }

  return (
    <>
      {bodies.map((body) => {
        const radius = displayRadius(body)
        const selected = body.id === selectedId
        const color = selected ? INK_HEX.accent : INK_HEX[body.ink]
        const hollow = body.ink === 'hollow' && !selected

        return (
          <group
            key={body.id}
            ref={(node) => {
              if (node) groups.current.set(body.id, node)
              else groups.current.delete(body.id)
            }}
            position={[body.pos.x, body.pos.y, body.pos.z]}
            onClick={handleClick(body.id)}
          >
            <mesh>
              <sphereGeometry args={[radius, 32, 24]} />
              <meshBasicMaterial color={hollow ? INK_HEX.hollow : color} fog={false} />
            </mesh>
            {hollow && (
              // Back-face shell reads as a 1.6px ink outline.
              <mesh scale={1.1}>
                <sphereGeometry args={[radius, 32, 24]} />
                <meshBasicMaterial color={INK_HEX.ink} side={1} fog={false} />
              </mesh>
            )}
          </group>
        )
      })}
    </>
  )
}
