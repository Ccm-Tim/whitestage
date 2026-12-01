# WhiteStage 动作 / 镜头分层时间线设计

- 状态：设计草案，待评审
- 目标版本：动作系统 v1
- 日期：2026-12-01
- 关联：白膜预演台本地版 v0.1.7

## 1. 目标

这套设计要解决三件事：

1. **人偶动作**：关节姿势进入关键帧，能插值播放，能表现空手、剑、刀、长枪等不同动作。
2. **镜头编排**：镜头运动、变焦、切镜和动作分开编辑，但共用时间。
3. **Agent 生成**：Agent 能通过接口摆人偶、打动作关键帧、编排镜头、导出预演视频。

### 成功标准

- 一套动作至少有 3 个以上姿势关键帧，播放平滑，不跳关节。
- 同一套姿势系统可以驱动空手、持剑、持刀、持长枪等不同组合；武器不是动作系统的前提。
- 简易骨架和标准骨架都能播放姿势关键帧。
- 顶部镜头轨可独立控制机位、焦距、焦点、切镜，不影响底部动作。
- Agent 能从一个动作脚本生成 `.wsp` 工程和预演帧序列。
- 旧工程打开后不丢数据，原有时间线仍可播放。

### 非目标

- 不直接生成最终 AI 成片；平台输出白膜预演和 AOV。
- 不做全身物理、布料、手指级精细表演。
- 不依赖外部动捕硬件才能使用。

## 2. 现状与缺口

| 能力 | 现状 | 缺口 |
| --- | --- | --- |
| 人偶关节 | 11 关节简易骨架，可手动调姿 | 关节未进入时间线；没有标准骨架选项 |
| 预设姿势 | 站姿、T 型等 | 无动作片段/套路库 |
| 武器 | 剑、棍、刀、手刀、手枪、步枪 | 武器是独立资产，不阻塞姿势系统；具体武器可扩展 |
| 时间线关键帧 | 场景级快照：相机/对象整体变换 | 不含 joints/weapon；不能只改动作或只改镜头 |
| 镜头切轨 | `cameraCuts` 已有 | 没有独立镜头运动轨 |
| Agent | 可建工程、机位、对象、切镜、场景关键帧 | 无姿势/动作/渲染命令 |
| 导出 | 手动导出视频 | Agent 无无头渲染接口 |

关键问题：**当前关键帧是“整个场景快照”**。只要动作和镜头都写进同一快照，就无法独立编辑；必须拆成轨道。

另一个关键约束：**动作系统不能绑定长枪或任何一种武器**。动作数据只描述关节姿势，武器是挂在手部挂点上的可选资产。

## 3. 设计原则

1. **一个时间标尺，一个播放头。**
2. **镜头轨在上，动作轨在下。**
3. **轨道级关键帧，不再用场景级快照。**
4. **关节作者用欧拉角，运行时用四元数插值。**
5. **动作与武器解耦**：姿势数据只描述关节；武器只是挂点资产。
6. **简易 / 标准骨架并存**：每个对象可选，不强制升级。
7. **动作可以来自手调、动作库或导入，Agent 只做编排。**
8. **旧工程可迁移，旧时间线只作为兼容层。**

## 4. 数据模型

新增 `AnimationDocument`，与现有 `timeline` 并存，迁移完成后旧字段只读。

```ts
interface Project {
  animation?: AnimationDocument
  timeline: LegacyTimeline // 兼容旧工程
}

interface AnimationDocument {
  version: 1
  fps: number
  durationFrames: number
  shots: Shot[]
  cameraTracks: CameraTrack[]
  actionTracks: ActionTrack[]
  clips: ActionClip[]
}

interface Shot {
  id: string
  name: string
  start: number
  end: number
  cameraId: string
}

interface CameraTrack {
  cameraId: string
  keys: CameraKeyframe[]
}

interface CameraKeyframe {
  frame: number
  position: Vec3
  rotation: Vec3
  focal: number
  aperture: number
  focusDistance: number
  dof: boolean
  easing: Easing
}

interface ActionTrack {
  objectId: string
  /** 该对象使用简易骨架还是标准骨架；动作按语义关节 ID 重定向 */
  rigProfile: 'simple' | 'standard'
  keys: PoseKeyframe[]
}

interface PoseKeyframe {
  frame: number
  joints: Record<JointId, Vec3> // 欧拉角，度
  bodyOffset?: Vec3
  bodyRotation?: Vec3
  easing: Easing
}

/** 武器独立成轨，不写进姿势；换武器不破坏动作 */
interface WeaponTrack {
  objectId: string
  keys: WeaponKeyframe[]
}

interface WeaponKeyframe {
  frame: number
  weapon: WeaponState | null
  easing: Easing
}

type Easing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'step'
```

### 动作片段

```ts
interface ActionClip {
  id: string
  name: string
  category: 'unarmed' | 'sword' | 'blade' | 'spear' | 'taichi' | 'walk' | 'custom'
  durationFrames: number
  loop: boolean
  /** 只含关节姿势；不绑定任何武器 */
  keys: PoseKeyframe[]
}

interface ActionClipInstance {
  clipId: string
  startFrame: number
  speed: number
  loop: boolean
  weight: number
}
```

第一版可以先只做 ActionTrack 的绝对姿势关键帧，动作片段在第二阶段接入。

### 武器

武器是**独立资产**，不是动作系统的前提。空手、剑、大刀、棍、长枪都走同一套姿势/挂点流程。

```ts
type WeaponType =
  | 'sword' | 'blade' | 'staff' | 'spear' | 'polearm'
  | 'knife' | 'handblade' | 'pistol' | 'rifle' | 'custom'

interface WeaponState {
  type: WeaponType
  assetId?: string
  hand: 'left' | 'right' | 'both'
  offset: Vec3
  rotation: Vec3
  scale: number
  /** 可选的双手握点；不是所有武器都需要 */
  gripFront?: number
  gripBack?: number
}
```

第一版只要求：

- 手部有通用挂点，任意武器资产可以挂上去；
- 换武器不破坏动作关键帧；
- 长兵器可以选“双手握持”，但不是核心前置条件；
- 武器清单可扩展，不在代码里把长枪写成唯一路线。

## 5. 双骨架设计

不做“强制升级到高关节”。保留两套骨架，每个对象独立选择：

```ts
type RigProfile = 'simple' | 'standard'

interface MannequinRig {
  profile: RigProfile
  joints: Record<JointId, Vec3>
}
```

### 简易骨架（保留）

- 当前 11 关节；
- 适合远景、群演、快速对位、非动作镜头；
- 轻量，编辑成本低；
- 默认保持现有体验。

### 标准骨架（可选）

v1 标准骨架为 **17 关节**，在现有 11 关节基础上增加：

```text
wrist_l/r
ankle_l/r
toe_l/r
```

- 适合近景、武术、舞蹈、复杂动作；
- 每个对象可切换；
- 切换时按语义关节 ID 重定向：共同关节保留，缺失关节用默认值补齐；
- 动作关键帧记录语义 ID，不绑定某套骨架；
- 后续可以把脊柱拆成 spine/chest，扩展到约 22 关节。

要求：

- 同一套动作可以在简易/标准骨架之间重定向；
- 简易骨架播放标准动作时忽略多余关节，不报错；
- 标准骨架播放简易动作时缺少的关节保持默认；
- 武器挂点、身高、脚底位置保持一致。

### 骨架切换 UI

入口放在「对象 → 人偶参数」：

```text
骨架精度：  [ 简易 11 关节 ]  [ 标准 22 关节 ]
```

- 默认跟随对象当前设置：旧对象保持简易；
- 切换后只重建关节层级，不改变对象位置/身高/颜色；
- 共同关节保留当前姿势；缺失关节补默认；
- 简易骨架仍可播放标准动作，多余关节被忽略；
- 群演/远景可批量设为简易，近景角色再切标准。

## 6. 时间线 UI

### 总体布局

```text
┌─────────────────────────────────────────────┐
│  0        24        48        72       ...  │  共享时间标尺
├─────────────────────────────────────────────┤
│  镜头 / 导演轨                               │
│  [镜头1 · 中景 ==========]                  │
│        [镜头2 · 特写 ==========]            │
│  相机关键帧  ◆        ◆          ◆          │
│  焦距/焦点   ●        ●                     │
├─────────────────────────────────────────────┤
│  动作 / 表演轨                               │
│  人偶 A      ◆起势   ◆出招   ◆收势          │
│  人偶 B            ◆                       │
│  武器轨（可选）    ◆                       │
├─────────────────────────────────────────────┤
│  ▶ 播放  帧 48 / 240  24fps   自动关键帧    │
└─────────────────────────────────────────────┘
```

### 镜头轨（上方）

- 镜头块：每个 Shot 一个块，显示机位名和起止帧；
- 相机关键帧：位置、旋转、焦距、焦点、光圈、景深；
- 切镜点：镜头块边界；点击可切换预览；
- 当前机位预览：点击镜头块，预览切到该机位；
- 支持推拉、横移、摇摄、变焦；
- 镜头轨只影响“看什么”，不影响人偶姿势。

### 动作轨（下方）

- 按对象分组，人偶优先；
- 每个姿势关键帧显示为菱形；
- 选中对象后只显示它的动作轨，减少杂乱；
- 支持洋葱皮：显示前后关键姿势半透明剪影；
- 支持动作片段块，后续可拖入空手、剑、刀、长枪等套路片段；
- 武器独立成可折叠轨，换武器不影响姿势轨；
- 自动关键帧只记录当前选中轨道。

### 交互规则

- 一个播放头，不允许两条时间线各自播放；
- 普通点击轨道定位；点击关键帧选中；
- 多选、批量删除、清空沿用现有时间线交互；
- 复制/粘贴关键帧时保留相对帧；
- 拖动关键帧时吸附到镜头块边界和相邻姿势；
- 镜头轨和动作轨可以分别折叠，但共享标尺。

## 7. 运行时求值

新增 `TimelineEvaluator`：

```ts
evaluate(frame): FrameState
```

顺序：

1. 采样动作轨：姿势、武器、根位移；
2. 采样相机轨：位置、旋转、焦距、焦点；
3. 根据 Shot / cut 决定当前节目机位；
4. 应用到 Engine：
   - `applyPose(objectId, pose)`
   - `applyCamera(cameraId, cameraState)`
   - `setActiveCamera(cameraId)`

关键规则：

- 没有关键帧的轨道保持当前值；
- 关键帧前取第一帧，最后一帧后保持最后姿势；
- 镜头切镜是硬切，不插值；
- 相机运动在同一个 Shot 内插值；
- 动作和镜头互不覆盖。

## 8. Agent 接口

新增命令组：

```text
pose.listJoints
pose.setJoint
pose.setPose
pose.keyframe
pose.deleteKeyframe

action.list
action.addKeyframe
action.addClip
action.importMotion

camera.track.addKeyframe
shot.add
shot.remove

render.frame
render.video
```

示例：Agent 生成太极预演

```json
{
  "shots": [
    { "start": 0, "end": 120, "cameraId": "cam-a" },
    { "start": 120, "end": 240, "cameraId": "cam-b" }
  ],
  "poses": [
    { "frame": 0, "pose": "taichi_start" },
    { "frame": 48, "pose": "taichi_brush_knee" },
    { "frame": 96, "pose": "taichi_single_whip" }
  ]
}
```

重要原则：

> 不让 LLM 凭空猜每个关节的欧拉角。  
> Agent 负责选动作、排时间、切镜头；关节数据来自动作库、动捕或导入。

## 9. 迁移方案

- `schemaVersion` 升到 2；
- 旧 `timeline.keyframes` 迁移为：
  - 对象变换 → `ActionTrack` 的根变换关键帧；
  - 相机变换 → `CameraTrack` 关键帧；
  - `cameraCuts` → `Shot` 列表；
- 旧工程没有 `animation` 时，继续走旧场景快照播放；
- 新工程只写新结构；
- `.wsp` 保存新结构，兼容旧版本读取失败时回退。

## 10. 分阶段实现

### 阶段 1：姿势关键帧 + 双骨架

- 数据模型 + `TimelineEvaluator`；
- 关节姿势关键帧；
- 简易骨架保留，标准骨架可选，支持切换与姿势重定向；
- 通用武器挂点（不绑定长枪）；
- 时间线加入“姿势”轨；
- 验收：3 个姿势关键帧可播放；简易/标准骨架都能播放；换武器不破坏动作。

### 阶段 2：镜头 / 动作分层

- 镜头轨置顶，动作轨置底；
- 相机关键帧独立；
- Shot 块和切镜；
- 镜头预览、独立选中；
- 验收：只改镜头不改变动作，只改动作不改变镜头。

### 阶段 3：动作库 / 多武器 / 太极

- 内置空手、剑、刀、长枪等动作片段；
- BVH/FBX/Mixamo 导入；
- 动作片段块；
- Agent 的 pose/action API；
- 验收：Agent 能编排一段 30 秒太极预演，并可替换武器。

### 阶段 4：无头渲染

- Agent 直接渲染 PNG 序列/MP4；
- 镜头切轨、姿势、景深、环境一起输出；
- AOV：角色、背景、阴影、mask、depth；
- 验收：Agent 从脚本到视频全自动。

### 阶段 5：首页案例

- 案例 1：白膜人物 + 双机位切镜；
- 案例 2：3DGS 混合环境 + 标准骨架 + 多机位动作；
- 点开即体验。

## 11. 验收测试

- [ ] 旧工程打开不丢数据，旧时间线仍能播放。
- [ ] 简易骨架保持现有体验，不被强制升级。
- [ ] 标准骨架可切换，共同关节姿势保留。
- [ ] 三个姿势关键帧插值平滑，无关节跳变。
- [ ] 换武器不破坏动作关键帧。
- [ ] 镜头轨独立运动，动作轨不受影响。
- [ ] 切镜点切换预览，导出跟随切镜。
- [ ] Agent 可设置姿势、打关键帧、加镜头、导出帧。
- [ ] 3DGS 环境、地面代理、接触阴影不回归。
- [ ] 撤销/重做、自动保存、`.wsp` 工程正常。

## 12. 需要确认的决策

1. 简易骨架继续作为默认骨架，标准骨架按对象手动切换，是否确认？
2. 切换骨架时，共同关节保留、缺失关节补默认值，是否接受？
3. 武器系统第一版是否只做“通用挂点 + 现有武器”，不把某一种武器作为核心？
4. Agent 生成动作时，动作来源用内置库、BVH 导入，还是 AI 动作生成？
5. 镜头轨是否按“一个镜头一个机位”组织，还是允许多机位自由切换？
6. 第一版导出目标是 PNG 序列、MP4，还是两者都要？

## 13. 建议

建议先做 **阶段 1 + 阶段 2**：

- 先把姿势关键帧、简易/标准双骨架、通用武器挂点跑通；
- 再把镜头轨与动作轨拆开；
- 不把长枪或任何单一武器作为默认路线，也不强制升级骨架；
- 不要一开始做全量动作库和 AI 生成，否则问题会混在一起。

阶段 1、2 稳定后，再让 Agent 接入动作库和渲染，才能做到“你一句话，平台生成一段太极预演”的完整链路。
