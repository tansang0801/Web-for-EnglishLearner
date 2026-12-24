import { Plant } from './Plant.tsx'

const Cloud = ({ at, size }: { at: [number, number]; size: number }) =>
  <path className="cloud" d="M8 30a13 13 0 0 1 4-25 20 20 0 0 1 37-2 14 14 0 0 1 9 27Z" transform={`translate(${at}) scale(${size})`} />

// Nền tối là ban đêm: styles.css đổi màu, ẩn mây và hiện sao.
export const Scene = ({ levels }: { levels: number[] }) => (
  <div className="scene">
    <svg viewBox="0 0 340 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle className="glow" cx="262" cy="132" r="46" />
      <circle className="orb" cx="262" cy="132" r="28" />
      <Cloud at={[34, 100]} size={1.1} /><Cloud at={[196, 156]} size={0.8} />
      {[[44, 96], [96, 124], [150, 84], [196, 142], [36, 168], [316, 178], [120, 170], [208, 90]].map(([x, y], i) =>
        <circle key={x} className="star" cx={x} cy={y} r={i % 3 ? 1.6 : 2.6} />)}
      <path className="hill far" d="M0 232C60 186 118 196 176 224S290 196 340 214V340H0Z" />
      <path className="hill" d="M0 276C80 238 240 238 340 272V340H0Z" />
    </svg>
    <Plant levels={levels} />
  </div>
)
