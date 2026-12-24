export const Confetti = () => (
  <div className="confetti" aria-hidden="true">
    {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.12}s` }} />)}
  </div>
)
