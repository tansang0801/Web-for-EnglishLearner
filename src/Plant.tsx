export const STAGES = [[0, 'Hạt giống'], [1, 'Nảy mầm'], [50, 'Ra lá'], [100, 'Tỏa tán'], [175, 'Ra hoa'], [250, 'Kết trái']] as const

// Cộng dồn chứ không lấy trung bình, để thêm thẻ mới không làm cây nhỏ lại. 250 là 50 thẻ đều ở mức 5.
export function plantStage(levels: number[]): number {
  const total = levels.reduce((sum, count, i) => sum + count * (i + 1), 0)
  return STAGES.findLastIndex(([from]) => total >= from)
}

const Leaf = ({ at, turn, size = 1 }: { at: [number, number]; turn: number; size?: number }) =>
  <path className="leaf" d="M0 0C6-16 26-20 38-8 30 6 12 9 0 0Z" transform={`translate(${at}) rotate(${turn}) scale(${size})`} />

const dots = (className: string, r: number, at: [number, number][]) =>
  at.map(([cx, cy]) => <circle key={`${cx} ${cy}`} className={className} cx={cx} cy={cy} r={r} />)

export function Plant({ levels }: { levels: number[] }) {
  const stage = plantStage(levels)
  return (
    <figure className="plant">
      <PlantPicture stage={stage} />
      <figcaption>Cây của bạn: {STAGES[stage][1].toLowerCase()}</figcaption>
    </figure>
  )
}

export function PlantPicture({ stage }: { stage: number }) {
  return (
    <svg viewBox="0 0 200 220" aria-hidden="true">
      {stage === 0 && <ellipse className="seed" cx="100" cy="153" rx="9" ry="14" transform="rotate(28 100 153)" />}
      {(stage === 1 || stage === 2) && <path className="stem" d={stage === 1 ? 'M100 162C100 145 98 135 100 122' : 'M100 162C104 130 94 100 100 66'} />}
      {stage === 1 && <><Leaf at={[100, 124]} turn={-14} /><Leaf at={[100, 124]} turn={-150} size={0.85} /></>}
      {stage === 2 && (
        <>
          <Leaf at={[101, 134]} turn={-8} size={1.2} /><Leaf at={[100, 118]} turn={-158} size={1.25} />
          <Leaf at={[98, 94]} turn={-16} size={1.1} /><Leaf at={[98, 82]} turn={-150} size={1} /><Leaf at={[100, 68]} turn={-58} size={0.95} />
        </>
      )}
      {stage >= 3 && (
        <>
          <path className="trunk" d="M91 163C96 140 95 120 92 96H108C105 120 104 140 109 163Z" />
          {dots('crown', 34, [[66, 84], [134, 84], [100, 52]])}
          {dots('crown light', 28, [[100, 82], [78, 58], [122, 60]])}
        </>
      )}
      {stage === 4 && [[62, 78], [98, 38], [136, 76], [104, 82], [82, 60], [122, 52]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          {dots('petal', 5, [[0, -6], [6, -1], [4, 6], [-4, 6], [-6, -1]])}
          <circle className="pollen" r="4" />
        </g>
      ))}
      {stage === 5 && dots('fruit', 8, [[58, 88], [98, 38], [140, 90], [104, 88], [80, 62], [126, 58]])}
      <path className="pot" d="M62 172H138L128 214Q127 218 122 218H78Q73 218 72 214Z" />
      <rect className="pot rim" x="54" y="160" width="92" height="18" rx="6" />
    </svg>
  )
}
