"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Plug, Radio, XCircle } from "lucide-react";
import {
  DEFAULT_IP_CAMERA_PORT,
  IP_CAMERA_PRESETS,
  ipCameraFrameUrl,
  ipCameraLabel,
  isValidIpCamera,
  readStoredIpCamera,
  writeStoredIpCamera,
} from "@/lib/ip-camera";
import { lineStore, useLineState } from "@/lib/store";
import { cn } from "@/lib/utils";

type TestStatus =
  | { kind: "idle" }
  | { kind: "testing" }
  | { kind: "ok"; ms: number; previewUrl: string }
  | { kind: "fail"; message: string };

/**
 * Network camera setup. The address and port live in the line store so the
 * console picks them up without a reload.
 */
export function IpCameraPanel() {
  const state = useLineState();
  const config = state.ipCamera;
  const [status, setStatus] = useState<TestStatus>({ kind: "idle" });
  const [portDraft, setPortDraft] = useState(String(config.port));
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    const stored = readStoredIpCamera();
    if (stored) {
      lineStore.setIpCamera(stored);
      setPortDraft(String(stored.port));
    }
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const apply = useCallback((partial: Partial<typeof config>): void => {
    lineStore.setIpCamera(partial);
    writeStoredIpCamera(lineStore.getSnapshot().ipCamera);
    setStatus({ kind: "idle" });
  }, []);

  function commitPort(raw: string): void {
    setPortDraft(raw);
    const parsed = Number.parseInt(raw, 10);
    if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
      apply({ port: parsed });
    }
  }

  const ready = isValidIpCamera(config);

  async function test(): Promise<void> {
    if (!ready) {
      setStatus({ kind: "fail", message: "Enter the camera's address first." });
      return;
    }
    setStatus({ kind: "testing" });
    const started = performance.now();
    try {
      const response = await fetch(
        ipCameraFrameUrl(lineStore.getSnapshot().ipCamera),
        { cache: "no-store" },
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setStatus({
          kind: "fail",
          message: body?.error ?? "The camera did not answer.",
        });
        return;
      }
      const blob = await response.blob();
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      const previewUrl = URL.createObjectURL(blob);
      previewRef.current = previewUrl;
      setStatus({
        kind: "ok",
        ms: Math.round(performance.now() - started),
        previewUrl,
      });
    } catch {
      setStatus({
        kind: "fail",
        message: "Could not reach that camera from this app.",
      });
    }
  }

  return (
    <section className="border border-hair bg-panel">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hair px-4 py-3">
        <h2 className="flex items-center gap-2 font-heading text-sm font-semibold text-ink">
          <Radio className="size-4 text-safety" aria-hidden />
          IP camera
        </h2>
        <span className="font-mono text-[0.6875rem] text-steel">
          default port {DEFAULT_IP_CAMERA_PORT}
        </span>
      </header>

      <div className="grid gap-4 px-4 py-4 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="ip-camera-host"
              className="font-heading text-xs font-semibold text-ink"
            >
              Camera address
            </label>
            <input
              id="ip-camera-host"
              value={config.host}
              onChange={(event) => apply({ host: event.target.value })}
              placeholder="192.168.1.64"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              className="min-h-11 border border-hair bg-panel-sunk/50 px-3 font-mono text-sm text-ink outline-none focus:border-safety focus:bg-panel"
            />
            <p className="text-xs leading-relaxed text-steel">
              The IP address or host name the camera has on your network.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ip-camera-port"
                className="font-heading text-xs font-semibold text-ink"
              >
                Port
              </label>
              <input
                id="ip-camera-port"
                value={portDraft}
                onChange={(event) => commitPort(event.target.value)}
                inputMode="numeric"
                autoComplete="off"
                className="min-h-11 border border-hair bg-panel-sunk/50 px-3 font-mono text-sm tabular text-ink outline-none focus:border-safety focus:bg-panel"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="ip-camera-path"
                className="font-heading text-xs font-semibold text-ink"
              >
                Stream path
              </label>
              <input
                id="ip-camera-path"
                value={config.path}
                onChange={(event) => apply({ path: event.target.value })}
                placeholder="/video"
                autoComplete="off"
                spellCheck={false}
                className="min-h-11 border border-hair bg-panel-sunk/50 px-3 font-mono text-sm text-ink outline-none focus:border-safety focus:bg-panel"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {IP_CAMERA_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setPortDraft(String(preset.port));
                  apply({ port: preset.port, path: preset.path });
                }}
                className={cn(
                  "min-h-11 border px-2.5 font-heading text-xs font-semibold transition-colors",
                  config.port === preset.port && config.path === preset.path
                    ? "border-safety bg-safety/10 text-ink"
                    : "border-hair bg-panel text-steel hover:bg-panel-sunk",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void test()}
              disabled={status.kind === "testing"}
              className="inline-flex min-h-11 items-center gap-1.5 bg-safety px-3 font-heading text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Plug className="size-3.5" aria-hidden />
              {status.kind === "testing" ? "Testing…" : "Test connection"}
            </button>
            <span className="font-mono text-[0.6875rem] break-all text-steel">
              {ipCameraLabel(config)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex min-h-40 items-center justify-center border border-hair bg-ink">
            {status.kind === "ok" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={status.previewUrl}
                alt="Last picture received from the IP camera"
                className="max-h-64 w-full object-contain"
              />
            ) : (
              <p className="px-4 py-8 text-center text-xs leading-relaxed text-white/70">
                {status.kind === "testing"
                  ? "Asking the camera for a picture…"
                  : "Test the connection to see a picture from the camera here."}
              </p>
            )}
          </div>

          {status.kind === "ok" ? (
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-ink">
              <CheckCircle2
                className="mt-0.5 size-3.5 shrink-0 text-[#2e8b57]"
                aria-hidden
              />
              <span>
                Picture received in {status.ms} ms. Press{" "}
                <span className="font-semibold">IP camera</span> on the console
                to count from this camera.
              </span>
            </p>
          ) : null}

          {status.kind === "fail" ? (
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-ink">
              <XCircle className="mt-0.5 size-3.5 shrink-0 text-safety" aria-hidden />
              <span>{status.message}</span>
            </p>
          ) : null}

          <p className="text-xs leading-relaxed text-steel">
            Frames come through this app, so the camera only has to be reachable
            from the computer running it — no extra viewer software needed.
          </p>
        </div>
      </div>
    </section>
  );
}
