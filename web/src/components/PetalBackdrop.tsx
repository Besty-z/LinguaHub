// 全站浅色花瓣背景：从素材图里抠出的单枚花瓣，稀疏、缓慢地落下
// 只做装饰，pointer-events: none，永远待在文字与卡片的下面

type PetalMode = 'fixed' | 'absolute'

interface PetalSpec {
  left: number
  size: number
  duration: number
  delay: number
  sway: number
  opacity: number
  image: number
}

const PETAL_IMAGE_COUNT = 10

// 固定种子的随机数：刷新页面不会换位置，避免花瓣跳动
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makePetals(count: number): PetalSpec[] {
  const rand = mulberry32(20261220)
  return Array.from({ length: count }, (_, index) => {
    const duration = 24 + rand() * 12
    return {
      // 屏幕横向切成 count 段，每片花瓣只落在自己那一段里，避免全挤在一侧
      left: ((index + rand() * 0.85) / count) * 100,
      size: 16 + rand() * 18,
      duration,
      // 负延迟：首屏就散在整屏各处，而不是一起从顶部落下
      delay: -rand() * duration,
      sway: 6 + rand() * 6,
      opacity: 0.16 + rand() * 0.12,
      image: (index % PETAL_IMAGE_COUNT) + 1,
    }
  })
}

const PETALS = makePetals(14)

export default function PetalBackdrop({ mode = 'fixed' }: { mode?: PetalMode }) {
  return (
    <div
      aria-hidden="true"
      className="petal-backdrop"
      style={{
        position: mode,
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    >
      {PETALS.map((petal, index) => (
        <span
          key={index}
          className="petal-fall"
          style={{
            position: 'absolute',
            left: `${petal.left}%`,
            top: 0,
            width: petal.size,
            height: petal.size,
            animation: `petal-fall ${petal.duration}s linear ${petal.delay}s infinite`,
          }}
        >
          <img
            src={`/petals/petal-${petal.image}.png`}
            alt=""
            className="petal-sway"
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              opacity: petal.opacity,
              filter: 'saturate(0.85)',
              animation: `petal-sway ${petal.sway}s ease-in-out infinite`,
            }}
          />
        </span>
      ))}
    </div>
  )
}
