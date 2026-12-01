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
  let index = 0
  const step = Math.max(1, Math.ceil(frameCount / 600))
  for (let frame = 0; frame < frameCount; frame += 1) {
    const values = new Map<number, number[]>()
    for (let j = 0; j < joints.length; j += 1) {
      const count = joints[j].channels.length
      values.set(j, numbers.slice(index, index + count))
      index += count
    }
    if (frame % step !== 0 && frame !== frameCount - 1) continue

    const jointsOut: Record<string, Vec3> = {}
    let bodyOffset: Vec3 | null = null
    let bodyRotation: Vec3 | null = null
    for (let j = 0; j < joints.length; j += 1) {
      const source = joints[j]
      const target = JOINT_MAP[source.name]
      if (!target) continue
      const valuesForJoint = values.get(j) ?? []
      const euler = EMPTY()
      for (let c = 0; c < source.channels.length; c += 1) {
        const channel = source.channels[c]
        const value = valuesForJoint[c] ?? 0
        if (channel === 'Xrotation') euler.x = value
        else if (channel === 'Yrotation') euler.y = value
        else if (channel === 'Zrotation') euler.z = value
      }
      if (target === 'body') {
        bodyRotation = { ...euler }
        const x = source.channels.indexOf('Xposition')
        const y = source.channels.indexOf('Yposition')
        const z = source.channels.indexOf('Zposition')
        if (x >= 0 || y >= 0 || z >= 0) {
          const px = x >= 0 ? valuesForJoint[x] : 0
          const py = y >= 0 ? valuesForJoint[y] : 0
          const pz = z >= 0 ? valuesForJoint[z] : 0
          const scale = Math.max(Math.abs(px), Math.abs(py), Math.abs(pz)) > 5 ? 0.01 : 1
          bodyOffset = { x: px * scale, y: py * scale, z: pz * scale }
        }
      } else {
        jointsOut[target] = euler
        mappedSet.add(target)
      }
    }
    keys.push({
      frame: keys.length * step,
      joints: jointsOut,
      bodyOffset: bodyOffset ?? EMPTY(),
      bodyRotation: bodyRotation ?? EMPTY(),
    })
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
