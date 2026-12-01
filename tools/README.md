# 参考视频 → BVH 工具

这是 WhiteStage 的**外部预处理**，不进入浏览器运行时。
先生成 BVH，再在 WhiteStage 对象面板里用「导入动捕 .bvh」重定向到人偶。

## 环境

- Python 3.10+
- `pip install -r requirements.txt`
- 发布包已经自带：
  - `models/pose_landmarker_full.task`
  - `models/yolo11n.pt`
- 源码环境如果缺少模型，可按下面地址下载到软件目录的 `models/`：
  - Pose：<https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task>
  - YOLO：<https://github.com/ultralytics/assets/releases/download/v8.3.0/yolo11n.pt>
- 检测模型 YOLO11n 为 AGPL-3.0；再分发/商用前请确认许可，或替换成自有模型。

## 用法

单人：

```bash
python tools/video_to_bvh.py 参考.mp4 --out out/solo --people 1 \
  --pose-model models/pose_landmarker_full.task \
  --yolo models/yolo11n.pt
```

双人：

```bash
python tools/video_to_bvh.py 参考.mp4 --out out/duel --people 2 \
  --pose-model models/pose_landmarker_full.task \
  --yolo models/yolo11n.pt
```

输出：

```text
out/duel/duel_person0.bvh
out/duel/duel_person1.bvh
```

把每个 BVH 分别导入对应人偶。建议先在空工程里导入检查，再保存。

## 原理

1. YOLO 检测画面中的人；
2. 按上一帧位置跟踪两个角色；
3. 对每个人裁剪，跑 MediaPipe Pose 3D；
4. 用髋、肩、肘、膝、踝等 3D 点计算骨骼方向；
5. 转成局部旋转，写出 BVH；
6. 平滑检测抖动，保留 24fps 逐帧动作。

## 限制

- 只在**双人分离、少遮挡**时稳定；贴身缠斗时跟踪可能串人。
- 参考视频的切镜会让画面尺度突变，工具会按裁剪框重新估计 3D，动作会有跳变。
- 输出是**单人身体动作**，不包含手指、面部、武器。
- MediaPipe 对白色人偶、纯白背景的置信度可能偏低；可先提高对比度或手动裁切。
- 通用 BVH 到 WhiteStage 骨架仍需一次轴向/比例校正，不能保证一次导入就完美。
- 这条链不是实时动捕；10 秒视频建议预留几分钟处理时间。
