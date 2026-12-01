import type {
  ActionTrack,
  CameraConfig,
  CameraKeyframe,
  CameraTrack,
  PoseKeyframe,
  Project,
  Vec3,
} from './types'
import { createCamera, createProject } from './defaults'
import { lookAtRotation } from './math'
import { createSceneObject } from './objects'

const v = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z })

export interface ShowcaseDefinition {
  id: string
  title: string
  subtitle: string
  description: string
  durationFrames: number
  thumbnail: string
  build: () => Project
}

function pose(
  frame: number,
  joints: Record<string, Vec3>,
  bodyOffset: Vec3 = v(),
  bodyRotation: Vec3 = v(),
): PoseKeyframe {
  return { frame, joints, bodyOffset, bodyRotation }
}

function cameraKey(
  frame: number,
  camera: CameraConfig,
  position: Vec3,
  target: Vec3,
  focal: number,
): CameraKeyframe {
  return {
    frame,
    position,
    rotation: lookAtRotation(position, target),
    focal,
    aperture: 2.8,
    focusDistance: Math.max(1, Math.hypot(target.x - position.x, target.z - position.z)),
    dof: false,
  }
}

function buildCamera(
  name: string,
  position: Vec3,
  target: Vec3,
  focal: number,
): CameraConfig {
  const camera = createCamera(name, position, focal)
  camera.rotation = lookAtRotation(position, target)
  return camera
}

export function buildSpearShowcase(): Project {
  const project = createProject('长枪武术 · 15秒案例', '16:9')
  project.name = '长枪武术 · 15秒案例'
  project.timeline.durationFrames = 360
  project.timeline.keyframes = []
  project.stage.grid = false
  project.stage.shadows = true
  project.stage.fog = false
  project.background = { kind: 'solid', color: '#eef0f2', preset: 'white' }
  project.output = { ...project.output, width: 1920, height: 1080, fps: 24 }

  const target = v(0, 1.05, 0)
  const camA = buildCamera('镜头 1 · 广角全景', v(0, 2.2, 8.5), target, 35)
  const camB = buildCamera('镜头 2 · 侧面中景', v(5.8, 1.55, 2.8), target, 50)
  const camC = buildCamera('镜头 3 · 枪头特写', v(1.65, 1.25, 3.15), v(0.5, 1.2, 1.65), 100)
  const camD = buildCamera('镜头 4 · 低角度跟随', v(-3.4, 0.8, 4.3), target, 85)
  const camE = buildCamera('镜头 5 · 环绕高机位', v(4.4, 3.0, 4.2), target, 58)
  const camF = buildCamera('镜头 6 · 平移仰拍', v(-3.8, 1.15, 4.8), target, 72)
  const camG = buildCamera('镜头 7 · 长焦正面', v(0, 1.75, 7.2), target, 85)
  project.cameras = [camA, camB, camC, camD, camE, camF, camG]
  project.ui.preview.layout = 'single'
  project.ui.preview.cameraId = camA.id
  project.ui.preview.cameraIds = [camA.id]

  const man = createSceneObject('man-adult', [])
  man.name = '长枪武者'
  man.rigProfile = 'standard'
  man.weapon = {
    type: 'spear',
    hand: 'right',
    twoHanded: true,
    supportGrip: -0.2,
    offset: v(0, 0, 0.03),
    rotation: v(-90, 0, 0),
    scale: 1,
  }
  man.pose = 'stand'
  man.joints = {}
  man.position = v(0, 0, 0)
  man.homePosition = v(0, 0, 0)
  project.objects = [man]

  const poses: PoseKeyframe[] = [
    pose(0, {
      spine: v(5, 0, 0),
      rightShoulder: v(-38, 0, 18),
      rightElbow: v(0, 0, 46),
      rightWrist: v(0, 0, 10),
      leftShoulder: v(-20, 0, -30),
      leftElbow: v(0, 0, -55),
      rightHip: v(-16, 0, 0),
      leftHip: v(-6, 0, 0),
      rightKnee: v(28, 0, 0),
      leftKnee: v(14, 0, 0),
    }, v(0, -0.04, 0)),
    pose(28, {
      spine: v(2, 10, 0),
      rightShoulder: v(-58, 0, 22),
      rightElbow: v(0, 0, 54),
      rightWrist: v(0, 0, 15),
      leftShoulder: v(-42, 0, -18),
      leftElbow: v(0, 0, -64),
      leftWrist: v(0, 0, -10),
      rightHip: v(-22, 0, 0),
      leftHip: v(2, 0, 0),
      rightKnee: v(34, 0, 0),
      leftKnee: v(10, 0, 0),
    }, v(0, -0.06, 0), v(0, 8, 0)),
    pose(60, {
      spine: v(10, 26, 0),
      rightShoulder: v(-90, 0, 14),
      rightElbow: v(0, 0, 28),
      rightWrist: v(0, 0, 20),
      leftShoulder: v(-70, 0, -20),
      leftElbow: v(0, 0, -45),
      leftWrist: v(0, 0, -12),
      rightHip: v(-28, 0, 0),
      leftHip: v(8, 0, 0),
      rightKnee: v(38, 0, 0),
      leftKnee: v(12, 0, 0),
    }, v(0, -0.08, 0), v(0, 20, 0)),
    pose(90, {
      spine: v(18, -20, 0),
      rightShoulder: v(18, 0, 8),
      rightElbow: v(0, 0, 10),
      rightWrist: v(0, 0, -8),
      leftShoulder: v(-55, 0, -28),
      leftElbow: v(0, 0, -58),
      leftWrist: v(0, 0, -8),
      rightHip: v(-34, 0, 0),
      leftHip: v(12, 0, 0),
      rightKnee: v(46, 0, 0),
      leftKnee: v(8, 0, 0),
    }, v(0, -0.14, 0), v(0, -18, 0)),
    pose(120, {
      spine: v(2, -6, 0),
      rightShoulder: v(-38, 0, 18),
      rightElbow: v(0, 0, 42),
      rightWrist: v(0, 0, 10),
      leftShoulder: v(-30, 0, -30),
      leftElbow: v(0, 0, -58),
      rightHip: v(-20, 0, 0),
      leftHip: v(-2, 0, 0),
      rightKnee: v(32, 0, 0),
      leftKnee: v(16, 0, 0),
    }, v(0, -0.06, 0), v(0, -5, 0)),
    pose(150, {
      spine: v(3, 18, 0),
      rightShoulder: v(-45, 0, 28),
      rightElbow: v(0, 0, 66),
      rightWrist: v(0, 0, 22),
      leftShoulder: v(-58, 0, -34),
      leftElbow: v(0, 0, -45),
      leftWrist: v(0, 0, -14),
      rightHip: v(-18, 0, 0),
      leftHip: v(-4, 0, 0),
      rightKnee: v(30, 0, 0),
      leftKnee: v(18, 0, 0),
    }, v(0, -0.07, 0), v(0, 14, 0)),
    pose(180, {
      spine: v(8, -24, 0),
      rightShoulder: v(-35, 0, 38),
      rightElbow: v(0, 0, 22),
      rightWrist: v(0, 0, -10),
      leftShoulder: v(-45, 0, -28),
      leftElbow: v(0, 0, -62),
      leftWrist: v(0, 0, -6),
      rightHip: v(-26, 0, 0),
      leftHip: v(6, 0, 0),
      rightKnee: v(36, 0, 0),
      leftKnee: v(12, 0, 0),
    }, v(0, -0.09, 0), v(0, -20, 0)),
    pose(212, {
      spine: v(4, 32, 0),
      rightShoulder: v(-96, 0, 4),
      rightElbow: v(0, 0, 18),
      rightWrist: v(0, 0, 12),
      leftShoulder: v(-36, 0, -42),
      leftElbow: v(0, 0, -38),
      leftWrist: v(0, 0, -8),
      rightHip: v(-10, 0, 0),
      leftHip: v(-18, 0, 0),
      rightKnee: v(18, 0, 0),
      leftKnee: v(30, 0, 0),
    }, v(0, -0.06, 0), v(0, 28, 0)),
    pose(246, {
      spine: v(22, 12, 0),
      rightShoulder: v(-82, 0, 20),
      rightElbow: v(0, 0, 20),
      rightWrist: v(0, 0, 18),
      leftShoulder: v(-55, 0, -25),
      leftElbow: v(0, 0, -35),
      leftWrist: v(0, 0, -8),
      rightHip: v(-38, 0, 0),
      leftHip: v(6, 0, 0),
      rightKnee: v(55, 0, 0),
      leftKnee: v(18, 0, 0),
    }, v(0, -0.2, 0), v(0, 10, 0)),
    pose(276, {
      spine: v(-8, -10, 0),
      rightShoulder: v(-115, 0, 8),
      rightElbow: v(0, 0, 10),
      rightWrist: v(0, 0, 22),
      leftShoulder: v(-60, 0, -18),
      leftElbow: v(0, 0, -28),
      leftWrist: v(0, 0, -6),
      rightHip: v(-16, 0, 0),
      leftHip: v(-4, 0, 0),
      rightKnee: v(24, 0, 0),
      leftKnee: v(14, 0, 0),
    }, v(0, -0.03, 0), v(0, -8, 0)),
    pose(312, {
      spine: v(20, -22, 0),
      rightShoulder: v(22, 0, 6),
      rightElbow: v(0, 0, 8),
      rightWrist: v(0, 0, -10),
      leftShoulder: v(-58, 0, -30),
      leftElbow: v(0, 0, -44),
      leftWrist: v(0, 0, -8),
      rightHip: v(-38, 0, 0),
      leftHip: v(12, 0, 0),
      rightKnee: v(48, 0, 0),
      leftKnee: v(10, 0, 0),
    }, v(0, -0.14, 0), v(0, -20, 0)),
    pose(336, {
      spine: v(4, -4, 0),
      rightShoulder: v(-45, 0, 18),
      rightElbow: v(0, 0, 46),
      rightWrist: v(0, 0, 8),
      leftShoulder: v(-28, 0, -30),
      leftElbow: v(0, 0, -55),
      rightHip: v(-16, 0, 0),
      leftHip: v(-4, 0, 0),
      rightKnee: v(26, 0, 0),
      leftKnee: v(14, 0, 0),
    }, v(0, -0.04, 0), v(0, -2, 0)),
    pose(360, {
      spine: v(5, 0, 0),
      rightShoulder: v(-38, 0, 18),
      rightElbow: v(0, 0, 46),
      rightWrist: v(0, 0, 10),
      leftShoulder: v(-20, 0, -30),
      leftElbow: v(0, 0, -55),
      rightHip: v(-16, 0, 0),
      leftHip: v(-6, 0, 0),
      rightKnee: v(28, 0, 0),
      leftKnee: v(14, 0, 0),
    }, v(0, -0.04, 0)),
  ]

  const extraPoses: PoseKeyframe[] = []
  const copyPose = (sourceFrame: number, targetFrame: number) => {
    const source = poses.find((item) => item.frame === sourceFrame)
    if (!source) return
    extraPoses.push({
      ...source,
      frame: targetFrame,
      joints: JSON.parse(JSON.stringify(source.joints)) as Record<string, Vec3>,
      bodyOffset: { ...source.bodyOffset },
      bodyRotation: { ...source.bodyRotation },
    })
  }
  // 关键发力点前后做“蓄力—爆发—停顿”，避免匀速慢动作
  copyPose(60, 78)
  copyPose(90, 86)
  copyPose(90, 94)
  copyPose(120, 108)
  copyPose(150, 142)
  copyPose(150, 158)
  copyPose(212, 204)
  copyPose(246, 238)
  copyPose(276, 300)
  copyPose(312, 318)
  const allPoses = [...poses, ...extraPoses].sort((a, b) => a.frame - b.frame)

  const actionTracks: ActionTrack[] = [{ objectId: man.id, keys: allPoses }]
  const cameraTracks: CameraTrack[] = [
    {
      cameraId: camA.id,
      keys: [
        cameraKey(0, camA, v(0, 2.2, 8.5), target, 35),
        cameraKey(36, camA, v(0.3, 2.0, 7.8), target, 38),
        cameraKey(276, camA, v(0.2, 2.1, 7.6), target, 40),
        cameraKey(312, camA, v(0.45, 1.95, 7.0), target, 44),
      ],
    },
    {
      cameraId: camB.id,
      keys: [
        cameraKey(36, camB, v(5.8, 1.55, 2.8), target, 50),
        cameraKey(72, camB, v(5.0, 1.5, 3.3), target, 60),
        cameraKey(142, camB, v(5.4, 1.6, 3.0), target, 55),
        cameraKey(180, camB, v(4.5, 1.4, 3.8), target, 68),
      ],
    },
    {
      cameraId: camC.id,
      keys: [
        cameraKey(72, camC, v(2.8, 1.65, 5.0), v(0, 1.25, 0.5), 65),
        cameraKey(86, camC, v(2.6, 1.55, 4.6), v(0, 1.3, 0.45), 72),
        cameraKey(204, camC, v(-2.5, 1.5, 4.8), v(0, 1.25, 0.5), 70),
        cameraKey(238, camC, v(-2.2, 1.35, 4.2), v(0, 1.2, 0.4), 78),
      ],
    },
    {
      cameraId: camD.id,
      keys: [
        cameraKey(86, camD, v(-3.4, 0.8, 4.3), target, 85),
        cameraKey(108, camD, v(-2.8, 0.9, 3.8), target, 92),
        cameraKey(312, camD, v(-2.2, 0.75, 3.3), target, 82),
        cameraKey(336, camD, v(-1.6, 0.9, 2.8), target, 90),
      ],
    },
    {
      cameraId: camE.id,
      keys: [
        cameraKey(108, camE, v(4.4, 3.0, 4.2), target, 58),
        cameraKey(142, camE, v(3.4, 3.4, 3.2), target, 62),
        cameraKey(238, camE, v(-4.2, 3.1, 3.8), target, 55),
        cameraKey(276, camE, v(-3.2, 3.5, 2.9), target, 60),
      ],
    },
    {
      cameraId: camF.id,
      keys: [
        cameraKey(180, camF, v(-3.8, 1.15, 4.8), target, 72),
        cameraKey(204, camF, v(-2.8, 1.0, 4.4), target, 78),
      ],
    },
    {
      cameraId: camG.id,
      keys: [
        cameraKey(336, camG, v(0, 1.75, 7.2), target, 85),
        cameraKey(360, camG, v(0, 1.65, 5.8), target, 105),
      ],
    },
  ]

  project.timeline.cameraCuts = [
    { id: `cut-0-${camA.id}`, frame: 0, cameraId: camA.id },
    { id: `cut-36-${camB.id}`, frame: 36, cameraId: camB.id },
    { id: `cut-72-${camC.id}`, frame: 72, cameraId: camC.id },
    { id: `cut-86-${camD.id}`, frame: 86, cameraId: camD.id },
    { id: `cut-108-${camE.id}`, frame: 108, cameraId: camE.id },
    { id: `cut-142-${camB.id}`, frame: 142, cameraId: camB.id },
    { id: `cut-180-${camF.id}`, frame: 180, cameraId: camF.id },
    { id: `cut-204-${camC.id}`, frame: 204, cameraId: camC.id },
    { id: `cut-238-${camE.id}`, frame: 238, cameraId: camE.id },
    { id: `cut-276-${camA.id}`, frame: 276, cameraId: camA.id },
    { id: `cut-312-${camD.id}`, frame: 312, cameraId: camD.id },
    { id: `cut-336-${camG.id}`, frame: 336, cameraId: camG.id },
  ]
  project.animation = { version: 1, actionTracks, cameraTracks }
  project.ui.preview.cameraId = camA.id
  project.ui.preview.cameraIds = [camA.id]
  project.timeline.keyframes = []
  return project
}

export const SHOWCASES: ShowcaseDefinition[] = [
  {
    id: 'spear-15s',
    title: '长枪武术 · 15 秒',
    subtitle: '一人偶 · 一套枪法 · 七机位十二切镜',
    description:
      '15 秒白膜武术预演：23 个姿势关键帧、蓄力与爆发节奏；枪头特写、低角度跟随、环绕高机位、平移仰拍等 7 个机位、12 段切镜。点击会生成副本，修改不会覆盖案例。',
    durationFrames: 360,
    thumbnail: 'showcases/spear-15s.png',
    build: buildSpearShowcase,
  },
]

export function getShowcase(id: string): ShowcaseDefinition | undefined {
  return SHOWCASES.find((item) => item.id === id)
}

export function buildShowcaseProject(id: string): Project | null {
  const definition = getShowcase(id)
  return definition ? definition.build() : null
}
