import { transfer, wrap, type Remote } from "comlink";
import { create } from "zustand";
import type { HandDetectorApi, PoseDetectorApi } from "@/types/landmarks";
import { hand, modelUrl, pose, type VisionModel } from "./assets";

export type Detectors = {
  hand: Remote<HandDetectorApi>;
  pose: Remote<PoseDetectorApi>;
};

type Startup =
  | { status: "idle" | "error" }
  | { status: "loading"; percent: number }
  | { status: "ready"; detectors: Detectors };

export const useDetectors = create<Startup>(() => ({ status: "idle" }));

export async function preloadLandmarker() {
  const { status } = useDetectors.getState();
  if (status === "loading" || status === "ready") return;
  useDetectors.setState({ status: "loading", percent: 0 }, true);
  const workers: Worker[] = [];
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new Error("Tracking startup timed out")),
    90_000,
  );
  let downloaded = 0;
  let percent = 0;

  async function openModel(model: VisionModel) {
    const response = await fetch(modelUrl(model), {
      signal: controller.signal,
    });
    if (!response.ok || !response.body)
      throw new Error(`${model.source}: HTTP ${response.status}`);
    return { model, reader: response.body.getReader() };
  }

  async function warm(
    detector: Detectors[keyof Detectors],
    { model, reader }: Awaited<ReturnType<typeof openModel>>,
  ) {
    const data = new Uint8Array(model.bytes);
    let offset = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      data.set(value, offset);
      offset += value.length;
      downloaded += value.length;
      const next = Math.floor((downloaded * 100) / (hand.bytes + pose.bytes));
      if (next !== percent && !controller.signal.aborted) {
        percent = next;
        useDetectors.setState({ status: "loading", percent }, true);
      }
    }
    if (offset !== data.length)
      throw new Error(`Incomplete model: ${model.source}`);
    await detector.warm(transfer(data, [data.buffer]));
  }

  try {
    // Wait only for headers. A blocked preload should fail before starting
    // workers that would have to be terminated while their scripts load.
    const [hands, poses] = await Promise.all([
      openModel(hand),
      openModel(pose),
    ]);
    const handWorker = new Worker(
      new URL("./detector-worker.ts", import.meta.url),
      { type: "module" },
    );
    workers.push(handWorker);
    const poseWorker = new Worker(
      new URL("./pose-worker.ts", import.meta.url),
      { type: "module" },
    );
    workers.push(poseWorker);
    for (const worker of workers) {
      worker.onerror = (event) => controller.abort(new Error(event.message));
    }
    const detectors = {
      hand: wrap<HandDetectorApi>(handWorker),
      pose: wrap<PoseDetectorApi>(poseWorker),
    };
    await Promise.race([
      Promise.all([warm(detectors.hand, hands), warm(detectors.pose, poses)]),
      new Promise<never>((_, reject) => {
        controller.signal.onabort = () => reject(controller.signal.reason);
      }),
    ]);
    performance.mark("handwave:detectors-ready");
    useDetectors.setState({ status: "ready", detectors }, true);
  } catch (error) {
    controller.abort();
    for (const worker of workers) worker.terminate();
    console.error("Could not load MediaPipe landmark detection", error);
    useDetectors.setState({ status: "error" }, true);
  } finally {
    clearTimeout(timeout);
    for (const worker of workers) worker.onerror = null;
  }
}
