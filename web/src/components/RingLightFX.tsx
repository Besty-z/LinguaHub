// 与水彩树下方圆形晕染对齐：入口标签所在的圆环
const CX = 563
const CY = 1296
const RX = 320
const RY = 300

const ellipsePath = (rx: number, ry: number) =>
  `M ${CX - rx},${CY} a ${rx},${ry} 0 1,0 ${rx * 2},0 a ${rx},${ry} 0 1,0 ${-rx * 2},0`

type Spark = { r: number; dur: number; begin: number; size: number; opacity: number }

const SPARKS: Spark[] = Array.from({ length: 18 }, (_, i) => {
  const seed = (i * 7919) % 23
  return {
    r: RX + ((i % 3) - 1) * 8,
    dur: 18 + (seed % 9),
    begin: -(i * 2.7),
    size: 1 + (i % 4) * 0.45,
    opacity: 0.5 + (i % 5) * 0.1,
  }
})

const DUST = Array.from({ length: 12 }, (_, i) => {
  const seed = (i * 104729) % 19
  return {
    rx: RX + 30 + (seed % 5) * 9,
    ry: RY + 24 + (seed % 4) * 8,
    dur: 32 + (seed % 13),
    begin: -(i * 3.3),
    size: 0.8 + (i % 3) * 0.35,
  }
})

export default function RingLightFX() {
  return (
    <svg
      className="ring-light-fx"
      viewBox="0 0 1280 1824"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ring-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe9b5" />
          <stop offset="45%" stopColor="#f2b24a" />
          <stop offset="100%" stopColor="#ffe2a0" />
        </linearGradient>
        <filter id="ring-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
        <filter id="ring-mid" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id="ring-spark" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      {/* 弥散外晕 */}
      <ellipse
        cx={CX}
        cy={CY}
        rx={RX}
        ry={RY}
        fill="none"
        stroke="#ffbe5c"
        strokeWidth="48"
        opacity="0.16"
        filter="url(#ring-soft)"
      />
      <ellipse
        cx={CX}
        cy={CY}
        rx={RX}
        ry={RY}
        fill="none"
        stroke="#ffcf7a"
        strokeWidth="18"
        opacity="0.3"
        filter="url(#ring-mid)"
      />
      <ellipse
        cx={CX}
        cy={CY}
        rx={RX}
        ry={RY}
        fill="none"
        stroke="url(#ring-gold)"
        strokeWidth="5"
        opacity="0.45"
      />

      {/* 沿圆周流动的金色光带 */}
      <ellipse
        className="ring-flow ring-flow-a"
        cx={CX}
        cy={CY}
        rx={RX}
        ry={RY}
        fill="none"
        stroke="url(#ring-gold)"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray="180 500"
        opacity="0.75"
        filter="url(#ring-mid)"
      />
      <ellipse
        className="ring-flow ring-flow-b"
        cx={CX}
        cy={CY}
        rx={RX}
        ry={RY}
        fill="none"
        stroke="#fff1c9"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="90 620"
        opacity="0.85"
      />
      <ellipse
        className="ring-flow ring-flow-c"
        cx={CX}
        cy={CY}
        rx={RX}
        ry={RY}
        fill="none"
        stroke="#ffc766"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray="46 700"
        opacity="0.3"
        filter="url(#ring-soft)"
      />

      {/* 环上漂浮的细碎星光，沿光环轨迹循环 */}
      <g filter="url(#ring-spark)">
        {SPARKS.map((spark, index) => (
          <circle key={`s-${index}`} r={spark.size} fill="#fff0bf" opacity={spark.opacity}>
            <animateMotion
              dur={`${spark.dur}s`}
              begin={`${spark.begin}s`}
              repeatCount="indefinite"
              path={ellipsePath(spark.r, RY + (spark.r - RX) * 0.8)}
            />
          </circle>
        ))}
      </g>

      {DUST.map((dot, index) => (
        <circle key={`d-${index}`} r={dot.size} fill="#ffd985" opacity="0.5">
          <animateMotion
            dur={`${dot.dur}s`}
            begin={`${dot.begin}s`}
            repeatCount="indefinite"
            path={ellipsePath(dot.rx, dot.ry)}
          />
        </circle>
      ))}
    </svg>
  )
}
