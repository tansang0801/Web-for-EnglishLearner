import { afterEach, expect, test, vi } from 'vitest'
import { paintMeadow } from '../src/meadow.ts'

afterEach(() => vi.unstubAllGlobals())

// Canvas giả: hàm nào cũng gọi được, chỉ đếm clearRect (mỗi lần vẽ một khung xóa một lần).
function framesDrawn(screenHz: number) {
  let drawn = 0
  const context: object = new Proxy({}, {
    get: (_, name) => name === 'clearRect' ? () => drawn++ : () => context,
    set: () => true,
  })
  const canvas = () => ({ width: 0, height: 0, getContext: () => context }) as unknown as HTMLCanvasElement
  let tick: FrameRequestCallback = () => {}
  vi.stubGlobal('document', { createElement: canvas })
  vi.stubGlobal('devicePixelRatio', 1)
  vi.stubGlobal('requestAnimationFrame', (next: FrameRequestCallback) => { tick = next; return 1 })
  paintMeadow(canvas(), { width: 100, height: 200, horizon: 100, sky: 'day', calm: true, moving: true })
  drawn = 0
  // Một giây khung màn hình, bắt đầu từ mốc 1000 ms.
  for (let i = 0; i < screenHz; i++) tick(1000 + i * 1000 / screenHz)
  return drawn
}

test.each([60, 120])('cỏ vẽ đều 60 khung mỗi giây trên màn %i Hz', hz => {
  expect(framesDrawn(hz)).toBe(60)
})
