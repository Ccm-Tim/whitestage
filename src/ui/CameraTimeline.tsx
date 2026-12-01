import { useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { useStore } from '../store/useStore'
import { IconPin, IconScissors, IconTrash } from './Icons'

export function CameraTimeline() {
  const project = useStore((s) => s.project)
  const playhead = useStore((s) => s.playheadFrame)
  const selectedCameraId = useStore((s) => s.selectedCameraId)
  const setPlayhead = useStore((s) => s.setPlayhead)
  const selectCamera = useStore((s) => s.selectCamera)
  const setProgramCamera = useStore((s) => s.setProgramCamera)
  const patchCamera = useStore((s) => s.patchCamera)
  const addCameraKeyframe = useStore((s) => s.addCameraKeyframe)
  const removeCameraKeyframe = useStore((s) => s.removeCameraKeyframe)
  const trackRef = useRef<HTMLDivElement>(null)

  const duration = project?.timeline.durationFrames ?? 240
  const cameras = project?.cameras ?? []
  const cuts = project?.timeline.cameraCuts ?? []
  const selectedCamera = cameras.find((camera) => camera.id === selectedCameraId) ?? cameras[0]
  const cameraKeys = useMemo(
    () =>
      project?.animation.cameraTracks.find((track) => track.cameraId === selectedCamera?.id)?.keys ??
      [],
    [project?.animation.cameraTracks, selectedCamera?.id],
  )
  const hasKeyAtPlayhead = cameraKeys.some((key) => key.frame === playhead)

  if (!project || !selectedCamera) return null

  const frameLeft = (frame: number) => {
    const ratio = Math.min(1, Math.max(0, frame / Math.max(1, duration)))
    return `calc(${ratio * 100}% + ${10 - ratio * 20}px)`
  }

  const seekAt = (clientX: number) => {
    const element = trackRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    const usable = Math.max(1, rect.width - 20)
    const raw = Math.round(((clientX - rect.left - 10) / usable) * duration)
    setPlayhead(Math.max(0, Math.min(duration, raw)))
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    seekAt(event.clientX)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) seekAt(event.clientX)
  }

  const shots = cuts.map((cut, index) => {
    const next = cuts[index + 1]
    const end = next ? next.frame : duration
    return {
      ...cut,
      end,
      camera: cameras.find((camera) => camera.id === cut.cameraId),
    }
  })

  return (
    <div className="camera-timeline">
      <div className="cam-tl-head">
        <span className="cam-tl-kicker">镜头轨</span>
        <select
          className="select compact"
          value={selectedCamera.id}
          onChange={(event) => selectCamera(event.target.value)}
          title="选择要编辑镜头关键帧的机位"
        >
          {cameras.map((camera) => (
            <option key={camera.id} value={camera.id}>
              {camera.name}
            </option>
          ))}
        </select>
        <span className="cam-tl-tc">
          {String(Math.floor(playhead / Math.max(1, project.output.fps))).padStart(2, '0')}:
          {String(playhead % Math.max(1, project.output.fps)).padStart(2, '0')}
        </span>
        <label className="cam-tl-focal" title="当前机位焦距（mm）；改完在当前帧记录镜头关键帧">
          焦距
          <input
            type="number"
            min={8}
            max={300}
            step={1}
            value={Math.round(selectedCamera.focal)}
            onChange={(event) =>
              patchCamera(selectedCamera.id, {
                focal: Math.max(8, Math.min(300, Number(event.target.value) || 50)),
              })
            }
          />
          mm
        </label>
      </div>

      <div
        className="cam-tl-track"
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
      >
        <div className="cam-tl-rail" />
        {shots.map((shot) => {
          const width = Math.max(0, ((shot.end - shot.frame) / Math.max(1, duration)) * 100)
          return (
            <button
              key={shot.id}
              className={`cam-shot ${playhead >= shot.frame && playhead < shot.end ? 'active' : ''}`}
              style={{
                left: `calc(${(shot.frame / Math.max(1, duration)) * 100}% + ${
                  10 - (shot.frame / Math.max(1, duration)) * 20
                }px)`,
                width: `calc(${width}% - ${(width / 100) * 20}px)`,
              }}
              title={`${shot.frame}–${shot.end} · ${shot.camera?.name ?? '已删除机位'}；点击切到该镜头`}
              onClick={(event) => {
                event.stopPropagation()
                setPlayhead(shot.frame)
                setProgramCamera(shot.cameraId, shot.frame)
                selectCamera(shot.cameraId)
              }}
            >
              <span>{shot.camera?.name ?? '已删除机位'}</span>
            </button>
          )
        })}
        {cameraKeys.map((key) => (
          <button
            key={`cam-key-${key.frame}`}
            className={`cam-key ${key.frame === playhead ? 'active' : ''}`}
            style={{ left: frameLeft(key.frame) }}
            title={`${selectedCamera.name} 镜头关键帧 ${key.frame}`}
            onClick={(event) => {
              event.stopPropagation()
              setPlayhead(key.frame)
            }}
          >
            <IconPin size={9} />
          </button>
        ))}
        <div
          className="cam-tl-playhead"
          style={{ left: frameLeft(playhead) }}
          title={`当前帧 ${playhead}`}
        />
      </div>

      <div className="cam-tl-actions">
        <button
          className="icon-btn sm"
          title="在当前帧记录所选机位的镜头关键帧"
          onClick={() => addCameraKeyframe(selectedCamera.id)}
        >
          <IconPin size={13} />
        </button>
        <button
          className="icon-btn sm"
          title="删除当前帧的镜头关键帧"
          disabled={!hasKeyAtPlayhead}
          onClick={() => removeCameraKeyframe(selectedCamera.id)}
        >
          <IconTrash size={13} />
        </button>
        <button
          className="icon-btn sm"
          title="在当前帧切到所选机位"
          onClick={() => setProgramCamera(selectedCamera.id)}
        >
          <IconScissors size={13} />
        </button>
        <span className="cam-tl-count">
          {shots.length} 镜头 · {cameraKeys.length} 相机关键帧
        </span>
      </div>
    </div>
  )
}
