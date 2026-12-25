// Đồng cỏ vẽ bằng canvas: mặt đất vẽ một lần, mỗi khung hình vẽ thêm trời, chim và phần cỏ lay.
import type { Sky } from './theme.ts'

type Look = { far: string; near: string; ground: string[]; wind: string[]; cloud: string; cloudAlpha: number; bird: string }

const LOOKS: Record<Sky, Look> = {
  day: { far: '#4f6b26', near: '#263f0f', ground: ['#8aa343', '#637f2e', '#537123', '#3f5c18', '#2c4410'], wind: ['#a9bf5e', '#86a041', '#5d7c27'], cloud: '#ffffff', cloudAlpha: 0.75, bird: '#1b2410' },
  dusk: { far: '#6b6a24', near: '#2c330c', ground: ['#b9a24a', '#8a8430', '#6b7020', '#4a5a16', '#33400f'], wind: ['#d4b25a', '#98892f', '#626b1e'], cloud: '#ffd3bd', cloudAlpha: 0.75, bird: '#1b2410' },
  night: { far: '#1f3015', near: '#0d1606', ground: ['#3a5424', '#2a4018', '#1c2d0e', '#4d6a2e', '#16240a'], wind: ['#4d6a2e', '#3a5424', '#2a4018'], cloud: '#ffffff', cloudAlpha: 0.14, bird: '#c9d2c0' },
}

const EDGE = 18 // ngọn cỏ nhô lên trên đường chân trời
const DEPTHS = [0, 1, 2]

type Blade = [x: number, y: number, length: number, lean: number]
type Bird = { x: number; y: number; size: number; phase: number }
type Flock = { way: 1 | -1; speed: number; birds: Bird[] }

export type Scene = { width: number; height: number; horizon: number; sky: Sky; calm: boolean; moving: boolean }

function layer(width: number, height: number, dpr: number) {
  const canvas = Object.assign(document.createElement('canvas'), { width: width * dpr, height: height * dpr })
  const g = canvas.getContext('2d')!
  g.scale(dpr, dpr)
  return [canvas, g] as const
}

const bladeAt = (width: number, top: number, depthRange: number, size: number): Blade => {
  const depth = Math.random() ** 1.2
  return [Math.random() * width, top + depth * depthRange, 5 + depth * size * (0.5 + Math.random()), Math.random() - 0.5]
}

function stroke(g: CanvasRenderingContext2D, [x, y, length]: Blade, bend: number) {
  g.moveTo(x, y)
  g.quadraticCurveTo(x + bend * 0.2, y - length * 0.7, x + bend, y - length + Math.abs(bend) * 0.3)
}

// Trả hàm dừng.
export function paintMeadow(canvas: HTMLCanvasElement, { width, height, horizon, sky, calm, moving }: Scene): () => void {
  const look = LOOKS[sky]
  const dpr = Math.min(devicePixelRatio || 1, 1.5)
  canvas.width = width * dpr
  canvas.height = height * dpr
  const g = canvas.getContext('2d')!
  g.scale(dpr, dpr)
  const depth = height - horizon

  // Mặt đất tĩnh.
  const [ground, earth] = layer(width, depth + EDGE, dpr)
  const fill = earth.createLinearGradient(0, EDGE, 0, depth + EDGE)
  fill.addColorStop(0, look.far)
  fill.addColorStop(1, look.near)
  earth.fillStyle = fill
  earth.fillRect(0, EDGE, width, depth)
  earth.lineCap = 'round'
  const still = Array.from({ length: Math.min(26000, Math.round(width * depth / 40)) }, () => bladeAt(width, EDGE, depth, 34))
  for (const blade of still.sort((a, b) => a[1] - b[1])) {
    earth.strokeStyle = look.ground[Math.floor(Math.random() * look.ground.length)]
    earth.globalAlpha = 0.55 + Math.random() * 0.45
    earth.lineWidth = 0.8 + (blade[1] / depth) * 2
    earth.beginPath()
    stroke(earth, blade, blade[3] * blade[2] * 0.8)
    earth.stroke()
  }

  // Cỏ lay: gom theo màu và độ xa để mỗi khung hình chỉ tô vài nét lớn.
  const groups = look.wind.flatMap(color => DEPTHS.map(far => ({ color, width: 1 + far * 0.8, blades: [] as Blade[] })))
  for (let i = Math.min(4200, Math.round(width * depth / 150)); i > 0; i--) {
    const blade = bladeAt(width, horizon, depth + EDGE, 30)
    const far = Math.min(2, Math.floor(((blade[1] - horizon) / (depth + EDGE)) * 3))
    groups[Math.floor(Math.random() * look.wind.length) * DEPTHS.length + far].blades.push(blade)
  }

  // Trang học (calm) không có chim và mây, để khỏi phân tâm.
  const open = !calm && horizon > 90
  const stars = Array.from({ length: 70 }, () => [Math.random() * width, Math.random() * horizon * 0.85, 0.6 + Math.random(), Math.random() * 6])
  const [puff, air] = layer(360, 130, 1)
  for (const [x, y, r] of [[90, 80, 50], [150, 62, 60], [215, 74, 55], [270, 86, 42], [180, 90, 48]]) {
    const glow = air.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, look.cloud + 'b0')
    glow.addColorStop(1, look.cloud + '00')
    air.fillStyle = glow
    air.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const clouds = [0.08, 0.34, 0.2, 0.5].map((at, i) =>
    ({ x: (i * 0.29 + Math.random() * 0.1) * width, y: at * horizon - 40, size: 0.6 + Math.random() * 0.7, speed: 5 + i * 3 }))
  let flock: Flock | null = null
  let nextFlock = 1.5

  function newFlock(): Flock {
    const way = Math.random() < 0.5 ? 1 : -1
    const y = horizon * (0.15 + Math.random() * 0.45)
    return {
      way,
      speed: 90 + Math.random() * 50,
      birds: Array.from({ length: 3 + Math.floor(Math.random() * 4) }, (_, i) => ({
        x: (way > 0 ? -20 : width + 20) - way * i * (24 + Math.random() * 16),
        y: y + (i % 2 ? 1 : -1) * i * 7,
        size: 7 + Math.random() * 5,
        phase: Math.random() * 6,
      })),
    }
  }

  // Mặt trời, mặt trăng và sao nằm sau mây; vùng trời đã cắt nên mặt trời lặn khuất sau đồng.
  function drawSun(t: number) {
    if (sky === 'night') {
      g.fillStyle = '#eeebd9'
      for (const [x, y, r, twinkle] of stars) {
        g.globalAlpha = 0.45 + Math.sin(t * 1.5 + twinkle) * 0.35
        g.beginPath()
        g.arc(x, y, r, 0, 7)
        g.fill()
      }
      g.globalAlpha = 1
    }
    const [x, y, r, core, glow] = ({
      day: [width * 0.86, Math.max(120, horizon * 0.5), 24, '#fffbe6', '#fff3c4'],
      dusk: [width * 0.82, horizon - 22, 44, '#ffb45c', '#ff8a4c'],
      night: [width * 0.9, horizon * 0.42, 30, '#eeebd9', '#cfd8c4'],
    } as const)[sky]
    const halo = g.createRadialGradient(x, y, r, x, y, r * 4)
    halo.addColorStop(0, glow + '99')
    halo.addColorStop(1, glow + '00')
    g.fillStyle = halo
    g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
    g.fillStyle = core
    g.beginPath()
    g.arc(x, y, r, 0, 7)
    g.fill()
  }

  function drawBirds(t: number, dt: number) {
    nextFlock -= dt
    if (!flock && nextFlock <= 0) flock = newFlock()
    if (!flock) return
    const { way, speed, birds } = flock
    g.strokeStyle = look.bird
    g.lineWidth = 2
    g.lineCap = 'round'
    for (const bird of birds) {
      bird.x += way * speed * dt
      const { x, size: s } = bird
      const y = bird.y + Math.sin(t * 1.3 + bird.phase) * 6
      const lift = Math.sin(t * 9 + bird.phase) * s * 0.6
      g.beginPath()
      g.moveTo(x - s, y - lift)
      g.quadraticCurveTo(x - s * 0.4, y - s * 0.35, x, y)
      g.quadraticCurveTo(x + s * 0.4, y - s * 0.35, x + s, y - lift)
      g.stroke()
    }
    if (birds.every(b => (way > 0 ? b.x > width + 30 : b.x < -30))) {
      flock = null
      nextFlock = 10 + Math.random() * 12
    }
  }

  function draw(t: number, dt: number) {
    g.clearRect(0, 0, width, height)
    if (open) {
      g.save()
      g.beginPath()
      g.rect(0, 0, width, horizon - 6)
      g.clip()
      drawSun(t)
      g.globalAlpha = look.cloudAlpha
      for (const cloud of clouds) {
        cloud.x += cloud.speed * dt
        if (cloud.x > width) cloud.x = -360 * cloud.size
        g.drawImage(puff, cloud.x, cloud.y, 360 * cloud.size, 130 * cloud.size)
      }
      g.globalAlpha = 1
      drawBirds(t, dt)
      g.restore()
    }
    g.drawImage(ground, 0, horizon - EDGE, width, depth + EDGE)
    g.lineCap = 'round'
    for (const group of groups) {
      g.strokeStyle = group.color
      g.lineWidth = group.width
      g.beginPath()
      for (const blade of group.blades) {
        const [x, y, length, lean] = blade
        // Hai nhịp sóng chạy ngang: cỏ cùng vùng nghiêng cùng nhau, như có cơn gió đi qua.
        const wind = Math.sin(t * 2.1 - x * 0.014 + y * 0.01) * 0.6 + Math.sin(t * 0.7 - x * 0.004) * 0.4
        stroke(g, blade, (lean * 0.5 + wind * 0.55) * length)
      }
      g.stroke()
    }
  }

  draw(0, 0)
  if (!moving) return () => {}
  let last = 0
  let frame = requestAnimationFrame(function tick(now) {
    frame = requestAnimationFrame(tick)
    const dt = (now - last) / 1000
    // Tối đa khoảng 60 khung/giây. Trừ hao 2 ms: khung màn hình lệch một chút vẫn được vẽ, không phải đợi khung sau.
    if (dt < 1 / 60 - 0.002) return
    last = now
    draw(now / 1000, Math.min(dt, 0.1))
  })
  return () => cancelAnimationFrame(frame)
}
