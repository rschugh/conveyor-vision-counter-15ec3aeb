/**
 * Local camera discovery.
 *
 * The browser only reveals camera names once the operator has granted access,
 * so the console asks for a stream first and refreshes this list afterwards.
 */

export interface LocalCameraDevice {
  deviceId: string;
  label: string;
}

const STORAGE_KEY = "cv-local-camera";

/** Every camera the browser can currently see. */
export async function listLocalCameras(): Promise<LocalCameraDevice[]> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === "videoinput")
      .map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label.trim() || `Camera ${index + 1}`,
      }));
  } catch {
    return [];
  }
}

/** True when camera access was already granted on this browser. */
export async function hasCameraPermission(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return false;
  try {
    const status = await navigator.permissions.query({
      name: "camera" as PermissionName,
    });
    return status.state === "granted";
  } catch {
    return false;
  }
}

/** Prefers a mounted belt camera over a built-in laptop or phone lens. */
export function pickDefaultLocalCamera(
  devices: LocalCameraDevice[],
): LocalCameraDevice | null {
  if (devices.length === 0) return null;
  const mounted = devices.find((device) =>
    /back|rear|environment|usb|external|logitech|conferenc|hd camera|line|belt/i.test(
      device.label,
    ),
  );
  return mounted ?? devices[0];
}

/** The camera an operator picked last shift, kept across reloads. */
export function readStoredLocalCamera(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function writeStoredLocalCamera(deviceId: string): void {
  if (typeof window === "undefined") return;
  try {
    if (deviceId) window.localStorage.setItem(STORAGE_KEY, deviceId);
  } catch {
    // Private browsing can refuse storage — the console still works this shift.
  }
}
