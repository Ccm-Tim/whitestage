import { Euler, Quaternion } from 'three'
import type { PoseKeyframe, Vec3 } from './types'

interface BvhJoint {
  name: string
  parent: number
  channels: string[]
}

export interface BvhMotion {
  name: string
  fps: number
  frameCount: number
  keys: PoseKeyframe[]
  durationFrames: number
  mappedJoints: string[]
}

const JOINT_MAP: Record<string, string> = {
  Hips: 'body',
  Spine: 'spine',
  Spine1: 'spine',
  Spine2: 'spine',
  Chest: 'spine',
  Neck: 'neck',
  Neck1: 'neck',
  Head: 'head',
  LeftShoulder: 'leftShoulder',
  LeftArm: 'leftShoulder',
  LeftForeArm: 'leftElbow',
  LeftHand: 'leftWrist',
  RightShoulder: 'rightShoulder',
  RightArm: 'rightShoulder',
  RightForeArm: 'rightElbow',
  RightHand: 'rightWrist',
  LeftUpLeg: 'leftHip',
  LeftLeg: 'leftKnee',
  LeftFoot: 'leftAnkle',
  LeftToeBase: 'leftToe',
  RightUpLeg: 'rightHip',
  RightLeg: 'rightKnee',
  RightFoot: 'rightAnkle',
  RightToeBase: 'rightToe',
  // CMU / 3ds Max Biped 常见小写命名
  hip: 'body',
  pelvis: 'body',
  abdomen: 'spine',
  chest: 'spine',
  spine: 'spine',
  neck: 'neck',
  head: 'head',
  lShldr: 'leftShoulder',
  lForeArm: 'leftElbow',
  lHand: 'leftWrist',
  rShldr: 'rightShoulder',
  rForeArm: 'rightElbow',
  rHand: 'rightWrist',
  lThigh: 'leftHip',
  lShin: 'leftKnee',
  lFoot: 'leftAnkle',
  rThigh: 'rightHip',
  rShin: 'rightKnee',
  rFoot: 'rightAnkle',
}

const EMPTY = (): Vec3 => ({ x: 0, y: 0, z: 0 })

const TARGET_PARENT: Record<string, string | null> = {
  body: null,
  spine: 'body',
  neck: 'spine',
  head: 'neck',
  leftShoulder: 'spine',
  leftElbow: 'leftShoulder',
  leftWrist: 'leftElbow',
  leftToe: 'leftAnkle',
  rightShoulder: 'spine',
  rightElbow: 'rightShoulder',
  rightWrist: 'rightElbow',
  leftHip: 'body',
  leftKnee: 'leftHip',
  leftAnkle: 'leftKnee',
  rightHip: 'body',
  rightKnee: 'rightHip',
  rightAnkle: 'rightKnee',
  rightToe: 'rightAnkle',
}
const TARGET_ORDER = [
  'body',
  'spine',
  'neck',
  'head',
  'leftShoulder',
  'leftElbow',
  'leftWrist',
  'rightShoulder',
  'rightElbow',
  'rightWrist',
  'leftHip',
  'leftKnee',
  'leftAnkle',
  'leftToe',
  'rightHip',
  'rightKnee',
  'rightAnkle',
  'rightToe',
]

function rotationOrder(channels: string[]): 'XYZ' | 'XZY' | 'YXZ' | 'YZX' | 'ZXY' | 'ZYX' {
  const order = channels
    .filter((channel) => channel.endsWith('rotation'))
    .map((channel) => channel[0])
    .join('')
  return (order.length === 3 ? order : 'ZXY') as 'XYZ' | 'XZY' | 'YXZ' | 'YZX' | 'ZXY' | 'ZYX'
}

function sourceQuat(values: number[], channels: string[]): Quaternion {
  const euler = new Euler(0, 0, 0, rotationOrder(channels))
  let x = 0
  let y = 0
  let z = 0
  for (let c = 0; c < channels.length; c += 1) {
    const value = values[c] ?? 0
    if (channels[c] === 'Xrotation') x = value
    else if (channels[c] === 'Yrotation') y = value
    else if (channels[c] === 'Zrotation') z = value
  }
  euler.set(x, y, z, rotationOrder(channels))
  return new Quaternion().setFromEuler(euler)
}

function sourceWorld(locals: Quaternion[], joints: BvhJoint[]): Quaternion[] {
  const world: Quaternion[] = new Array(joints.length)
  for (let j = 0; j < joints.length; j += 1) {
    const parent = joints[j].parent
    world[j] = parent >= 0 ? world[parent].clone().multiply(locals[j]) : locals[j].clone()
  }
  return world
}

function toEuler(q: Quaternion): Vec3 {
  const euler = new Euler().setFromQuaternion(q, 'XYZ')
  return {
    x: (euler.x * 180) / Math.PI,
    y: (euler.y * 180) / Math.PI,
    z: (euler.z * 180) / Math.PI,
  }
}

function sourceQuatToEuler(q: Quaternion): Vec3 {
  return toEuler(q)
}

function num(value: string | undefined): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** 只解析 JOINT 声明、CHANNELS 和 MOTION；不支持 IK/约束，保留 BVH 局部旋转。 */
export function parseBvh(text: string, fallbackName = '导入动作'): BvhMotion {
  const lines = text.split(/\r?\n/)
  const joints: BvhJoint[] = []
  const stack: number[] = []
  let motionIndex = -1

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim()
    if (line.startsWith('MOTION')) {
      motionIndex = i
      break
    }
    if (line.startsWith('ROOT ') || line.startsWith('JOINT ')) {
      const name = line.split(/\s+/)[1]
      const parent = stack.length > 0 ? stack[stack.length - 1] : -1
      joints.push({ name, parent, channels: [] })
      // 下一行通常是 {
    }
    if (line.startsWith('CHANNELS')) {
      const current = joints[joints.length - 1]
      const count = Math.max(0, Math.floor(num(line.split(/\s+/)[1])))
      current.channels = line.split(/\s+/).slice(2, 2 + count)
    }
    // 花括号在 JOINT 下一行，单独计数层级
    if (line === '{') {
      // 当前 JOINT 已入栈；冒号形式不支持，但常见 BVH 足够
      const last = joints.length - 1
      if (last >= 0) stack.push(last)
    } else if (line === '}') {
      stack.pop()
    }
  }

  if (motionIndex < 0 || joints.length === 0) {
    throw new Error('不是有效的 BVH：缺少 MOTION 或 JOINT 层级')
  }
  let frameCount = 0
  let frameTime = 1 / 24
  let dataStart = -1
  for (let i = motionIndex; i < lines.length; i += 1) {
    const line = lines[i].trim()
    if (line.startsWith('Frames:')) frameCount = Math.max(0, Math.floor(num(line.split(':')[1])))
    if (line.startsWith('Frame Time:')) frameTime = Number(line.split(':')[1]) || frameTime
    if (/^[-+0-9.]/.test(line)) {
      dataStart = i
      break
    }
  }
  if (dataStart < 0 || frameCount <= 0) {
    throw new Error('BVH 没有可用的 MOTION 帧')
  }
  const numbers = lines
    .slice(dataStart)
    .join(' ')
    .trim()
    .split(/\s+/)
    .map((item) => Number(item))
    .filter((item) => Number.isFinite(item))

  const keys: PoseKeyframe[] = []
  const mappedSet = new Set<string>()
  const isCmu = joints.some((joint) => ['hip', 'lShldr', 'lThigh', 'rThigh'].includes(joint.name))
  const samples: {
    frame: number
    locals: Quaternion[]
    position: Vec3
  }[] = []
  let index = 0
  const step = Math.max(1, Math.ceil(frameCount / 600))
  const rootRest = EMPTY()
  for (let frame = 0; frame < frameCount; frame += 1) {
    const values = new Map<number, number[]>()
    for (let j = 0; j < joints.length; j += 1) {
      const count = joints[j].channels.length
      values.set(j, numbers.slice(index, index + count))
      index += count
    }
    if (frame % step !== 0 && frame !== frameCount - 1) continue
    const locals = joints.map((joint, j) => sourceQuat(values.get(j) ?? [], joint.channels))
    let position: Vec3 = EMPTY()
    const rootIndex = joints.findIndex((joint) => JOINT_MAP[joint.name] === 'body')
    if (rootIndex >= 0) {
      const channels = joints[rootIndex].channels
      const valuesForJoint = values.get(rootIndex) ?? []
      const x = channels.indexOf('Xposition')
      const y = channels.indexOf('Yposition')
      const z = channels.indexOf('Zposition')
      const px = x >= 0 ? valuesForJoint[x] ?? 0 : 0
      const py = y >= 0 ? valuesForJoint[y] ?? 0 : 0
      const pz = z >= 0 ? valuesForJoint[z] ?? 0 : 0
      const scale = Math.max(Math.abs(px), Math.abs(py), Math.abs(pz)) > 5 ? 0.01 : 1
      position = { x: px * scale, y: py * scale, z: pz * scale }
    }
    samples.push({ frame, locals, position })
  }
  if (samples.length > 0) Object.assign(rootRest, samples[0].position)

  if (isCmu && samples.length > 0) {
    // CMU / Max Biped：源骨骼的局部轴和 WhiteStage 完全不同。
    // 用“世界旋转 × 静止姿态逆”求相对旋转，再转成目标局部旋转。
    const restWorld = sourceWorld(samples[0].locals, joints)
    const sourceForTarget = new Map<string, number>()
    for (let j = 0; j < joints.length; j += 1) {
      const target = JOINT_MAP[joints[j].name]
      if (target) sourceForTarget.set(target, j)
    }
    for (const sample of samples) {
      const world = sourceWorld(sample.locals, joints)
      const targetWorld = new Map<string, Quaternion>()
      const jointsOut: Record<string, Vec3> = {}
      let bodyRotation: Vec3 = EMPTY()
      for (const target of TARGET_ORDER) {
        const sourceIndex = sourceForTarget.get(target)
        if (sourceIndex === undefined) continue
        const delta = world[sourceIndex].clone().multiply(restWorld[sourceIndex].clone().invert())
        targetWorld.set(target, delta)
        const parent = TARGET_PARENT[target]
        const parentWorld = parent ? targetWorld.get(parent) ?? new Quaternion() : new Quaternion()
        const local = parentWorld.clone().invert().multiply(delta)
        if (target === 'body') {
          // CMU 的 hip 常带坐标系翻转，先把根旋转留空；角色朝向由对象自身控制。
          bodyRotation = EMPTY()
        } else {
          jointsOut[target] = toEuler(local)
          mappedSet.add(target)
        }
      }
      keys.push({
        frame: sample.frame,
        joints: jointsOut,
        bodyOffset: {
          x: sample.position.x - rootRest.x,
          y: sample.position.y - rootRest.y,
          z: sample.position.z - rootRest.z,
        },
        bodyRotation,
      })
    }
  } else {
    for (const sample of samples) {
      const jointsOut: Record<string, Vec3> = {}
      let bodyRotation: Vec3 = EMPTY()
      for (let j = 0; j < joints.length; j += 1) {
        const source = joints[j]
        const target = JOINT_MAP[source.name]
        if (!target) continue
        const euler = sourceQuatToEuler(sample.locals[j])
        if (target === 'body') {
          bodyRotation = euler
        } else {
          jointsOut[target] = euler
          mappedSet.add(target)
        }
      }
      keys.push({
        frame: sample.frame,
        joints: jointsOut,
        bodyOffset: {
          x: sample.position.x - rootRest.x,
          y: sample.position.y - rootRest.y,
          z: sample.position.z - rootRest.z,
        },
        bodyRotation,
      })
    }
  }

  if (keys.length === 0 || mappedSet.size === 0) {
    throw new Error('BVH 里没有可映射到当前人偶的关节')
  }
  const fps = Math.round(1 / frameTime)
  return {
    name: fallbackName,
    fps: fps > 0 ? fps : 24,
    frameCount,
    keys,
    durationFrames: keys[keys.length - 1].frame + 1,
    mappedJoints: [...mappedSet],
  }
}
