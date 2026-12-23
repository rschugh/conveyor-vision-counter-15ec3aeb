import type { IpCameraConfig } from "./types";

/** Port most MJPEG network cameras serve their stream on. */
export const DEFAULT_IP_CAMERA_PORT = 8080;

export const DEFAULT_IP_CAMERA: IpCameraConfig = {
  host: "",
  port: DEFAULT_IP_CAMERA_PORT,
  path: "/video",
};

/** Common camera families and the port + path each one streams on. */
export const IP_CAMERA_PRESETS: {
  label: string;
  port: number;
  path: string;
}[] = [
  { label: "MJPEG camera · 8080", port: 8080, path: "/video" },
  { label: "MJPEG camera · 8081", port: 8081, path: "/video" },
  { label: "Axis camera", port: 80, path: "/axis-cgi/mjpg/video.cgi" },
  { label: "Still-image camera", port: 80, path: "/snapshot.jpg" },
];

const HOST_PATTERN = /^[a-zA-Z0-9._-]+$/;

export function isValidIpCamera(config: IpCameraConfig): boolean {
  const host = config.host.trim();
  return (
    HOST_PATTERN.test(host) &&
    Number.isInteger(config.port) &&
    config.port > 0 &&
    config.port <= 65535
  );
}

/** Same-origin picture URL — the app fetches the camera frame and hands it on. */
export function ipCameraFrameUrl(config: IpCameraConfig): string {
  const params = new URLSearchParams({
    host: config.host.trim(),
    port: String(config.port),
    path: normalizePath(config.path),
  });
  return `/api/ip-camera/frame?${params.toString()}`;
}

/** The address an operator would type into a browser, for display. */
export function ipCameraLabel(config: IpCameraConfig): string {
  const host = config.host.trim() || "camera address";
  return `http://${host}:${config.port}${normalizePath(config.path)}`;
}

function normalizePath(path: string): string {
  const trimmed = path.trim() || "/video";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

const STORAGE_KEY = "cv-ip-camera";

/** Settings survive a reload, so the floor does not retype the address. */
export function readStoredIpCamera(): IpCameraConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const value = parsed as Partial<IpCameraConfig>;
    const config: IpCameraConfig = {
      host: typeof value.host === "string" ? value.host : "",
      port:
        typeof value.port === "number" && Number.isFinite(value.port)
          ? value.port
          : DEFAULT_IP_CAMERA_PORT,
      path: typeof value.path === "string" ? value.path : "/video",
    };
    return config.host ? config : null;
  } catch {
    return null;
  }
}

export function writeStoredIpCamera(config: IpCameraConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Private browsing can refuse storage — the console still works this shift.
  }
}
