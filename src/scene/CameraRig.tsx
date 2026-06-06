import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useStore } from '../state/store'

const HOME = { x: 0, y: 8.5, z: 21 }

export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const cameraMode = useStore((state) => state.cameraMode)
  const resetViewToken = useStore((state) => state.resetViewToken)
  const tool = useStore((state) => state.tool)

  useEffect(() => {
    camera.position.set(HOME.x, HOME.y, HOME.z)
    controls.current?.target.set(0, 0, 0)
    controls.current?.update()
  }, [camera, resetViewToken])

  useEffect(() => {
    if (cameraMode !== 'top') return
    const distance = camera.position.length()
    camera.position.set(0, distance, 0.001)
    controls.current?.target.set(0, 0, 0)
    controls.current?.update()
  }, [camera, cameraMode])

  useFrame(() => {
    if (cameraMode !== 'follow') return
    const { sim, selectedId } = useStore.getState()
    const body = sim.bodies.find((candidate) => candidate.id === selectedId)
    const target = controls.current?.target
    if (!body || !target) return

    // Carry the camera along with the target so the framing holds.
    const dx = body.pos.x - target.x
    const dy = body.pos.y - target.y
    const dz = body.pos.z - target.z
    target.set(body.pos.x, body.pos.y, body.pos.z)
    camera.position.x += dx
    camera.position.y += dy
    camera.position.z += dz
    controls.current?.update()
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      // The add tool owns the drag gesture while it is armed.
      enableRotate={tool !== 'add'}
      enablePan={tool !== 'add'}
      enableDamping
      dampingFactor={0.12}
      minDistance={0.5}
      maxDistance={600}
    />
  )
}
