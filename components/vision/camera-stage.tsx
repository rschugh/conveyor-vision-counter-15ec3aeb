"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ipCameraFrameUrl, isValidIpCamera, readStoredIpCamera } from "@/lib/ip-camera";
import {
  hasCameraPermission,
  listLocalCameras,
  pickDefaultLocalCamera,
  readStoredLocalCamera,
  writeStoredLocalCamera,
  type LocalCameraDevice,
} from "@/lib/local-camera";
import {
  Camera,
  CameraOff,
  Cpu,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { lineStore, useLineState } from "@/lib/store";
import { detectFrame, loadDetector, type VisionModel } from "@/lib/detector";
import { LineTracker } from "@/lib/tracker";
import { ConveyorSimulator, itemsToDetections, type SimItem } from "@/lib/simulator";
import { dominantColor, sampleBackground } from "@/lib/color";
import { computeSignature } from "@/lib/signature";
import {
  FRAME_H,
  FRAME_W,
  LANE_COLORS,
  OVERLAY,
  SAMPLE_H,
  SAMPLE_W,
  TICK_MS,
} from "@/lib/theme";
import {
  LANE_ORDER,
  type EnrichedDetection,
  type FeedSource,
  type LaneId,
  type Sku,
  type TrackSnapshot,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { Dot } from "./ui";

const MONO = 'ui-monospace, "IBM Plex Mono", monospace';
const SANS = '"IBM Plex Sans", ui-sans-serif, sans-serif';

function drawBelt(
  ctx: CanvasRenderingContext2D,
  items: SimItem[],
  phase: number,
): void {
  ctx.fillStyle = OVERLAY.belt;
  ctx.fillRect(0, 0, FRAME_W, FRAME_H);

  const gradient = ctx.createLinearGradient(0, 0, FRAME_W, 0);
  gradient.addColorStop(0, "rgba(0,0,0,0.45)");
  gradient.addColorStop(0.5, "rgba(255,255,255,0.03)");
  gradient.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FRAME_W, FRAME_H);

  const step = 56;
  const offset = (phase * 0.22) % step;
  ctx.strokeStyle = OVERLAY.tread;
  ctx.lineWidth = 3;
  for (let x = -FRAME_H; x < FRAME_W + FRAME_H; x += step) {
    const sx = x + offset;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx - FRAME_H * 0.18, FRAME_H);
    ctx.stroke();
  }

  ctx.strokeStyle = OVERLAY.beltEdge;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, FRAME_W - 6, FRAME_H - 6);

  for (const item of items) {
    const cx = item.x + item.w / 2;
    const cy = item.y + item.h / 2;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = item.renderHex ?? item.colorHex;
    ctx.beginPath();
    ctx.roundRect(item.x, item.y, item.w, item.h, 10);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(item.x, item.y, item.w, item.h, 10);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = `600 11px ${MONO}`;
    ctx.textAlign = "center";
    ctx.fillText(item.skuId, cx, cy + 4);
    ctx.textAlign = "left";
  }
}

function drawStandby(ctx: CanvasRenderingContext2D, label: string): void {
  ctx.fillStyle = OVERLAY.belt;
  ctx.fillRect(0, 0, FRAME_W, FRAME_H);
  ctx.strokeStyle = OVERLAY.beltEdge;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, FRAME_W - 6, FRAME_H - 6);
  ctx.fillStyle = "rgba(244,246,243,0.55)";
  ctx.font = `600 15px ${MONO}`;
  ctx.textAlign = "center";
  ctx.fillText(label, FRAME_W / 2, FRAME_H / 2);
  ctx.textAlign = "left";
}

/** Paints one still picture from a network camera, letterboxed in the frame. */
function drawIpFrame(ctx: CanvasRenderingContext2D, img: HTMLImageElement): void {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = "#0d1114";
  ctx.fillRect(0, 0, width, height);
  const sourceW = img.naturalWidth || width;
  const sourceH = img.naturalHeight || height;
  const scale = Math.min(width / sourceW, height / sourceH);
  const drawW = sourceW * scale;
  const drawH = sourceH * scale;
  ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
}

function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement | null,
): void {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    drawStandby(ctx, "WAITING FOR VIDEO SIGNAL");
    return;
  }
  const scale = Math.max(FRAME_W / video.videoWidth, FRAME_H / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  ctx.drawImage(video, (FRAME_W - w) / 2, (FRAME_H - h) / 2, w, h);
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  tracks: TrackSnapshot[],
  lineY: number,
  byLane: Record<LaneId, number>,
): void {
  const stripH = 52;
  const stripY = FRAME_H - stripH;
  const cellW = FRAME_W / LANE_ORDER.length;
  LANE_ORDER.forEach((lane, index) => {
    const x = index * cellW;
    ctx.fillStyle = "rgba(10,14,14,0.5)";
    ctx.fillRect(x, stripY, cellW, stripH);
    ctx.strokeStyle = LANE_COLORS[lane];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 1, stripY);
    ctx.lineTo(x + 1, FRAME_H);
    ctx.stroke();
    ctx.fillStyle = LANE_COLORS[lane];
    ctx.font = `600 14px ${MONO}`;
    ctx.fillText(`LANE ${lane}`, x + 14, stripY + 22);
    ctx.fillStyle = "rgba(244,246,243,0.82)";
    ctx.font = `500 12px ${MONO}`;
    ctx.fillText(`${byLane[lane] ?? 0} routed`, x + 14, stripY + 40);
  });

  const linePx = FRAME_H * lineY;
  ctx.save();
  ctx.strokeStyle = OVERLAY.line;
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.moveTo(0, linePx);
  ctx.lineTo(FRAME_W, linePx);
  ctx.stroke();
  ctx.restore();

  const label = "COUNT LINE";
  ctx.font = `600 12px ${MONO}`;
  const labelW = ctx.measureText(label).width;
  ctx.fillStyle = OVERLAY.line;
  ctx.fillRect(12, linePx - 24, labelW + 22, 20);
  ctx.fillStyle = "#1b1f1e";
  ctx.fillText(label, 23, linePx - 9);

  for (const track of tracks) {
    const color =
      track.approval === "rejected"
        ? OVERLAY.reject
        : track.approval === "approved"
          ? OVERLAY.approved
          : track.counted
            ? OVERLAY.counted
            : OVERLAY.tracking;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(track.x, track.y, track.w, track.h);

    const tick = 12;
    ctx.lineWidth = 3;
    const corners: Array<[number, number, number, number]> = [
      [track.x, track.y, 1, 1],
      [track.x + track.w, track.y, -1, 1],
      [track.x, track.y + track.h, 1, -1],
      [track.x + track.w, track.y + track.h, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * tick);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * tick, cy);
      ctx.stroke();
    }

    const primary = track.skuId
      ? `${track.skuId} · ${track.lot ?? "—"}`
      : `UNCLASSIFIED · ${track.class}`;
    const verdict =
      track.approval === "rejected"
        ? "REJECT"
        : track.approval === "approved"
          ? "PASS"
          : "UNVERIFIED";
    const secondary =
      track.similarity !== null
        ? `${track.colorName} · ${verdict} ${Math.round(track.similarity * 100)}%`
        : `${track.colorName} · ${Math.round(track.score * 100)}%`;

    ctx.font = `600 14px ${MONO}`;
    const w1 = ctx.measureText(primary).width;
    ctx.font = `500 11px ${SANS}`;
    const w2 = ctx.measureText(secondary).width;
    const headW = Math.max(w1, w2) + 44;
    const headY = Math.max(2, track.y - 36);

    ctx.fillStyle = OVERLAY.shade;
    ctx.fillRect(track.x, headY, headW, 34);
    ctx.fillStyle = color;
    ctx.fillRect(track.x, headY, 4, 34);
    ctx.fillStyle = track.colorHex;
    ctx.fillRect(track.x + 12, headY + 11, 13, 13);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(track.x + 12, headY + 11, 13, 13);

    ctx.fillStyle = color;
    ctx.font = `600 14px ${MONO}`;
    ctx.fillText(primary, track.x + 32, headY + 15);
    ctx.fillStyle = "rgba(244,246,243,0.7)";
    ctx.font = `500 11px ${SANS}`;
    ctx.fillText(secondary, track.x + 32, headY + 29);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(track.x + track.w / 2, track.y + track.h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function CameraStage() {
  const state = useLineState();
  const feedRef = useRef<HTMLCanvasElement | null>(null);
  const sampleRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ipImgRef = useRef<HTMLImageElement | null>(null);
  const ipPollRef = useRef<number | null>(null);

  // A camera address saved in the Admin desk survives a page reload.
  useEffect(() => {
    const stored = readStoredIpCamera();
    if (stored) lineStore.setIpCamera(stored);
  }, []);

  // Leaving the network camera stops its polling loop.
  useEffect(() => {
    if (state.source === "ip") return;
    if (ipPollRef.current !== null) {
      window.clearInterval(ipPollRef.current);
      ipPollRef.current = null;
    }
  }, [state.source]);

  useEffect(
    () => () => {
      if (ipPollRef.current !== null) {
        window.clearInterval(ipPollRef.current);
        ipPollRef.current = null;
      }
    },
    [],
  );

  const trackerRef = useRef<LineTracker | null>(null);
  const simRef = useRef<ConveyorSimulator | null>(null);
  const modelRef = useRef<VisionModel | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const beltPhaseRef = useRef(0);
  const lastTsRef = useRef(0);
  const fpsRef = useRef({ frames: 0, last: 0, value: 0 });

  const runningRef = useRef(state.running);
  const sourceRef = useRef<FeedSource>(state.source);
  const catalogRef = useRef<Sku[]>(state.catalog);
  const lineYRef = useRef(state.lineY);
  const laneCountsRef = useRef(state.totals.byLane);
  const thresholdRef = useRef(state.approvalThreshold);

  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<LocalCameraDevice[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const deviceIdRef = useRef("");

  useEffect(() => {
    deviceIdRef.current = deviceId;
  }, [deviceId]);

  useEffect(() => {
    runningRef.current = state.running;
  }, [state.running]);

  useEffect(() => {
    sourceRef.current = state.source;
  }, [state.source]);

  useEffect(() => {
    catalogRef.current = state.catalog;
    simRef.current?.setCatalog(state.catalog);
  }, [state.catalog]);

  useEffect(() => {
    lineYRef.current = state.lineY;
  }, [state.lineY]);

  useEffect(() => {
    laneCountsRef.current = state.totals.byLane;
  }, [state.totals]);

  useEffect(() => {
    thresholdRef.current = state.approvalThreshold;
  }, [state.approvalThreshold]);

  useEffect(() => {
    trackerRef.current = new LineTracker();
    simRef.current = new ConveyorSimulator(catalogRef.current);
    lineStore.setSource("simulated");
    lineStore.setRunning(true);

    const offscreen = document.createElement("canvas");
    offscreen.width = SAMPLE_W;
    offscreen.height = SAMPLE_H;
    sampleRef.current = offscreen;

    const initialFeed = feedRef.current?.getContext("2d");
    if (initialFeed) {
      drawBelt(initialFeed, [], 0);
      drawOverlay(initialFeed, [], lineYRef.current, laneCountsRef.current);
    }

    const tick = async (): Promise<void> => {
      const feed = feedRef.current;
      const sample = sampleRef.current;
      const tracker = trackerRef.current;
      const sim = simRef.current;

      if (runningRef.current && !document.hidden && feed && sample && tracker && sim) {
        const feedCtx = feed.getContext("2d");
        const sampleCtx = sample.getContext("2d");

        if (feedCtx && sampleCtx) {
          const now = performance.now();
          const dt = lastTsRef.current
            ? Math.min(200, now - lastTsRef.current)
            : TICK_MS;
          lastTsRef.current = now;

          fpsRef.current.frames += 1;
          if (now - fpsRef.current.last >= 500) {
            fpsRef.current.value = Math.round(
              (fpsRef.current.frames * 1000) / (now - fpsRef.current.last),
            );
            fpsRef.current.frames = 0;
            fpsRef.current.last = now;
          }

          const source = sourceRef.current;
          let items: SimItem[] = [];

          if (source === "simulated") {
            beltPhaseRef.current += dt;
            items = sim.step(dt, FRAME_W, FRAME_H);
            drawBelt(feedCtx, items, beltPhaseRef.current);
          } else {
            if (source === "ip" && ipImgRef.current) {
              drawIpFrame(feedCtx, ipImgRef.current);
            } else {
              drawVideoFrame(feedCtx, videoRef.current);
            }
          }

          let enriched: EnrichedDetection[] = [];
          if (source !== "simulated" && modelRef.current) {
            try {
              const detections = await detectFrame(modelRef.current, feed, 0.4);
              sampleCtx.drawImage(feed, 0, 0, SAMPLE_W, SAMPLE_H);
              const image = sampleCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
              const background = sampleBackground(image);
              const scale = SAMPLE_W / FRAME_W;
              enriched = detections.map((detection) => {
                const region = {
                  x: detection.bbox[0] * scale,
                  y: detection.bbox[1] * scale,
                  w: detection.bbox[2] * scale,
                  h: detection.bbox[3] * scale,
                };
                const match = dominantColor(
                  image,
                  [region.x, region.y, region.w, region.h],
                  background,
                );
                return {
                  ...detection,
                  colorHex: match.hex,
                  colorName: match.name,
                  signature: computeSignature(image, region, background),
                };
              });
            } catch {
              enriched = [];
            }
          } else if (source === "simulated") {
            enriched = itemsToDetections(items);
          }

          const result = tracker.update(
            enriched,
            FRAME_H,
            lineYRef.current,
            catalogRef.current,
            thresholdRef.current,
          );

          drawOverlay(feedCtx, result.tracks, lineYRef.current, laneCountsRef.current);
          lineStore.publishTracks(result.tracks, fpsRef.current.value);
          lineStore.recordEvents(result.events);
        }
      }

      timerRef.current = window.setTimeout(() => {
        void tick();
      }, TICK_MS);
    };

    timerRef.current = window.setTimeout(() => {
      void tick();
    }, 60);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const prepareModel = useCallback(async (): Promise<boolean> => {
    if (modelRef.current) return true;
    lineStore.setModelStatus("loading", "loading COCO-SSD lite");
    try {
      modelRef.current = await loadDetector();
      lineStore.setModelStatus("ready", "on-device · lite MobileNet v2");
      return true;
    } catch {
      modelRef.current = null;
      lineStore.setModelStatus("error", "model unavailable");
      return false;
    }
  }, []);

  /** Finds every camera the machine offers and keeps the picker current. */
  const refreshDevices = useCallback(async (): Promise<LocalCameraDevice[]> => {
    const found = await listLocalCameras();
    setDevices(found);
    setDeviceId((current) => {
      if (current && found.some((device) => device.deviceId === current)) {
        return current;
      }
      const stored = readStoredLocalCamera();
      if (stored && found.some((device) => device.deviceId === stored)) {
        return stored;
      }
      return pickDefaultLocalCamera(found)?.deviceId ?? "";
    });
    return found;
  }, []);

  /** Switches the console to a network camera and keeps asking it for frames. */
  const startIpCamera = useCallback((): void => {
    const config = lineStore.getSnapshot().ipCamera;
    if (!isValidIpCamera(config)) {
      lineStore.setCamera("unavailable");
      return;
    }

    const img = ipImgRef.current;
    if (!img) {
      lineStore.setCamera("unavailable");
      return;
    }

    // Release the local webcam before switching source.
    const video = videoRef.current;
    const stream = video?.srcObject;
    if (video && stream instanceof MediaStream) {
      for (const track of stream.getTracks()) track.stop();
      video.srcObject = null;
    }

    if (ipPollRef.current !== null) window.clearInterval(ipPollRef.current);
    lineStore.setCamera("starting");
    void prepareModel();

    const pull = (): void => {
      const current = lineStore.getSnapshot().ipCamera;
      if (!isValidIpCamera(current)) return;
      img.src = `${ipCameraFrameUrl(current)}&t=${Date.now()}`;
    };

    img.onload = () => {
      lineStore.setCamera("live");
      lineStore.setSource("ip");
    };
    img.onerror = () => {
      lineStore.setCamera("unavailable");
    };

    pull();
    ipPollRef.current = window.setInterval(pull, 260);
  }, [prepareModel]);

  const startCamera = useCallback(
    async (preferredId?: string): Promise<void> => {
      setBusy(true);
      lineStore.setCamera("starting");

      const size = { width: { ideal: 1280 }, height: { ideal: 720 } };
      const wanted = preferredId ?? deviceIdRef.current;

      const open = (deviceIdToUse?: string): Promise<MediaStream> =>
        navigator.mediaDevices.getUserMedia({
          video: deviceIdToUse
            ? { deviceId: { exact: deviceIdToUse }, ...size }
            : { facingMode: "environment", ...size },
          audio: false,
        });

      let stream: MediaStream;
      try {
        // The chosen camera first, then whatever the machine offers by default.
        stream = await open(wanted || undefined).catch(() => open());
      } catch {
        lineStore.setCamera("denied");
        lineStore.setSource("simulated");
        setBusy(false);
        return;
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      lineStore.setCamera("live");

      // Access is granted now, so the browser finally names every camera.
      const found = await refreshDevices();
      if (!wanted) {
        const auto = pickDefaultLocalCamera(found);
        if (auto) setDeviceId(auto.deviceId);
      }

      const ready = await prepareModel();
      trackerRef.current?.reset();
      simRef.current?.reset();
      lineStore.setSource(ready ? "camera" : "simulated");
      lineStore.setRunning(true);
      setBusy(false);
    },
    [prepareModel, refreshDevices],
  );

  // Cameras are detected as soon as the page opens, and a camera that was
  // already allowed starts by itself instead of waiting for a button.
  useEffect(() => {
    let cancelled = false;

    const detect = async (): Promise<void> => {
      const found = await refreshDevices();
      if (cancelled || found.length === 0) return;
      if (!(await hasCameraPermission())) return;
      if (cancelled) return;
      const snapshot = lineStore.getSnapshot();
      if (snapshot.camera === "live" || snapshot.source !== "simulated") return;
      void startCamera();
    };

    void detect();

    const media = typeof navigator === "undefined" ? undefined : navigator.mediaDevices;
    const onDeviceChange = (): void => void refreshDevices();
    media?.addEventListener?.("devicechange", onDeviceChange);
    return () => {
      cancelled = true;
      media?.removeEventListener?.("devicechange", onDeviceChange);
    };
  }, [refreshDevices, startCamera]);

  const useSimulatedFeed = useCallback((): void => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    lineStore.setCamera("idle");
    trackerRef.current?.reset();
    simRef.current?.reset();
    lineStore.setSource("simulated");
    lineStore.setRunning(true);
  }, []);

  const activeDevice = devices.find((device) => device.deviceId === deviceId);
  const activeLabel = activeDevice
    ? activeDevice.label.length > 22
      ? `${activeDevice.label.slice(0, 21)}…`
      : activeDevice.label
    : "Local camera";

  const sourceLabel =
    state.source === "camera"
      ? activeLabel
      : state.source === "ip"
        ? "IP camera"
        : "Simulated feed";

  const modelLabel =
    state.modelStatus === "ready"
      ? "Model ready"
      : state.modelStatus === "loading"
        ? "Model loading"
        : state.modelStatus === "error"
          ? "Model offline"
          : "Model idle";

  const showCameraPrompt = state.source === "simulated";

  return (
    <section className="flex min-h-0 flex-col border border-hair bg-panel">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hair/80 bg-panel-sunk/40 px-3 py-2">
        <div className="flex items-center gap-2">
          <h2 className="font-heading text-[0.95rem] font-semibold tracking-tight text-ink">
            Line 4 · Inspection camera
          </h2>
          <span className="inline-flex items-center gap-1.5 border border-hair bg-panel px-1.5 py-0.5 font-mono text-[0.6875rem] leading-none text-steel">
            <Dot
              color={state.source !== "simulated" ? "#2e8b57" : "#c8860d"}
              pulse={state.running}
            />
            {sourceLabel}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[0.6875rem] text-steel">
          <span className="inline-flex items-center gap-1">
            <Cpu className="size-3" aria-hidden />
            {modelLabel}
          </span>
          <span aria-hidden className="text-hair">
            /
          </span>
          <span className="tabular">{state.fps} fps</span>
        </div>
      </header>

      {showCameraPrompt ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-hair/80 bg-safety/10 px-3 py-2">
          <CameraOff className="size-4 shrink-0 text-safety" aria-hidden />
          <p className="text-xs leading-snug text-ink">
            <span className="font-heading font-semibold">
              {state.camera === "denied"
                ? "Camera blocked — simulated belt running."
                : state.camera === "unavailable"
                  ? "Camera not reachable — simulated belt running."
                  : "Simulated belt running."}
            </span>{" "}
            <span className="text-steel">
              {state.camera === "denied"
                ? "Allow camera access in the browser and retry, or keep working on the simulated line."
                : state.camera === "unavailable"
                  ? "Check the camera address and port in the Admin desk, then press IP camera again."
                  : "Start the local camera or an IP camera to count real items. Detection runs on this device — no video leaves the browser."}
            </span>
          </p>
          <button
            type="button"
            onClick={() => void startCamera()}
            disabled={busy}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 bg-safety px-3 py-1.5 font-heading text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Camera className="size-3.5" aria-hidden />
            {busy ? "Starting…" : "Local camera"}
          </button>
          {isValidIpCamera(state.ipCamera) ? (
            <button
              type="button"
              onClick={startIpCamera}
              className="inline-flex shrink-0 items-center gap-1.5 border border-hair bg-panel px-3 py-1.5 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk"
            >
              <Radio className="size-3.5" aria-hidden />
              IP camera
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="relative bg-ink">
        <canvas
          ref={feedRef}
          id="cv-feed"
          width={FRAME_W}
          height={FRAME_H}
          role="img"
          aria-label="Conveyor belt video feed with object detection overlay"
          className="block h-auto w-full"
        />
        {!state.running ? (
          <div className="absolute inset-x-0 top-0 flex justify-center bg-ink/70 py-1">
            <span className="font-mono text-[0.6875rem] tracking-widest text-white/80">
              PAUSED
            </span>
          </div>
        ) : null}

        <video
          ref={videoRef}
          muted
          playsInline
          aria-hidden
          className="pointer-events-none absolute size-px opacity-0"
        />
        <img
          ref={ipImgRef}
          alt=""
          aria-hidden
          className="pointer-events-none absolute size-px opacity-0"
        />
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-hair/80 bg-panel-sunk/40 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => lineStore.setRunning(!state.running)}
            className="inline-flex items-center gap-1.5 border border-hair bg-panel px-2.5 py-1.5 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk"
          >
            {state.running ? (
              <Pause className="size-3.5" aria-hidden />
            ) : (
              <Play className="size-3.5" aria-hidden />
            )}
            {state.running ? "Pause line" : "Resume line"}
          </button>

          {state.source !== "simulated" ? (
            <button
              type="button"
              onClick={useSimulatedFeed}
              className="inline-flex items-center gap-1.5 border border-hair bg-panel px-2.5 py-1.5 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk"
            >
              <CameraOff className="size-3.5" aria-hidden />
              Simulated feed
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startCamera()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 border border-hair bg-panel px-2.5 py-1.5 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk disabled:opacity-50"
            >
              <Camera className="size-3.5" aria-hidden />
              {busy ? "Starting…" : "Local camera"}
            </button>
          )}

          {devices.length > 1 ? (
            <label className="inline-flex items-center gap-1.5">
              <span className="sr-only">Choose local camera</span>
              <select
                value={deviceId}
                onChange={(event) => {
                  const next = event.target.value;
                  setDeviceId(next);
                  writeStoredLocalCamera(next);
                  void startCamera(next);
                }}
                className="min-h-9 max-w-52 border border-hair bg-panel px-2 py-1.5 font-heading text-xs font-semibold text-ink"
              >
                {devices.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {state.source !== "ip" ? (
            <button
              type="button"
              onClick={startIpCamera}
              className="inline-flex items-center gap-1.5 border border-hair bg-panel px-2.5 py-1.5 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk"
            >
              <Radio className="size-3.5" aria-hidden />
              IP camera
            </button>
          ) : null}

          {state.modelStatus !== "ready" && state.modelStatus !== "loading" ? (
            <button
              type="button"
              onClick={() => void prepareModel()}
              className="inline-flex items-center gap-1.5 border border-hair bg-panel px-2.5 py-1.5 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk"
            >
              <Cpu className="size-3.5" aria-hidden />
              Load model
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => lineStore.resetCounts()}
            className="inline-flex items-center gap-1.5 border border-hair bg-panel px-2.5 py-1.5 font-heading text-xs font-semibold text-ink transition-colors hover:bg-panel-sunk"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Reset counts
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="count-line"
            className="label-caps inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden />
            Count line
          </label>
          <input
            id="count-line"
            type="range"
            min={25}
            max={92}
            value={Math.round(state.lineY * 100)}
            onChange={(event) => lineStore.setLineY(Number(event.target.value) / 100)}
            className="line-slider w-32"
          />
          <span className="w-9 font-mono text-[0.6875rem] tabular text-steel">
            {Math.round(state.lineY * 100)}%
          </span>
        </div>
      </footer>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-hair/80 px-3 py-2 text-[0.6875rem] text-steel">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 border" style={{ borderColor: OVERLAY.tracking }} />
          Tracking
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 border" style={{ borderColor: OVERLAY.counted }} />
          Counted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 border" style={{ borderColor: OVERLAY.approved }} />
          Approved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 border" style={{ borderColor: OVERLAY.reject }} />
          Rejected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={cn("h-0 w-4 border-t-2 border-dashed")}
            style={{ borderColor: OVERLAY.line }}
          />
          Count line
        </span>
        <span className="ml-auto font-mono">{state.modelNote || "local inference"}</span>
      </div>
    </section>
  );
}