#!/usr/bin/env python3
"""参考视频 -> 2 份 BVH（多人逐人裁剪 + MediaPipe Pose 3D）。

这是在外部 Python 环境运行的预处理脚本，不会进入浏览器运行时。
依赖：opencv-python、numpy、scipy、mediapipe、ultralytics。
用法示例（在 WhiteStage 目录运行）：
  python tools/video_to_bvh.py 参考.mp4 --out tools/out/duel --people 2
  python tools/video_to_bvh.py 参考.mp4 --out tools/out/duel --people 2 \
    --pose-model models/pose_landmarker_full.task \
    --yolo models/yolo11n.pt
"""
from __future__ import annotations

import argparse
import math
import shutil
import tempfile
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
from scipy.signal import savgol_filter
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parent.parent

# MediaPipe landmark 索引
L_SHOULDER, R_SHOULDER = 11, 12
L_ELBOW, R_ELBOW = 13, 14
L_WRIST, R_WRIST = 15, 16
L_HIP, R_HIP = 23, 24
L_KNEE, R_KNEE = 25, 26
L_ANKLE, R_ANKLE = 27, 28
L_HEEL, R_HEEL = 29, 30
L_TOE, R_TOE = 31, 32
NOSE = 0


def unit(v: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(v)
    return v / n if n > 1e-8 else np.array([0.0, -1.0, 0.0])


def quat_from_dirs(rest: np.ndarray, target: np.ndarray) -> np.ndarray:
    """返回把 rest 方向旋到 target 方向的四元数 xyzw。"""
    a, b = unit(rest), unit(target)
    cross = np.cross(a, b)
    w = 1.0 + float(np.dot(a, b))
    if w < 1e-8:
        # 180 度：找一个垂直轴
        axis = np.cross(a, np.array([1.0, 0.0, 0.0]))
        if np.linalg.norm(axis) < 1e-6:
            axis = np.cross(a, np.array([0.0, 1.0, 0.0]))
        axis = unit(axis)
        return np.array([axis[0], axis[1], axis[2], 0.0])
    q = np.array([cross[0], cross[1], cross[2], w])
    return q / np.linalg.norm(q)


def qmul(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ])


def qinv(q: np.ndarray) -> np.ndarray:
    return np.array([-q[0], -q[1], -q[2], q[3]])


def euler_deg(q: np.ndarray) -> tuple[float, float, float]:
    return tuple(float(x) for x in Rotation.from_quat(q).as_euler("xyz", degrees=True))


@dataclass
class Bone:
    name: str
    parent: str | None
    rest: np.ndarray
    target: tuple[int, int] | None


# 输出 BVH 的局部骨骼；target=(父关节, 子关节) 用 MediaPipe 3D 点求方向
BONES: list[Bone] = [
    Bone("Hips", None, np.array([0.0, 1.0, 0.0]), None),
    Bone("Spine", "Hips", np.array([0.0, 1.0, 0.0]), (23, 11)),  # 用左髋->左肩近似躯干
    Bone("Neck", "Spine", np.array([0.0, 1.0, 0.0]), (11, NOSE)),
    Bone("Head", "Neck", np.array([0.0, 1.0, 0.0]), (L_SHOULDER, NOSE)),
    Bone("LeftArm", "Spine", np.array([0.0, -1.0, 0.0]), (L_SHOULDER, L_ELBOW)),
    Bone("LeftForeArm", "LeftArm", np.array([0.0, -1.0, 0.0]), (L_ELBOW, L_WRIST)),
    Bone("LeftHand", "LeftForeArm", np.array([0.0, -1.0, 0.0]), (L_WRIST, L_WRIST)),
    Bone("RightArm", "Spine", np.array([0.0, -1.0, 0.0]), (R_SHOULDER, R_ELBOW)),
    Bone("RightForeArm", "RightArm", np.array([0.0, -1.0, 0.0]), (R_ELBOW, R_WRIST)),
    Bone("RightHand", "RightForeArm", np.array([0.0, -1.0, 0.0]), (R_WRIST, R_WRIST)),
    Bone("LeftUpLeg", "Hips", np.array([0.0, -1.0, 0.0]), (L_HIP, L_KNEE)),
    Bone("LeftLeg", "LeftUpLeg", np.array([0.0, -1.0, 0.0]), (L_KNEE, L_ANKLE)),
    Bone("LeftFoot", "LeftLeg", np.array([0.0, 0.0, 1.0]), (L_ANKLE, L_TOE)),
    Bone("RightUpLeg", "Hips", np.array([0.0, -1.0, 0.0]), (R_HIP, R_KNEE)),
    Bone("RightLeg", "RightUpLeg", np.array([0.0, -1.0, 0.0]), (R_KNEE, R_ANKLE)),
    Bone("RightFoot", "RightLeg", np.array([0.0, 0.0, 1.0]), (R_ANKLE, R_TOE)),
]

BONE_OFFSETS = {
    "Hips": (0.0, 0.0, 0.0),
    "Spine": (0.0, 0.12, 0.0),
    "Neck": (0.0, 0.18, 0.0),
    "Head": (0.0, 0.15, 0.0),
    "LeftArm": (0.18, 0.12, 0.0),
    "LeftForeArm": (0.0, -0.28, 0.0),
    "LeftHand": (0.0, -0.25, 0.0),
    "RightArm": (-0.18, 0.12, 0.0),
    "RightForeArm": (0.0, -0.28, 0.0),
    "RightHand": (0.0, -0.25, 0.0),
    "LeftUpLeg": (0.1, -0.02, 0.0),
    "LeftLeg": (0.0, -0.4, 0.0),
    "LeftFoot": (0.0, -0.4, 0.0),
    "RightUpLeg": (-0.1, -0.02, 0.0),
    "RightLeg": (0.0, -0.4, 0.0),
    "RightFoot": (0.0, -0.4, 0.0),
}

BONE_CHILDREN = {
    "Hips": ["Spine", "LeftUpLeg", "RightUpLeg"],
    "Spine": ["Neck", "LeftArm", "RightArm"],
    "Neck": ["Head"],
    "LeftArm": ["LeftForeArm"],
    "LeftForeArm": ["LeftHand"],
    "RightArm": ["RightForeArm"],
    "RightForeArm": ["RightHand"],
    "LeftUpLeg": ["LeftLeg"],
    "LeftLeg": ["LeftFoot"],
    "RightUpLeg": ["RightLeg"],
    "RightLeg": ["RightFoot"],
}


def to_model_point(p) -> np.ndarray:
    # MediaPipe world: x 右, y 下, z 朝相机；换成 y 上。
    return np.array([p.x, -p.y, p.z], dtype=np.float64)


def write_bvh(path: Path, frames: list[dict[str, np.ndarray]], root_positions: list[np.ndarray], fps: float) -> None:
    lines: list[str] = ["HIERARCHY"]
    name_to_bone = {b.name: b for b in BONES}

    def emit(name: str, depth: int) -> None:
        bone = name_to_bone[name]
        indent = "\t" * depth
        lines.append(f"{indent}{'ROOT' if bone.parent is None else 'JOINT'} {name}")
        lines.append(f"{indent}{{")
        ox, oy, oz = BONE_OFFSETS.get(name, (0.0, 0.0, 0.0))
        lines.append(f"{indent}\tOFFSET {ox:.6f} {oy:.6f} {oz:.6f}")
        if bone.parent is None:
            lines.append(f"{indent}\tCHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation")
        else:
            lines.append(f"{indent}\tCHANNELS 3 Zrotation Xrotation Yrotation")
        for child in BONE_CHILDREN.get(name, []):
            emit(child, depth + 1)
        lines.append(f"{indent}}}")

    emit("Hips", 0)
    lines.append("MOTION")
    lines.append(f"Frames: {len(frames)}")
    lines.append(f"Frame Time: {1.0 / max(fps, 1.0):.10f}")
    for i, rotations in enumerate(frames):
        rx, ry, rz = root_positions[i]
        values = [rx, ry, rz, 0.0, 0.0, 0.0]
        for bone in BONES:
            if bone.parent is None:
                continue
            x, y, z = rotations[bone.name]
            values.extend([z, x, y])  # BVH 通道顺序 Z X Y
        lines.append(" ".join(f"{v:.6f}" for v in values))
    path.write_text("\n".join(lines), encoding="utf-8")


def resolve_asset(value: str) -> Path:
    """模型统一从 WhiteStage 目录寻找，不依赖当前工作目录。"""
    path = Path(value)
    if path.is_absolute():
        return path
    candidate = ROOT / path
    return candidate if candidate.exists() else path


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("video")
    parser.add_argument("--out", default="tools/out/motion")
    parser.add_argument("--people", type=int, default=2)
    parser.add_argument("--fps", type=float, default=24.0)
    parser.add_argument("--max-frames", type=int, default=0)
    parser.add_argument("--pose-model", default="models/pose_landmarker_full.task")
    parser.add_argument("--yolo", default="models/yolo11n.pt")
    args = parser.parse_args()

    import mediapipe as mp
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision
    from ultralytics import YOLO

    video_path = Path(args.video)
    if not video_path.exists():
        raise SystemExit(f"video not found: {video_path}")
    pose_path = resolve_asset(args.pose_model)
    if not pose_path.exists():
        raise SystemExit(
            f"pose model not found: {pose_path}\n"
            "发布包应在 models/pose_landmarker_full.task；源码环境请先下载模型。"
        )
    yolo_path = resolve_asset(args.yolo)
    if not yolo_path.exists():
        raise SystemExit(
            f"YOLO model not found: {yolo_path}\n"
            "发布包应在 models/yolo11n.pt；源码环境请先下载模型。"
        )
    # MediaPipe 在部分 Windows 环境无法读取中文路径，复制到 ASCII 临时目录
    tmp_dir = Path(tempfile.mkdtemp(prefix="ws_pose_"))
    ascii_pose = tmp_dir / "pose.task"
    shutil.copyfile(pose_path, ascii_pose)

    yolo_model = YOLO(str(yolo_path))
    base = python.BaseOptions(model_asset_path=str(ascii_pose))
    options = vision.PoseLandmarkerOptions(
        base_options=base,
        running_mode=vision.RunningMode.IMAGE,
        num_poses=1,
        min_pose_detection_confidence=0.25,
        min_pose_presence_confidence=0.25,
    )
    landmarker = vision.PoseLandmarker.create_from_options(options)

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise SystemExit("cannot open video")
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    step = max(1, round(src_fps / args.fps))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    expected = total // step if total > 0 else 0
    if args.max_frames:
        expected = min(expected or args.max_frames, args.max_frames)

    # 每个角色的 MediaPipe 世界点序列
    tracks: list[list[np.ndarray | None]] = [[] for _ in range(args.people)]
    root_positions: list[list[np.ndarray]] = [[] for _ in range(args.people)]
    last_boxes: list[tuple[float, float, float, float] | None] = [None] * args.people
    frame_index = 0
    processed = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if frame_index % step != 0:
            frame_index += 1
            continue
        frame_index += 1
        processed += 1
        if args.max_frames and processed > args.max_frames:
            break
        results = yolo_model(frame, verbose=False, classes=[0], conf=0.25, imgsz=640)[0]
        boxes = []
        if results.boxes is not None:
            for box, conf in zip(results.boxes.xyxy.cpu().numpy(), results.boxes.conf.cpu().numpy()):
                if float(conf) < 0.25:
                    continue
                x1, y1, x2, y2 = [float(v) for v in box]
                if x2 - x1 < 30 or y2 - y1 < 40:
                    continue
                boxes.append((x1, y1, x2, y2))
        boxes.sort(key=lambda b: (b[0] + b[2]) / 2.0)
        boxes = boxes[: args.people]

        assigned: list[tuple[float, float, float, float] | None] = [None] * args.people
        used = set()
        for track_index in range(args.people):
            previous = last_boxes[track_index]
            best = -1
            best_score = float("inf")
            for i, box in enumerate(boxes):
                if i in used:
                    continue
                cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
                if previous is None:
                    score = abs(cx - (track_index + 0.5) * frame.shape[1] / args.people)
                else:
                    pcx, pcy = (previous[0] + previous[2]) / 2, (previous[1] + previous[3]) / 2
                    score = math.hypot(cx - pcx, cy - pcy)
                if score < best_score:
                    best_score = score
                    best = i
            if best >= 0:
                assigned[track_index] = boxes[best]
                used.add(best)
        last_boxes = assigned

        for track_index, box in enumerate(assigned):
            if box is None:
                tracks[track_index].append(None)
                root_positions[track_index].append(np.zeros(3))
                continue
            x1, y1, x2, y2 = box
            pad_x = (x2 - x1) * 0.18
            pad_y = (y2 - y1) * 0.12
            cx1 = max(0, int(x1 - pad_x))
            cy1 = max(0, int(y1 - pad_y))
            cx2 = min(frame.shape[1], int(x2 + pad_x))
            cy2 = min(frame.shape[0], int(y2 + pad_y))
            crop = frame[cy1:cy2, cx1:cx2]
            if crop.size == 0:
                tracks[track_index].append(None)
                root_positions[track_index].append(np.zeros(3))
                continue
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(crop, cv2.COLOR_BGR2RGB))
            result = landmarker.detect(image)
            if not result.pose_world_landmarks:
                tracks[track_index].append(None)
                root_positions[track_index].append(np.zeros(3))
                continue
            world = [to_model_point(p) for p in result.pose_world_landmarks[0]]
            tracks[track_index].append(np.array(world))
            # 用髋中心作为根位置；换算到米，避免镜头裁切影响
            root = (world[L_HIP] + world[R_HIP]) * 0.5
            root_positions[track_index].append(root)
        if processed % 20 == 0:
            print(f"processed {processed}/{expected or '?'} frames", flush=True)
    cap.release()
    landmarker.close()
    shutil.rmtree(tmp_dir, ignore_errors=True)

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    for track_index in range(args.people):
        track = tracks[track_index]
        if not any(item is not None for item in track):
            print(f"person {track_index}: no pose, skipped")
            continue
        # 缺失帧用最近的有效帧补齐
        valid_indices = [i for i, item in enumerate(track) if item is not None]
        filled: list[np.ndarray] = []
        cursor = 0
        for i, item in enumerate(track):
            if item is not None:
                cursor = i
                filled.append(item)
            else:
                filled.append(track[valid_indices[min(range(len(valid_indices)), key=lambda k: abs(k - i))]] if valid_indices else np.zeros((33, 3)))
        points = np.stack(filled)  # (T,33,3)
        # 平滑，降低检测抖动
        if len(points) >= 9:
            points = savgol_filter(points, 9, 2, axis=0)
        roots = np.stack(root_positions[track_index])
        if len(roots) >= 9:
            roots = savgol_filter(roots, 9, 2, axis=0)
        else:
            roots = roots
        # 局部旋转
        frames: list[dict[str, np.ndarray]] = []
        for t in range(len(points)):
            world_q: dict[str, np.ndarray] = {}
            local_q: dict[str, np.ndarray] = {}
            rotations: dict[str, tuple[float, float, float]] = {}
            for bone in BONES:
                if bone.parent is None:
                    q = np.array([0.0, 0.0, 0.0, 1.0])
                    world_q[bone.name] = q
                    local_q[bone.name] = q
                    continue
                if bone.target:
                    parent_i, child_i = bone.target
                    direction = unit(points[t, child_i] - points[t, parent_i])
                else:
                    direction = bone.rest
                q_world = quat_from_dirs(bone.rest, direction)
                parent_q = world_q.get(bone.parent, np.array([0.0, 0.0, 0.0, 1.0]))
                q_local = qmul(qinv(parent_q), q_world)
                world_q[bone.name] = q_world
                local_q[bone.name] = q_local
                rotations[bone.name] = euler_deg(q_local)
            frames.append(rotations)
        # 根位移：x/y/z 米，限制异常跳变
        root_scaled = roots.copy()
        root_scaled[:, 1] = np.maximum(root_scaled[:, 1], 0.0)
        write_bvh(out_dir / f"{out_dir.name}_person{track_index}.bvh", frames, root_scaled, args.fps)
        print(f"wrote {out_dir / f'{out_dir.name}_person{track_index}.bvh'} ({len(frames)} frames)")


if __name__ == "__main__":
    main()
