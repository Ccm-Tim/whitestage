WhiteStage 视频转 BVH 模型目录

- pose_landmarker_full.task
  MediaPipe Pose Landmarker Full，Google MediaPipe，Apache-2.0。
  用于从单人裁剪中提取 33 个 3D 身体关键点。

- yolo11n.pt
  Ultralytics YOLO11n，AGPL-3.0。
  仅用于本机人物检测；如果你要商用或再分发，请先确认 AGPL 义务，
  或替换成你有权使用的检测模型。

这两个文件都随发布包放在软件目录的 models/ 下，
tools/video_to_bvh.py 默认从这里读取，不依赖外部 ComfyUI 目录。
