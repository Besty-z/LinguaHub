import { useMemo, type CSSProperties } from 'react'

type Fly = {
  id: number
  left: number
  top: number
  size: number
  delay: number
  duration: number
  driftX: number
  driftY: number
  opacity: number
}

export default function Fireflies({ count = 44 }: { count?: number }) {
  const flies = useMemo(() => {
    // 固定种子，保证每次渲染分布一致；线性同余生成伪随机
    let seed = 20261222
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    const list: Fly[] = []
    for (let id = 0; id < count; id += 1) {
      list.push({
        id,
        left: rand() * 100,
        top: rand() * 100,
        size: 2.5 + rand() * 5,
        delay: rand() * 9,
        duration: 7 + rand() * 7,
        driftX: (rand() - 0.5) * 70,
        driftY: -18 - rand() * 46,
        opacity: 0.42 + rand() * 0.45,
      })
    }
    return list
  }, [count])

  return (
    <div className="home-fireflies" aria-hidden="true">
      {flies.map((fly) => {
        const style = {
          left: `${fly.left}%`,
          top: `${fly.top}%`,
          '--fx': `${fly.driftX}px`,
          '--fy': `${fly.driftY}px`,
          '--fo': fly.opacity,
          animationDelay: `${fly.delay}s`,
          animationDuration: `${fly.duration}s`,
        } as CSSProperties
        return (
          <span key={fly.id} className="home-firefly" style={style}>
            <span
              className="home-firefly-core"
              style={{
                width: fly.size,
                height: fly.size,
                animationDelay: `${fly.delay / 2}s`,
              }}
            />
          </span>
        )
      })}
    </div>
  )
}
