export type Vec3 = { x: number; y: number; z: number }

export type AspectId = '16:9' | '9:16' | '4:3' | '3:4' | '21:9'

export type SensorId = 'ff' | 's35' | 'mft' | 'inch1'

export type ToolId = 'select' | 'translate' | 'rotate' | 'scale'

export type BgPreset = 'white' | 'green' | 'blue' | 'custom'

export type BackgroundUploadKind =
  | 'image-screen'
  | 'image-plane'
  | 'pano-360'
  | 'pano-180'
  | 'planet-360'

export interface ImageBackground {
  kind: 'image'
  assetId: string
  mode: 'screen' | 'plane'
  offsetX: number
  offsetY: number
  scale: number
  rotation: number
  /** 背景板模式下的世界坐标与宽度（米） */
  plane: { x: number; y: number; z: number; width: number }
  /** 边缘填充色（旋转/缩放露出时使用） */
  fallbackColor: string
  name?: string
  width?: number
  height?: number
  preview?: string
}

export interface PanoBackground {
  kind: 'pano'
  assetId: string
  projection: '360' | '180'
  yaw: number
  /** 俯仰，用于把照片地平线对齐舞台地面 */
  pitch: number
  /** 翻滚，用于校准倾斜的全景照片 */
  roll: number
  source?: 'equirect' | 'littleplanet'
  name?: string
  width?: number
  height?: number
  preview?: string
}

export interface BoardItem {
  id: string
  assetId: string
  name?: string
  width?: number
  height?: number
  preview?: string
  /** 世界坐标；y 为板中心高度 */
  plane: { x: number; y: number; z: number; width: number }
  /** 绕 Z 轴旋转（度） */
  rotation: number
  /** 曲面摆放时朝向中心的偏航角（度） */
  yaw: number
}

export interface BoardBackground {
  kind: 'board'
  items: BoardItem[]
  activeId: string | null
  fallbackColor: string
  /** 曲面拼接角度；0 为平面，180 / 360 为环绕 */
  curve: number
  /** 接缝羽化强度（0–0.4） */
  feather: number
  /** 锁定后禁止改动板布局 / 参数 */
  locked: boolean
}

export type BackgroundConfig =
  | { kind: 'solid'; color: string; preset: BgPreset }
  | ImageBackground
  | PanoBackground
  | BoardBackground

export type CameraTargetLock =
  | { kind: 'origin' }
  | { kind: 'camera'; id: string }
  | { kind: 'object'; id: string }
  | { kind: 'point'; position: Vec3 }

export interface CameraConfig {
  id: string
  name: string
  position: Vec3
  /** 欧拉角（度），YXZ 顺序；x = 俯仰，y = 偏航，z = 翻滚 */
  rotation: Vec3
  /** 焦距（mm） */
  focal: number
  sensor: SensorId
  /** 光圈 f 值 */
  aperture: number
  /** 对焦距离（米） */
  focusDistance: number
  dof: boolean
  /** 目标锁定：锁定后镜头始终对准目标 */
  targetLock: CameraTargetLock | null
  /** 当前套用的镜头模板 id（手动改参数后清空） */
  lensTemplateId: string | null
}

export interface StageSettings {
  grid: boolean
  /** 网格线粗细（像素，1–8） */
  gridWidth: number
  /** 在舞台中心垫一块白色地面，便于在全景/图片背景上看清网格 */
  whiteFloor: boolean
  shadows: boolean
  fog: boolean
}

/** 导入的真实 3D 环境；GLB 是网格，PLY / SPLAT 先以点云近似预览。 */
export type EnvironmentKind = 'none' | 'glb' | 'ply' | 'splat' | 'spz'

export interface EnvironmentConfig {
  kind: EnvironmentKind
  assetId: string | null
  name: string
  /** 环境整体缩放；用于把扫描/重建场景校准到真实米制 */
  scale: number
  /** 绕 Y 轴旋转（度） */
  rotation: number
  /** 世界位置；y 同时作为地面高度校准 */
  position: Vec3
  /** 是否在编辑视口显示 */
  visible: boolean
  /** 是否参与预览 / 视频导出 */
  showInOutput: boolean
  /** 环境半透明时降低干扰，默认 1 */
  opacity: number
  /** 地面接触阴影 */
  contactShadows: boolean
  /** 混合场景的地面代理：补 3DGS/点云底部空洞，负责脚底接地 */
  ground: {
    enabled: boolean
    size: number
    color: string
    opacity: number
  }
  /** 3DGS / Splat 渲染预算 */
  gaussian: {
    lod: boolean
    /** 目标 splat 数，Spark LoD 会按此预算动态降级 */
    budget: number
  }
}

export interface OutputSettings {
  aspect: AspectId
  width: number
  height: number
  fps: number
}

export interface FreePreviewGrid {
  cols: number
  rows: number
  colSizes: number[]
  rowSizes: number[]
}

export interface PreviewState {
  visible: boolean
  x: number
  y: number
  w: number
  h: number
  cameraId: string | null
  /** 分屏布局；cameraIds 按格子顺序排列 */
  layout: 'single' | 'dual' | 'quad' | 'five' | 'free'
  cameraIds: string[]
  free: FreePreviewGrid
}

export type ObjectCategory = 'mannequin' | 'animal' | 'plant' | 'insect' | 'building' | 'vehicle'

/** 简易骨架保留；标准骨架增加手腕/脚踝/脚趾 */
export type RigProfile = 'simple' | 'standard'

export type WeaponType =
  | 'sword'
  | 'staff'
  | 'knife'
  | 'handblade'
  | 'pistol'
  | 'rifle'
  | 'broadsword'
  | 'spear'

export interface WeaponConfig {
  type: WeaponType
  hand: 'left' | 'right'
  /** 长枪/长柄武器：左手自动抓握枪杆支撑点 */
  twoHanded?: boolean
  /** 支撑手握点（武器局部 Z，米）；缺省 -0.25 */
  supportGrip?: number
  /** 相对手部的偏移（米） */
  offset: Vec3
  /** 相对手部的旋转（度） */
  rotation: Vec3
  scale: number
}

export interface SceneObject {
  id: string
  kind: 'mannequin' | 'prop'
  /** 对象库预设 id，例如 man-adult / dog / tree */
  variant: string
  category: ObjectCategory
  name: string
  position: Vec3
  /** 对象初始生成位置，用于一键恢复默认位置 */
  homePosition: Vec3
  /** 欧拉角（度），YXZ */
  rotation: Vec3
  scale: Vec3
  /** 是否允许 Y 低于地面（穿地） */
  allowUnderground: boolean
  /** 播放动作时自动把落地脚锁在世界坐标，减少滑步；抬脚时解除 */
  footLock?: boolean
  /** 人偶训练服颜色 / 道具主色 */
  color: string
  /** 人偶头、手、脖子的颜色；道具忽略 */
  skinColor: string
  /** 人偶鞋子颜色；道具忽略 */
  shoeColor: string
  /** 人偶是否显示五官 */
  faceDetail: boolean
  pose: string
  /** 人偶骨架精度：简易保留现有 11 关节，标准增加手腕/脚踝/脚趾 */
  rigProfile: RigProfile
  /** 自定义角色：绝对关节旋转（度）；null 时使用预设姿势 */
  joints: Record<string, Vec3> | null
  /** 整体根节点偏移（米）：用于下蹲 / 坐地 / 趴下 / 英雄落地 */
  bodyOffset: Vec3
  /** 整体根节点旋转（度）：用于趴下 / 翻滚 */
  bodyRotation: Vec3
  /** 来源自定义角色 id */
  customId: string | null
  /** 手部武器 */
  weapon: WeaponConfig | null
  /** 人偶身高（米）；道具为预设高度 */
  height: number
  /** 目标锁定瞄准高度（未乘 scale.y） */
  aimHeight: number
  visible: boolean
}

export interface Keyframe {
  frame: number
  snapshot: Record<string, unknown>
}

/** 关节姿势关键帧：只记录人偶姿态，不绑定武器。 */
export interface PoseKeyframe {
  frame: number
  joints: Record<string, Vec3>
  bodyOffset: Vec3
  bodyRotation: Vec3
}

export interface ActionTrack {
  objectId: string
  keys: PoseKeyframe[]
}

export type ActionClipCategory =
  | 'unarmed'
  | 'taichi'
  | 'sword'
  | 'blade'
  | 'spear'
  | 'custom'

/** 可插入动作轨的姿势片段；keys 的 frame 相对片段起点。 */
export interface ActionClip {
  id: string
  name: string
  category: ActionClipCategory
  description: string
  durationFrames: number
  loop: boolean
  keys: PoseKeyframe[]
}

/** 独立相机运动轨；切镜仍用 timeline.cameraCuts。 */
export interface CameraKeyframe {
  frame: number
  position: Vec3
  rotation: Vec3
  focal: number
  aperture: number
  focusDistance: number
  dof: boolean
}

export interface CameraTrack {
  cameraId: string
  keys: CameraKeyframe[]
}

/** 新动作时间线；旧 timeline.keyframes 继续作为对象整体变换兼容层。 */
export interface AnimationDocument {
  version: 1
  actionTracks: ActionTrack[]
  cameraTracks: CameraTrack[]
}

/** 节目切镜：从 frame 起，输出画面切换到 cameraId，直到下一个切点。 */
export interface CameraCut {
  id: string
  frame: number
  cameraId: string
}

export interface LensTemplate {
  id: string
  name: string
  /** 系统自带模板为 true，不可删除 / 改名 */
  builtin?: boolean
  focal: number
  sensor: SensorId
  aperture: number
  focusDistance: number
  dof: boolean
}

export interface CustomCharacter {
  id: string
  name: string
  baseVariant: string
  height: number
  color: string
  skinColor: string
  shoeColor: string
  faceDetail: boolean
  joints: Record<string, Vec3>
  bodyOffset: Vec3
  bodyRotation: Vec3
  weapon: WeaponConfig | null
  createdAt: number
}

export interface ProjectUi {
  preview: PreviewState
  tool: ToolId
  /** 编辑器工作台是否显示真实背景；false 时工作台保持白膜，仅预览显示背景 */
  backgroundInEditor: boolean
}

export interface Project {
  schemaVersion: 1
  id: string
  name: string
  createdAt: number
  updatedAt: number
  background: BackgroundConfig
  stage: StageSettings
  environment: EnvironmentConfig
  output: OutputSettings
  cameras: CameraConfig[]
  objects: SceneObject[]
  timeline: {
    keyframes: Keyframe[]
    durationFrames: number
    /** 节目镜头切换点；按 frame 升序，当前帧取最后一个 frame <= 当前帧的切点。 */
    cameraCuts: CameraCut[]
  }
  animation: AnimationDocument
  ui: ProjectUi
}
