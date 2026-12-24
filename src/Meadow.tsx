import { useEffect, useRef } from 'react'
import { paintMeadow } from './meadow.ts'
import { effectsOn, type Sky } from './theme.ts'

// Cảnh nền ở đầu trang. Chân trời nằm ở đỉnh phần tử [data-horizon], để chữ phía trên luôn đứng trên trời;
// cỏ phủ ít nhất tới đáy [data-meadow-end].
export function Meadow({ calm = false }: { calm?: boolean }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = box.current!
    const canvas = element.querySelector('canvas')!
    const bottom = (selector: string, side: 'top' | 'bottom') => {
      const rect = document.querySelector(selector)?.getBoundingClientRect()
      return rect && rect[side] + window.scrollY
    }
    let stop = () => {}
    let painted = ''

    function paint() {
      const width = element.clientWidth
      const horizon = Math.round(bottom('[data-horizon]', 'top') ?? 240)
      const height = Math.round(Math.max(window.innerHeight, 704, horizon + 320, bottom('[data-meadow-end]', 'bottom') ?? 0))
      const sky = (document.documentElement.dataset.sky ?? 'day') as Sky
      const key = `${width} ${height} ${horizon} ${sky}`
      if (key === painted) return
      painted = key
      element.style.height = `${height}px`
      element.style.setProperty('--horizon', `${horizon}px`)
      // Trình duyệt không có canvas (và jsdom khi test): chỉ còn màu nền trong CSS.
      if (!window.CanvasRenderingContext2D) return
      stop()
      const moving = effectsOn() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      stop = paintMeadow(canvas, { width, height, horizon, sky, calm, moving })
    }

    paint()
    const skyWatch = new MutationObserver(paint)
    skyWatch.observe(document.documentElement, { attributeFilter: ['data-sky'] })
    // Nội dung tải xong hay đổi cỡ cửa sổ thì chân trời đổi chỗ.
    const sizeWatch = window.ResizeObserver && new ResizeObserver(paint)
    sizeWatch?.observe(document.body)
    return () => {
      stop()
      skyWatch.disconnect()
      sizeWatch?.disconnect()
    }
  }, [calm])

  return <div className="meadow" ref={box} aria-hidden="true"><canvas /></div>
}
