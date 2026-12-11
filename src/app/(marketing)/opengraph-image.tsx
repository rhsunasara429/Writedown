import { ImageResponse } from "next/og"

export const alt = "Writedown — Build your own AI agents for academic tasks"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#f5f5f5",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "4rem",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "#0c0a09",
          boxSizing: "border-box",
        }}
      >
        {/* Logo mark - on-dark W with gradient-sky dot on a surface-dark tile */}
        <div
          style={{
            width: "120px",
            height: "120px",
            borderRadius: "24px",
            background: "#0c0a09",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "2rem",
            position: "relative",
          }}
        >
          <svg
            viewBox="0 0 40 40"
            width="64"
            height="64"
            style={{ display: "block" }}
          >
            <path
              d="M9 13.5 14.3 27l5.7-10 5.7 10L31 13.5"
              stroke="#f5f5f5"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx="31" cy="10" r="2.2" fill="#a8c8e8" />
          </svg>
        </div>

        {/* Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            marginBottom: "2.5rem",
            maxWidth: "800px",
            lineHeight: "1.1",
          }}
        >
          <div style={{ fontSize: "56px", fontWeight: 300, marginBottom: "0.2em" }}>
            Build your own
          </div>
          <div
            style={{
              fontSize: "56px",
              fontWeight: 300,
              color: "#777169",
              marginBottom: "0.2em",
            }}
          >
            AI agents.
          </div>
          <div style={{ fontSize: "56px", fontWeight: 300 }}>Academic work, handled.</div>
        </div>

        {/* Skill chips */}
        <div
          style={{
            display: "flex",
            gap: "1rem",
            marginBottom: "2.5rem",
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          <Chip
            label="PPT Builder"
            color="#0c0a09"
            bg="#f0efed"
            borderColor="#d6d3d1"
          />
          <Chip
            label="Report Builder"
            color="#0c0a09"
            bg="#f0efed"
            borderColor="#d6d3d1"
          />
          <Chip
            label="Study Assistant"
            color="#0c0a09"
            bg="#f0efed"
            borderColor="#d6d3d1"
          />
          <Chip
            label="Research Assistant"
            color="#0c0a09"
            bg="#f0efed"
            borderColor="#d6d3d1"
          />
        </div>

        {/* Wordmark */}
        <div
          style={{
            fontSize: "24px",
            fontWeight: 600,
            letterSpacing: "-0.03em",
            color: "#0c0a09",
            opacity: 0.9,
          }}
        >
          writedown
        </div>
      </div>
    ),
    {
      ...size,
    }
  )
}

function Chip({
  label,
  color,
  bg,
  borderColor,
}: {
  label: string
  color: string
  bg: string
  borderColor: string
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: bg,
        border: `2px solid ${borderColor}`,
        borderRadius: "9999px",
        padding: "0.75rem 1.5rem",
      fontSize: "18px",
      fontWeight: 600,
      color: color,
      whiteSpace: "nowrap",
    }}
  >
    {label}
  </div>
  )
}
