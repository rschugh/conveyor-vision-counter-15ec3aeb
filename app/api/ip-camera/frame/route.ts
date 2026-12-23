import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/** Cap on how much of a stream we read while hunting for one complete frame. */
const MAX_BYTES = 4 * 1024 * 1024;
const TIMEOUT_MS = 7000;
const HOST_PATTERN = /^[a-zA-Z0-9._-]+$/;

function parseTarget(url: URL): { target: string } | { error: string } {
  const host = (url.searchParams.get("host") ?? "").trim();
  const portRaw = (url.searchParams.get("port") ?? "").trim();
  const pathRaw = (url.searchParams.get("path") ?? "/video").trim();

  if (!host) return { error: "Enter the camera's address first." };
  if (!HOST_PATTERN.test(host)) {
    return { error: "That camera address does not look right." };
  }
  const port = Number.parseInt(portRaw, 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { error: "Enter a port between 1 and 65535." };
  }
  const path = pathRaw.startsWith("/") ? pathRaw : `/${pathRaw}`;
  return { target: `http://${host}:${port}${path || "/video"}` };
}

/** Pulls the first complete JPEG out of a multipart MJPEG stream. */
function extractJpeg(buffer: Uint8Array): Uint8Array | null {
  let start = -1;
  for (let i = 0; i + 1 < buffer.length; i += 1) {
    if (buffer[i] === 0xff && buffer[i + 1] === 0xd8) {
      start = i;
      break;
    }
  }
  if (start === -1) return null;

  for (let i = buffer.length - 2; i > start; i -= 1) {
    if (buffer[i] === 0xff && buffer[i + 1] === 0xd9) {
      return buffer.subarray(start, i + 2);
    }
  }
  return null;
}

function jpegResponse(bytes: Uint8Array): Response {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return new Response(copy, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

/**
 * Relays one still picture from a network camera. The browser cannot read pixels
 * from a camera on another host, so the frame comes through the app instead.
 */
export async function GET(request: NextRequest): Promise<Response> {
  const parsed = parseTarget(new URL(request.url));
  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(parsed.target, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "multipart/x-mixed-replace, image/jpeg, */*" },
    });

    if (!upstream.ok) {
      controller.abort();
      return Response.json(
        { error: `The camera answered with ${upstream.status}.` },
        { status: 502 },
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    if (contentType.toLowerCase().startsWith("image/")) {
      const bytes = new Uint8Array(await upstream.arrayBuffer());
      controller.abort();
      if (bytes.length === 0) {
        return Response.json(
          { error: "The camera sent an empty picture." },
          { status: 502 },
        );
      }
      return jpegResponse(bytes);
    }

    const reader = upstream.body?.getReader();
    if (!reader) {
      controller.abort();
      return Response.json(
        { error: "The camera did not send a picture." },
        { status: 502 },
      );
    }

    let buffer = new Uint8Array(0);
    let frame: Uint8Array | null = null;
    while (buffer.length < MAX_BYTES) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (!chunk.value || chunk.value.length === 0) continue;
      const next = new Uint8Array(buffer.length + chunk.value.length);
      next.set(buffer);
      next.set(chunk.value, buffer.length);
      buffer = next;
      frame = extractJpeg(buffer);
      if (frame) break;
    }

    void reader.cancel().catch(() => undefined);
    controller.abort();

    if (!frame) {
      return Response.json(
        { error: "The camera did not send a complete picture." },
        { status: 502 },
      );
    }
    return jpegResponse(frame);
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return Response.json(
      {
        error: timedOut
          ? "The camera did not answer in time."
          : "Could not reach that camera from this app.",
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}
