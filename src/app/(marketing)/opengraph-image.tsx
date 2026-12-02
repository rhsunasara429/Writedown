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
          background: "#0b0c11",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "4rem",
          fontFamily: "system-ui, -apple-system, sans-serif",
          color: "#f4f5f9",
          boxSizing: "border-box",
        }}
      >
        {/* Logo mark - lime W with coral dot on dark rounded square */}
        <div
          style={{
            width: "120px",
            height: "120px",
            borderRadius: "24px",
            background: "#101018",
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
              stroke="#d7f75b"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx="31" cy="10" r="2.2" fill="#ff7a59" />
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
          <div style={{ fontSize: "56px", fontWeight: 700, marginBottom: "0.2em" }}>
            Build your own
          </div>
          <div
            style={{
              fontSize: "56px",
              fontWeight: 700,
              color: "#d7f75b",
              textShadow: "0 0 40px rgba(215,247,91,0.4)",
              marginBottom: "0.2em",
            }}
          >
            AI agents.
          </div>
          <div style={{ fontSize: "56px", fontWeight: 700 }}>Academic work, handled.</div>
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
            color="#d7f75b"
            bg="#101018"
            borderColor="#d7f75b"
          />
          <Chip
            label="Report Builder"
            color="#7c6dff"
            bg="#101018"
            borderColor="#7c6dff"
          />
          <Chip
            label="Study Assistant"
            color="#bcd8ff"
            bg="#101018"
            borderColor="#bcd8ff"
          />
          <Chip
            label="Research Assistant"
            color="#ff7a59"
            bg="#101018"
            borderColor="#ff7a59"
          />
        </div>

        {/* Wordmark */}
        <div
          style={{
            fontSize: "24px",
            fontWeight: 700,
            letterSpacing: "-0.03em",
            color: "#f4f5f9",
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
        borderRadius: "12px",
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