import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt =
  "Conveyor Vision Counter — count, classify and segregate every item on a conveyor belt by SKU, lot and approval status";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#e8eae4",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Header band */}
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 44,
              height: 44,
              background: "#e85c22",
              border: "3px solid #1b1f1e",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{ width: 18, height: 18, background: "#1b1f1e" }} />
          </div>
          <div
            style={{
              fontSize: 22,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: "#5c6a66",
              fontWeight: 700,
            }}
          >
            Machine Vision Console
          </div>
        </div>

        {/* Title */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              fontSize: 92,
              lineHeight: 1,
              fontWeight: 700,
              color: "#1b1f1e",
              letterSpacing: -2,
            }}
          >
            Conveyor Vision
          </div>
          <div
            style={{
              fontSize: 92,
              lineHeight: 1,
              fontWeight: 700,
              color: "#0e7c86",
              letterSpacing: -2,
            }}
          >
            Counter
          </div>
          <div style={{ fontSize: 30, color: "#5c6a66", maxWidth: 940 }}>
            Count, classify and segregate belt items by SKU, lot and approval
            status — live from your camera.
          </div>
        </div>

        {/* Belt strip */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              height: 84,
              background: "#2b3338",
              border: "4px solid #3b454b",
              padding: "0 24px",
            }}
          >
            <div
              style={{
                width: 56,
                height: 40,
                background: "#4fd18b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#0f1a14",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              PASS
            </div>
            <div
              style={{
                width: 56,
                height: 40,
                background: "#f2a03c",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#1b1f1e",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              A
            </div>
            <div
              style={{
                width: 56,
                height: 40,
                background: "#3fd6e2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#0f1a14",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              B
            </div>
            <div
              style={{
                width: 56,
                height: 40,
                background: "#ff6a5c",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#1b1f1e",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              REJECT
            </div>
            <div style={{ flex: 1, height: 4, background: "#3b454b" }} />
            <div
              style={{
                fontSize: 24,
                color: "#f4f6f3",
                fontWeight: 700,
                letterSpacing: 1,
              }}
            >
              LOT · SKU · YIELD
            </div>
          </div>
          <div style={{ fontSize: 22, color: "#5c6a66" }}>
            On-device AI · no upload · works with any webcam
          </div>
        </div>
      </div>
    ),
    size,
  );
}
