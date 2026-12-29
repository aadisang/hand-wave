import {
  DrawingUtils,
  HandLandmarker,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";
import type { HandFrame } from "@/types/landmarks";

const hand = {
  point: "rgba(16, 185, 129, 0.95)",
  line: "rgba(255, 255, 255, 0.85)",
};
const pose = {
  point: "rgba(96, 165, 250, 0.85)",
  line: "rgba(147, 197, 253, 0.55)",
};

/** Draws the landmarks at the video resolution. Without a frame, clears the canvas. */
export function paint(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  frame: HandFrame | null,
) {
  const ctx = canvas.getContext("2d")!;
  const { videoWidth: width, videoHeight: height } = video;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  ctx.clearRect(0, 0, width, height);
  if (!frame) return;

  const pen = new DrawingUtils(ctx);
  const lineWidth = Math.max(2, width / 320);
  const radius = Math.max(3, width / 240);

  for (const body of frame.poseLandmarks) {
    pen.drawConnectors(body, PoseLandmarker.POSE_CONNECTIONS, {
      color: pose.line,
      lineWidth,
    });
    pen.drawLandmarks(body, { color: pose.point, radius: radius * 0.75 });
  }
  for (const points of [
    ...frame.rightHandLandmarks,
    ...frame.leftHandLandmarks,
  ]) {
    pen.drawConnectors(points, HandLandmarker.HAND_CONNECTIONS, {
      color: hand.line,
      lineWidth,
    });
    pen.drawLandmarks(points, { color: hand.point, radius });
  }
}
