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
  const camC = buildCamera('镜头 3 · 低角度特写', v(-3.4, 0.8, 4.3), target, 85)
  const camD = buildCamera('镜头 4 · 长焦正面', v(0, 1.75, 7.2), target, 85)
  project.cameras = [camA, camB, camC, camD]
  project.ui.preview.layout = 'single'
  project.ui.preview.cameraId = camA.id
  project.ui.preview.cameraIds = [camA.id]

  const man = createSceneObject('man-adult', [])
  man.name = '长枪武者'
  man.rigProfile = 'standard'
  man.weapon = {
    type: 'spear',
    hand: 'right',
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

  const actionTracks: ActionTrack[] = [{ objectId: man.id, keys: poses }]
  const cameraTracks: CameraTrack[] = [
    {
      cameraId: camA.id,
      keys: [
        cameraKey(0, camA, v(0, 2.2, 8.5), target, 35),
        cameraKey(45, camA, v(0.35, 2.0, 7.8), target, 38),
        cameraKey(90, camA, v(0.65, 1.9, 7.2), target, 42),
      ],
    },
    {
      cameraId: camB.id,
      keys: [
        cameraKey(90, camB, v(5.8, 1.55, 2.8), target, 50),
        cameraKey(135, camB, v(5.2, 1.5, 3.2), target, 58),
        cameraKey(180, camB, v(4.6, 1.45, 3.6), target, 65),
      ],
    },
    {
      cameraId: camC.id,
      keys: [
        cameraKey(180, camC, v(-3.4, 0.8, 4.3), target, 85),
        cameraKey(225, camC, v(-2.6, 0.9, 3.8), target, 92),
        cameraKey(270, camC, v(-1.9, 1.0, 3.4), target, 100),
      ],
    },
    {
      cameraId: camD.id,
      keys: [
        cameraKey(270, camD, v(0, 1.75, 7.2), target, 85),
        cameraKey(315, camD, v(0, 1.7, 6.6), target, 95),
        cameraKey(360, camD, v(0, 1.65, 5.8), target, 105),
      ],
    },
  ]

  project.timeline.cameraCuts = [
    { id: `cut-0-${camA.id}`, frame: 0, cameraId: camA.id },
    { id: `cut-90-${camB.id}`, frame: 90, cameraId: camB.id },
    { id: `cut-180-${camC.id}`, frame: 180, cameraId: camC.id },
    { id: `cut-270-${camD.id}`, frame: 270, cameraId: camD.id },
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
    subtitle: '一人偶 · 一套枪法 · 四机位切镜',
    description:
      '15 秒白膜武术预演：长枪起势、拦拿扎、横扫、转身、低扫、回身突刺；顶部镜头轨含四段机位运动与切镜。点击会生成副本，修改不会覆盖案例。',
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
