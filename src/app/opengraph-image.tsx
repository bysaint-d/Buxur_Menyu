import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", background: "#f6ead8", color: "#2b1d12", padding: 72 }}>
      <div style={{ fontSize: 28, letterSpacing: 6 }}>BAKI</div>
      <div style={{ fontSize: 84, marginTop: 12 }}>BUXUR LOUNGE</div>
      <div style={{ fontSize: 28, marginTop: 16 }}>İzzəddin Həsənoğlu küçəsi 14</div>
    </div>,
  );
}
