import type {
  ActionClip,
  AnimationDocument,
  CameraConfig,
  CameraKeyframe,
  CameraTrack,
  PoseKeyframe,
  Project,
  SceneObject,
  Vec3,
} from './types'
import { QUICK_POSES, normalizeJoints, type JointId } from './pose'

const ZERO: Vec3 = { x: 0, y: 0, z: 0 }

function copyVec(value: Vec3): Vec3 {
  return { x: value.x, y: value.y, z: value.z }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }
}

function currentJoints(object: SceneObject): Record<string, Vec3> {
  if (object.joints && Object.keys(object.joints).length > 0) {
    return normalizeJoints(object.joints)
  }
  if (object.pose === 'tpose') {
    return {
      leftShoulder: { x: 0, y: 0, z: -88 },
      rightShoulder: { x: 0, y: 0, z: 88 },
    }
  }
  const pose = QUICK_POSES.find((item) => item.id === object.pose)
  return pose ? normalizeJoints(pose.joints) : {}
}

export function capturePose(object: SceneObject): Omit<PoseKeyframe, 'frame'> {
  const preset = QUICK_POSES.find((item) => item.id === object.pose)
  const hasCustomJoints = !!object.joints && Object.keys(object.joints).length > 0
  return {
    joints: currentJoints(object),
    bodyOffset: copyVec(hasCustomJoints ? object.bodyOffset : preset?.bodyOffset ?? object.bodyOffset),
    bodyRotation: copyVec(
      hasCustomJoints ? object.bodyRotation : preset?.bodyRotation ?? object.bodyRotation,
    ),
  }
}

export function poseAt(track: AnimationDocument['actionTracks'][number], frame: number): PoseKeyframe | null {
  const keys = track.keys
    .filter((key) => Number.isFinite(key.frame))
    .slice()
    .sort((a, b) => a.frame - b.frame)
  if (keys.length === 0) return null
  const target = Math.max(0, frame)
  if (target <= keys[0].frame) return keys[0]
  if (target >= keys[keys.length - 1].frame) return keys[keys.length - 1]

  let left = keys[0]
  let right = keys[keys.length - 1]
  for (let index = 1; index < keys.length; index += 1) {
    if (keys[index].frame >= target) {
      left = keys[index - 1]
      right = keys[index]
      break
    }
  }
  const span = Math.max(1, right.frame - left.frame)
  const t = Math.max(0, Math.min(1, (target - left.frame) / span))
  const ids = new Set([...Object.keys(left.joints), ...Object.keys(right.joints)])
  const joints: Record<string, Vec3> = {}
  for (const id of ids) {
    joints[id] = lerpVec(left.joints[id] ?? ZERO, right.joints[id] ?? ZERO, t)
  }
  return {
    frame: target,
    joints,
    bodyOffset: lerpVec(left.bodyOffset ?? ZERO, right.bodyOffset ?? ZERO, t),
    bodyRotation: lerpVec(left.bodyRotation ?? ZERO, right.bodyRotation ?? ZERO, t),
  }
}

export function applyAnimationAt(project: Project, frame: number): void {
  for (const track of project.animation?.actionTracks ?? []) {
    const object = project.objects.find((item) => item.id === track.objectId)
    if (!object || object.kind !== 'mannequin') continue
    const pose = poseAt(track, frame)
    if (!pose) continue
    object.joints = normalizeJoints(pose.joints)
    object.pose = 'stand'
    object.bodyOffset = copyVec(pose.bodyOffset)
    object.bodyRotation = copyVec(pose.bodyRotation)
  }
  for (const track of project.animation?.cameraTracks ?? []) {
    const camera = project.cameras.find((item) => item.id === track.cameraId)
    if (!camera) continue
    const key = cameraKeyAt(track, frame)
    if (!key) continue
    camera.position = copyVec(key.position)
    camera.rotation = copyVec(key.rotation)
    camera.focal = key.focal
    camera.aperture = key.aperture
    camera.focusDistance = key.focusDistance
    camera.dof = key.dof
  }
}

export function captureCameraKeyframe(camera: CameraConfig): Omit<CameraKeyframe, 'frame'> {
  return {
    position: copyVec(camera.position),
    rotation: copyVec(camera.rotation),
    focal: camera.focal,
    aperture: camera.aperture,
    focusDistance: camera.focusDistance,
    dof: camera.dof,
  }
}

export function cameraKeyAt(track: CameraTrack, frame: number): CameraKeyframe | null {
  const keys = track.keys
    .filter((key) => Number.isFinite(key.frame))
    .slice()
    .sort((a, b) => a.frame - b.frame)
  if (keys.length === 0) return null
  const target = Math.max(0, frame)
  if (target <= keys[0].frame) return keys[0]
  if (target >= keys[keys.length - 1].frame) return keys[keys.length - 1]
  let left = keys[0]
  let right = keys[keys.length - 1]
  for (let index = 1; index < keys.length; index += 1) {
    if (keys[index].frame >= target) {
      left = keys[index - 1]
      right = keys[index]
      break
    }
  }
  const span = Math.max(1, right.frame - left.frame)
  const t = Math.max(0, Math.min(1, (target - left.frame) / span))
  return {
    frame: target,
    position: lerpVec(left.position, right.position, t),
    rotation: lerpVec(left.rotation, right.rotation, t),
    focal: lerp(left.focal, right.focal, t),
    aperture: lerp(left.aperture, right.aperture, t),
    focusDistance: lerp(left.focusDistance, right.focusDistance, t),
    dof: t < 0.5 ? left.dof : right.dof,
  }
}

export function addCameraKeyframe(
  project: Project,
  cameraId: string,
  frame: number,
): CameraKeyframe | null {
  const camera = project.cameras.find((item) => item.id === cameraId)
  if (!camera) return null
  if (!project.animation) {
    project.animation = { version: 1, actionTracks: [], cameraTracks: [] }
  }
  const target = Math.max(0, Math.min(project.timeline.durationFrames, Math.round(frame)))
  let track = project.animation.cameraTracks.find((item) => item.cameraId === cameraId)
  if (!track) {
    track = { cameraId, keys: [] }
    project.animation.cameraTracks.push(track)
  }
  const key = { ...captureCameraKeyframe(camera), frame: target }
  const existing = track.keys.find((item) => item.frame === target)
  if (existing) {
    Object.assign(existing, key)
  } else {
    track.keys.push(key)
    track.keys.sort((a, b) => a.frame - b.frame)
  }
  return key
}

export function removeCameraKeyframe(
  project: Project,
  cameraId: string,
  frame: number,
): boolean {
  const track = project.animation?.cameraTracks.find((item) => item.cameraId === cameraId)
  if (!track) return false
  const before = track.keys.length
  track.keys = track.keys.filter((key) => key.frame !== Math.round(frame))
  return track.keys.length !== before
}

export function clearCameraTracks(project: Project): void {
  if (!project.animation) return
  project.animation.cameraTracks = []
}

export function addPoseKeyframe(
  project: Project,
  objectId: string,
  frame: number,
): PoseKeyframe | null {
  const object = project.objects.find((item) => item.id === objectId)
  if (!object || object.kind !== 'mannequin') return null
  if (!project.animation) project.animation = { version: 1, actionTracks: [], cameraTracks: [] }
  const target = Math.max(0, Math.min(project.timeline.durationFrames, Math.round(frame)))
  let track = project.animation.actionTracks.find((item) => item.objectId === objectId)
  if (!track) {
    track = { objectId, keys: [] }
    project.animation.actionTracks.push(track)
  }
  const pose = { ...capturePose(object), frame: target }
  const existing = track.keys.find((key) => key.frame === target)
  if (existing) {
    existing.joints = pose.joints
    existing.bodyOffset = pose.bodyOffset
    existing.bodyRotation = pose.bodyRotation
  } else {
    track.keys.push(pose)
    track.keys.sort((a, b) => a.frame - b.frame)
  }
  return pose
}

export function removePoseKeyframe(
  project: Project,
  objectId: string,
  frame: number,
): boolean {
  const track = project.animation?.actionTracks.find((item) => item.objectId === objectId)
  if (!track) return false
  const target = Math.round(frame)
  const before = track.keys.length
  track.keys = track.keys.filter((key) => key.frame !== target)
  return track.keys.length !== before
}

export function insertActionClip(
  project: Project,
  objectId: string,
  clip: ActionClip,
  startFrame: number,
): number {
  const object = project.objects.find((item) => item.id === objectId)
  if (!object || object.kind !== 'mannequin') return 0
  if (!project.animation) {
    project.animation = { version: 1, actionTracks: [], cameraTracks: [] }
  }
  let track = project.animation.actionTracks.find((item) => item.objectId === objectId)
  if (!track) {
    track = { objectId, keys: [] }
    project.animation.actionTracks.push(track)
  }
  const start = Math.max(0, Math.round(startFrame))
  const byFrame = new Map(track.keys.map((key) => [key.frame, key]))
  let inserted = 0
  for (const key of clip.keys) {
    const target = Math.max(0, Math.min(project.timeline.durationFrames, start + key.frame))
    byFrame.set(target, {
      frame: target,
      joints: normalizeJoints(key.joints),
      bodyOffset: copyVec(key.bodyOffset ?? ZERO),
      bodyRotation: copyVec(key.bodyRotation ?? ZERO),
    })
    inserted += 1
  }
  track.keys = [...byFrame.values()].sort((a, b) => a.frame - b.frame)
  applyAnimationAt(project, start)
  return inserted
}

export function clearPoseTracks(project: Project): void {
  if (!project.animation) return
  project.animation.actionTracks = []
}

export function jointIdsInTrack(track: AnimationDocument['actionTracks'][number]): JointId[] {
  const ids = new Set<JointId>()
  for (const key of track.keys) {
    for (const id of Object.keys(key.joints)) ids.add(id as JointId)
  }
  return [...ids]
}
