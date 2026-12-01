import type { Engine } from '../engine/Engine'
import type { CameraConfig, SceneObject } from '../core/types'
import { ASPECTS } from '../core/constants'
import { BUILTIN_ACTION_CLIPS } from '../core/actions'
import { activeCameraIdAt } from '../core/timeline'
import { exportVideo, type VideoFormat, type VideoSource } from '../export/video'
import { sanitizeFileName } from '../storage/projectFile'
import { useStore } from '../store/useStore'

let agentEngine: Engine | null = null

export function setAgentEngine(engine: Engine | null) {
  agentEngine = engine
}

type Params = Record<string, unknown>

const str = (params: Params, key: string): string => {
  const value = params[key]
  if (typeof value !== 'string' || !value) throw new Error(`缺少参数 ${key}`)
  return value
}

export const AGENT_COMMANDS = [
  { method: 'app.status', description: '当前应用 / 工程 / 选中状态' },
  { method: 'app.listProjects', description: '读取本地工程历史列表' },
  { method: 'app.getProject', description: '读取当前工程 JSON' },
  { method: 'app.createProject', params: { name: 'string', aspect: '16:9|9:16|4:3|3:4|21:9' } },
  { method: 'app.openProject', params: { id: 'string' } },
  { method: 'app.save', description: '保存当前工程' },
  { method: 'app.closeProject', description: '返回开始页' },
  { method: 'project.patch', params: { name: 'string?', stage: 'object?', output: 'object?', ui: 'object?' } },
  { method: 'camera.list', description: '列出机位' },
  { method: 'camera.add', description: '新建机位并选中' },
  { method: 'camera.select', params: { id: 'string' } },
  { method: 'camera.update', params: { id: 'string', patch: 'Partial<CameraConfig>' } },
  { method: 'camera.remove', params: { id: 'string' } },
  { method: 'camera.setTarget', params: { id: 'string', target: 'CameraTargetLock' } },
  { method: 'camera.unlock', params: { id: 'string' } },
  { method: 'camera.listKeys', params: { id: 'string?' } },
  { method: 'camera.addKeyframe', params: { id: 'string?', frame: 'number?' } },
  { method: 'camera.removeKeyframe', params: { id: 'string?', frame: 'number?' } },
  { method: 'object.list', description: '列出场景对象' },
  { method: 'object.add', params: { presetId: 'string' } },
  { method: 'object.addCustom', params: { customId: 'string' } },
  { method: 'object.select', params: { id: 'string' } },
  { method: 'object.update', params: { id: 'string', patch: 'Partial<SceneObject>' } },
  { method: 'object.remove', params: { id: 'string' } },
  { method: 'object.duplicate', params: { id: 'string' } },
  { method: 'stage.update', params: { patch: 'Partial<StageSettings>' } },
  { method: 'preview.update', params: { patch: 'Partial<PreviewState>' } },
  { method: 'output.update', params: { patch: 'Partial<OutputSettings>' } },
  { method: 'background.setSolid', params: { color: 'string', preset: 'white|green|blue|custom' } },
  { method: 'background.board.active', params: { id: 'string' } },
  { method: 'background.board.updateItem', params: { id: 'string', patch: 'Partial<BoardItem>' } },
  { method: 'background.board.remove', params: { id: 'string' } },
  { method: 'background.board.align', description: '按宽度横向拼接' },
  { method: 'background.board.update', params: { patch: 'Partial<BoardBackground>' } },
  { method: 'background.board.lock', params: { locked: 'boolean' } },
  { method: 'background.board.sort', description: '按文件名序号排序' },
  { method: 'background.board.fallback', params: { color: 'string' } },
  { method: 'tool.set', params: { tool: 'select|translate|rotate|scale' } },
  { method: 'timeline.list', description: '列出时间线关键帧与切镜' },
  { method: 'timeline.addKeyframe', description: '在当前帧记录 / 更新关键帧' },
  { method: 'timeline.removeKeyframe', params: { frame: 'number?' } },
  { method: 'timeline.removeKeyframes', params: { frames: 'number[]' } },
  { method: 'timeline.listCuts', description: '列出节目切镜' },
  { method: 'timeline.addCut', params: { cameraId: 'string?', frame: 'number?' } },
  { method: 'timeline.removeCut', params: { frame: 'number?' } },
  { method: 'timeline.setPlayhead', params: { frame: 'number' } },
  { method: 'timeline.play', description: '播放' },
  { method: 'timeline.pause', description: '暂停' },
  { method: 'timeline.setDuration', params: { frames: 'number' } },
  { method: 'timeline.setAutoKey', params: { enabled: 'boolean' } },
  { method: 'timeline.clear', description: '清空关键帧' },
  { method: 'pose.list', params: { objectId: 'string?' } },
  { method: 'pose.addKeyframe', params: { objectId: 'string?', frame: 'number?' } },
  { method: 'pose.removeKeyframe', params: { objectId: 'string?', frame: 'number?' } },
  { method: 'pose.clear', description: '清空所有姿势关键帧' },
  { method: 'action.list', description: '列出内置动作片段' },
  { method: 'action.apply', params: { clipId: 'string', objectId: 'string?', frame: 'number?' } },
  { method: 'editor.focus', description: '聚焦当前选中对象' },
  { method: 'editor.screenshot', params: { maxWidth: 'number?' }, description: '当前预览画面截图 dataURL' },
  { method: 'render.frame', params: { frame: 'number?', width: 'number?', height: 'number?' }, description: '渲染单帧 PNG dataURL' },
  { method: 'render.video', params: { format: 'webm|mp4|mov|flv|png', width: 'number?', height: 'number?', from: 'number?', to: 'number?', fps: 'number?', bitrate: 'number?', source: 'camera|preview' }, description: '渲染视频或 PNG 序列并写入 Agent artifacts' },
  { method: 'history.undo', description: '撤销上一步编辑' },
  { method: 'history.redo', description: '重做' },
  { method: 'history.status', description: '撤销 / 重做栈状态' },
  { method: 'agent.ping', description: '连通性检查' },
]

export async function executeAgentCommand(method: string, params: Params = {}): Promise<unknown> {
  const state = () => useStore.getState()
  const project = () => {
    const current = state().project
    if (!current) throw new Error('当前没有打开的工程')
    return current
  }

  switch (method) {
    case 'history.status':
      return {
        undo: state().undoStack.length,
        redo: state().redoStack.length,
        canUndo: state().undoStack.length > 0,
        canRedo: state().redoStack.length > 0,
      }

    case 'history.undo':
      state().undo()
      return {
        undo: state().undoStack.length,
        redo: state().redoStack.length,
      }

    case 'history.redo':
      state().redo()
      return {
        undo: state().undoStack.length,
        redo: state().redoStack.length,
      }

    case 'agent.ping':
      return { pong: true, time: Date.now(), commands: AGENT_COMMANDS.length }

    case 'app.status': {
      const current = state()
      return {
        booted: current.booted,
        view: current.view,
        project: current.project
          ? {
              id: current.project.id,
              name: current.project.name,
              cameras: current.project.cameras.length,
              objects: current.project.objects.length,
              selectedCameraId: current.selectedCameraId,
              selectedObjectId: current.selectedObjectId,
            }
          : null,
        dirty: current.dirty,
        agentPort: 8787,
        canUndo: current.undoStack.length > 0,
        canRedo: current.redoStack.length > 0,
        timeline: {
          playhead: current.playheadFrame,
          playing: current.playing,
          autoKey: current.autoKey,
          keyframes: current.project?.timeline.keyframes.map((item) => item.frame) ?? [],
        },
      }
    }

    case 'app.listProjects':
      await state().refreshHistory()
      return state().history.map((item) => ({
        id: item.id,
        name: item.name,
        updatedAt: item.updatedAt,
        cameras: item.json?.cameras?.length ?? 0,
        objects: item.json?.objects?.length ?? 0,
      }))

    case 'app.getProject':
      return JSON.parse(JSON.stringify(project()))

    case 'app.createProject':
      await state().createNewProject(String(params.name ?? 'Agent 新建工程'))
      if (typeof params.aspect === 'string') {
        state().setOutputAspect(params.aspect as never)
      }
      return { project: state().project ? JSON.parse(JSON.stringify(state().project)) : null }

    case 'app.openProject':
      await state().openProject(str(params, 'id'))
      return { projectId: state().project?.id ?? null }

    case 'app.save':
      await state().save({ silent: true })
      return { savedAt: state().lastSavedAt }

    case 'app.closeProject':
      await state().save({ silent: true })
      await state().closeProject()
      return { view: state().view }

    case 'project.patch': {
      const patch = (params.patch ?? {}) as Record<string, unknown>
      state().update((current) => {
        if (typeof patch.name === 'string' && patch.name.trim()) current.name = patch.name.trim()
        if (patch.stage && typeof patch.stage === 'object') {
          Object.assign(current.stage, patch.stage)
        }
        if (patch.output && typeof patch.output === 'object') {
          Object.assign(current.output, patch.output)
        }
        if (patch.ui && typeof patch.ui === 'object') {
          Object.assign(current.ui, patch.ui)
        }
      })
      return { project: JSON.parse(JSON.stringify(project())) }
    }

    case 'camera.list':
      return project().cameras.map((camera) => ({
        ...camera,
        preview: project().ui.preview.cameraId === camera.id,
      }))

    case 'camera.add':
      state().addCamera()
      return { camera: project().cameras[project().cameras.length - 1] }

    case 'camera.select':
      state().selectCamera(str(params, 'id'))
      return { selectedCameraId: state().selectedCameraId }

    case 'camera.update':
      state().patchCamera(str(params, 'id'), (params.patch ?? {}) as Partial<CameraConfig>)
      return { camera: project().cameras.find((item) => item.id === params.id) ?? null }

    case 'camera.remove':
      state().removeCamera(str(params, 'id'))
      return { cameras: project().cameras.length }

    case 'camera.setTarget':
      state().setCameraTarget(str(params, 'id'), params.target as never)
      return { camera: project().cameras.find((item) => item.id === params.id) ?? null }

    case 'camera.unlock':
      state().unlockCamera(str(params, 'id'))
      return { ok: true }

    case 'camera.listKeys': {
      const cameraId = typeof params.id === 'string' ? params.id : state().selectedCameraId
      const track = project().animation.cameraTracks.find((item) => item.cameraId === cameraId)
      return {
        cameraId,
        keys: track?.keys ?? [],
        playhead: state().playheadFrame,
      }
    }

    case 'camera.addKeyframe': {
      const cameraId =
        typeof params.id === 'string' ? params.id : state().selectedCameraId ?? project().cameras[0]?.id
      if (!cameraId) throw new Error('没有可用机位')
      if (typeof params.frame === 'number') state().setPlayhead(params.frame)
      state().addCameraKeyframe(cameraId)
      const track = project().animation.cameraTracks.find((item) => item.cameraId === cameraId)
      return { cameraId, keys: track?.keys ?? [], playhead: state().playheadFrame }
    }

    case 'camera.removeKeyframe': {
      const cameraId =
        typeof params.id === 'string' ? params.id : state().selectedCameraId ?? project().cameras[0]?.id
      if (!cameraId) throw new Error('没有可用机位')
      if (typeof params.frame === 'number') state().setPlayhead(params.frame)
      state().removeCameraKeyframe(cameraId)
      const track = project().animation.cameraTracks.find((item) => item.cameraId === cameraId)
      return { cameraId, keys: track?.keys ?? [] }
    }

    case 'object.list':
      return project().objects.map((object) => ({ ...object }))

    case 'object.add':
      state().addObject(str(params, 'presetId'))
      return { object: project().objects[project().objects.length - 1] }

    case 'object.addCustom':
      state().addCustomCharacter(str(params, 'customId'))
      return { object: project().objects[project().objects.length - 1] }

    case 'object.select':
      state().selectObject(str(params, 'id'))
      return { selectedObjectId: state().selectedObjectId }

    case 'object.update':
      state().patchObject(str(params, 'id'), (params.patch ?? {}) as Partial<SceneObject>)
      return { object: project().objects.find((item) => item.id === params.id) ?? null }

    case 'object.remove':
      state().removeObject(str(params, 'id'))
      return { objects: project().objects.length }

    case 'object.duplicate':
      state().duplicateObject(str(params, 'id'))
      return { object: project().objects[project().objects.length - 1] }

    case 'stage.update': {
      const patch = (params.patch ?? {}) as Partial<{
        grid: boolean
        gridWidth: number
        whiteFloor: boolean
        shadows: boolean
        fog: boolean
      }>
      state().update((current) => {
        Object.assign(current.stage, patch)
      })
      return { stage: project().stage }
    }

    case 'preview.update':
      state().setPreview(params.patch as never)
      return { preview: project().ui.preview }

    case 'output.update': {
      const patch = (params.patch ?? {}) as Record<string, unknown>
      if (typeof patch.aspect === 'string') {
        state().setOutputAspect(patch.aspect as never)
      }
      state().update((current) => {
        if (typeof patch.width === 'number') current.output.width = Math.round(patch.width)
        if (typeof patch.height === 'number') current.output.height = Math.round(patch.height)
        if (typeof patch.fps === 'number') current.output.fps = Math.round(patch.fps)
      })
      return { output: project().output }
    }

    case 'background.setSolid':
      state().setBackground({
        kind: 'solid',
        color: str(params, 'color'),
        preset: (params.preset as never) ?? 'custom',
      })
      return { background: project().background }

    case 'background.board.active':
      state().setActiveBoardItem(str(params, 'id'))
      return { activeId: (project().background as { activeId?: string }).activeId }

    case 'background.board.updateItem':
      state().updateBoardItem(str(params, 'id'), (params.patch ?? {}) as never)
      return { background: project().background }

    case 'background.board.remove':
      state().removeBoardItem(str(params, 'id'))
      return { background: project().background }

    case 'background.board.align':
      state().alignBoard()
      return { background: project().background }

    case 'background.board.update':
      state().updateBoardBackground((params.patch ?? {}) as never)
      return { background: project().background }

    case 'background.board.lock':
      state().setBoardLocked(params.locked === true)
      return { background: project().background }

    case 'background.board.sort':
      state().sortBoardByName()
      return { background: project().background }

    case 'background.board.fallback':
      state().updateBoardBackground({ fallbackColor: str(params, 'color') })
      return { background: project().background }

    case 'tool.set':
      state().setTool(params.tool as never)
      return { tool: project().ui.tool }

    case 'timeline.list':
      return {
        frames: project().timeline.keyframes.map((keyframe) => keyframe.frame),
        cuts: project().timeline.cameraCuts,
        durationFrames: project().timeline.durationFrames,
        playhead: state().playheadFrame,
        playing: state().playing,
        autoKey: state().autoKey,
      }

    case 'timeline.listCuts':
      return {
        cuts: project().timeline.cameraCuts,
        playhead: state().playheadFrame,
      }

    case 'timeline.addCut': {      const targetFrame =
        typeof params.frame === 'number' ? Number(params.frame) : state().playheadFrame
      state().setPlayhead(targetFrame)
      const cameraId =
        typeof params.cameraId === 'string'
          ? params.cameraId
          : (project().ui.preview.cameraId ?? project().cameras[0]?.id)
      if (!cameraId) throw new Error('没有可用机位')
      state().setProgramCamera(cameraId, targetFrame)
      return {
        cuts: project().timeline.cameraCuts,
        playhead: state().playheadFrame,
      }
    }

    case 'timeline.removeCut':
      state().removeCameraCut(typeof params.frame === 'number' ? params.frame : undefined)
      return { cuts: project().timeline.cameraCuts }

    case 'pose.list': {
      const tracks = project().animation.actionTracks
      const objectId = typeof params.objectId === 'string' ? params.objectId : null
      return {
        tracks: (objectId ? tracks.filter((track) => track.objectId === objectId) : tracks).map(
          (track) => ({
            objectId: track.objectId,
            frames: track.keys.map((key) => key.frame),
            keys: track.keys,
          }),
        ),
        playhead: state().playheadFrame,
      }
    }

    case 'pose.addKeyframe': {
      const objectId =
        typeof params.objectId === 'string' ? params.objectId : state().selectedObjectId ?? undefined
      state().addPoseKeyframe(objectId, typeof params.frame === 'number' ? params.frame : undefined)
      return { tracks: project().animation.actionTracks, playhead: state().playheadFrame }
    }

    case 'pose.removeKeyframe': {
      const objectId =
        typeof params.objectId === 'string' ? params.objectId : state().selectedObjectId ?? undefined
      state().removePoseKeyframe(objectId, typeof params.frame === 'number' ? params.frame : undefined)
      return { tracks: project().animation.actionTracks }
    }

    case 'pose.clear':
      state().clearPoseKeyframes()
      return { tracks: project().animation.actionTracks }

    case 'action.list':
      return {
        clips: BUILTIN_ACTION_CLIPS.map((clip) => ({
          id: clip.id,
          name: clip.name,
          category: clip.category,
          durationFrames: clip.durationFrames,
          keys: clip.keys.length,
        })),
      }

    case 'action.apply': {
      const clipId = str(params, 'clipId')
      const objectId =
        typeof params.objectId === 'string' ? params.objectId : state().selectedObjectId ?? undefined
      state().applyActionClip(
        clipId,
        objectId,
        typeof params.frame === 'number' ? params.frame : undefined,
      )
      return {
        frames: project().animation.actionTracks.find((track) => track.objectId === objectId)?.keys
          ?.map((key) => key.frame) ?? [],
        playhead: state().playheadFrame,
      }
    }

    case 'timeline.addKeyframe':
      state().addKeyframe()
      return {
        frames: project().timeline.keyframes.map((keyframe) => keyframe.frame),
        playhead: state().playheadFrame,
      }

    case 'timeline.removeKeyframe':
      state().removeKeyframe(typeof params.frame === 'number' ? params.frame : undefined)
      return { frames: project().timeline.keyframes.map((keyframe) => keyframe.frame) }

    case 'timeline.removeKeyframes': {
      const frames = Array.isArray(params.frames)
        ? (params.frames as unknown[]).map(Number).filter((frame) => Number.isFinite(frame))
        : []
      state().removeKeyframes(frames)
      return { frames: project().timeline.keyframes.map((keyframe) => keyframe.frame) }
    }

    case 'timeline.setPlayhead':
      state().setPlayhead(Number(params.frame) || 0)
      return { playhead: state().playheadFrame }

    case 'timeline.play':
      state().setPlaying(true)
      return { playing: true }

    case 'timeline.pause':
      state().setPlaying(false)
      return { playing: false }

    case 'timeline.setDuration':
      state().setDurationFrames(Number(params.frames) || 240)
      return { durationFrames: project().timeline.durationFrames }

    case 'timeline.setAutoKey':
      state().setAutoKey(params.enabled === true)
      return { autoKey: state().autoKey }

    case 'timeline.clear':
      state().clearKeyframes()
      return { frames: [] }

    case 'editor.focus':
      if (!agentEngine) throw new Error('编辑器尚未初始化')
      agentEngine.focusSelected()
      return { ok: true }

    case 'editor.screenshot': {
      if (!agentEngine) throw new Error('编辑器尚未初始化')
      const maxWidth = typeof params.maxWidth === 'number' ? params.maxWidth : 1280
      const ratio = ASPECTS[project().output.aspect].ratio
      const url = agentEngine.captureThumb(ratio, maxWidth)
      return { dataUrl: url, width: maxWidth }
    }

    case 'render.frame': {
      if (!agentEngine) throw new Error('编辑器尚未初始化')
      const current = project()
      const frame = Math.max(
        0,
        Math.min(
          current.timeline.durationFrames,
          Math.round(typeof params.frame === 'number' ? params.frame : state().playheadFrame),
        ),
      )
      state().setPlaying(false)
      state().setPlayhead(frame)
      agentEngine.syncProject(useStore.getState().project!)
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const nextProject = project()
      const cameraId = activeCameraIdAt(nextProject, frame) ?? nextProject.cameras[0]?.id
      if (!cameraId) throw new Error('没有可用机位')
      const width = Math.max(64, Math.min(1920, Math.round(Number(params.width) || 960)))
      const height = Math.max(64, Math.round(width / ASPECTS[nextProject.output.aspect].ratio))
      const camera = nextProject.cameras.find((item) => item.id === cameraId)
      const canvas = camera?.dof
        ? agentEngine.renderCameraFrameWithDof(cameraId, width, height)
        : agentEngine.renderCameraFrame(cameraId, width, height)
      if (!canvas) throw new Error('当前帧渲染失败')
      return {
        dataUrl: canvas.toDataURL('image/png'),
        frame,
        cameraId,
        width: canvas.width,
        height: canvas.height,
      }
    }

    case 'render.video': {
      if (!agentEngine) throw new Error('编辑器尚未初始化')
      const current = project()
      const format = (
        ['webm', 'mp4', 'mov', 'flv', 'png'].includes(String(params.format))
          ? String(params.format)
          : 'webm'
      ) as VideoFormat
      const width = Math.max(
        64,
        Math.min(1920, Math.round(Number(params.width) || Math.min(1280, current.output.width))),
      )
      const height = Math.max(
        64,
        Math.min(1080, Math.round(Number(params.height) || width / ASPECTS[current.output.aspect].ratio)),
      )
      const source: VideoSource = params.source === 'preview' ? 'preview' : 'camera'
      const from = Math.max(
        0,
        Math.min(
          current.timeline.durationFrames - 1,
          Math.round(typeof params.from === 'number' ? params.from : 0),
        ),
      )
      const to = Math.max(
        from,
        Math.min(
          current.timeline.durationFrames - 1,
          Math.round(
            typeof params.to === 'number' ? params.to : current.timeline.durationFrames - 1,
          ),
        ),
      )
      const fps = Math.max(
        1,
        Math.min(60, Math.round(Number(params.fps) || current.output.fps || 24)),
      )
      const result = await exportVideo(
        agentEngine,
        {
          format,
          source,
          width,
          height,
          fps,
          from,
          to,
          bitrate: Math.max(500_000, Number(params.bitrate) || 6_000_000),
        },
        () => {},
      )
      const extension = result.extension
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const filename = `${sanitizeFileName(current.name)}_${stamp}.${extension}`
      const bridge = (state().agentUrl || 'http://127.0.0.1:8787').replace(/\/$/, '')
      const token = state().agentToken || 'whitestage-local'
      try {
        const response = await fetch(
          `${bridge}/artifact?name=${encodeURIComponent(filename)}`,
          {
            method: 'POST',
            headers: {
              'x-agent-token': token,
              'content-type': result.blob.type || 'application/octet-stream',
            },
            body: result.blob,
          },
        )
        const payload = (await response.json()) as {
          ok?: boolean
          path?: string
          filename?: string
          size?: number
          error?: string
        }
        if (!response.ok || !payload.ok) {
          throw new Error(payload.error || `artifact upload failed: ${response.status}`)
        }
        return {
          path: payload.path,
          filename: payload.filename ?? filename,
          size: payload.size ?? result.blob.size,
          format,
          width,
          height,
          fps,
          from,
          to,
          frames: to - from + 1,
        }
      } catch (err) {
        const url = URL.createObjectURL(result.blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = filename
        anchor.style.display = 'none'
        document.body.appendChild(anchor)
        anchor.click()
        setTimeout(() => {
          anchor.remove()
          URL.revokeObjectURL(url)
        }, 2000)
        return {
          downloaded: true,
          filename,
          size: result.blob.size,
          format,
          width,
          height,
          fps,
          from,
          to,
          frames: to - from + 1,
          note: `Artifact 上传失败，已改为浏览器下载：${err instanceof Error ? err.message : String(err)}`,
        }
      }
    }

    default:
      throw new Error(`未知命令：${method}`)
  }
}
