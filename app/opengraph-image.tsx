import { ImageResponse } from "next/og";

// Social preview card (og:image / twitter:image) for every page.
export const alt = "Baby Pulmo: AI pediatric cough screening on WhatsApp";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #0b3d91 0%, #1565c0 60%, #2e7d32 100%)",
          color: "white"
        }}
      >
        <div style={{ fontSize: 88, fontWeight: 700 }}>Baby Pulmo</div>
        <div style={{ fontSize: 40, marginTop: 24, maxWidth: 950 }}>
          AI pediatric cough screening for rural Bangladesh, delivered over WhatsApp
        </div>
      </div>
    ),
    size
  );
}
