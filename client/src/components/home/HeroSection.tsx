import { ArrowDown } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import './HeroSection.css'

// The four layers are pre-rendered so the browser only has to composite them on scroll.
function Layer({ name }: { name: 'sky' | 'horizon' | 'summit' | 'near' }) {
  return (
    <picture className={`broadcast-${name}`}>
      <source media="(max-width: 640px)" srcSet={`/broadcast/phone-${name}.webp`} />
      <img src={`/broadcast/wide-${name}.webp`} alt="" draggable={false} />
    </picture>
  )
}

export function HeroSection() {
  const heroRef = useRef<HTMLElement>(null)
  const waves = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const hero = heroRef.current
    if (!hero) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0

    function update() {
      frame = 0
      if (!hero) return
      const { top, height } = hero.getBoundingClientRect()
      const progress = motion.matches ? 0 : Math.min(1, Math.max(0, -top / height))
      hero.style.setProperty('--drift', `${height * progress}px`)
      hero.style.setProperty('--zoom', String(1 - (1 - progress) ** 2))
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    motion.addEventListener('change', schedule)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      motion.removeEventListener('change', schedule)
    }
  }, [])

  return (
    <section ref={heroRef} className="signal-hero" aria-labelledby="hero-title">
      <div className="broadcast-scene" aria-hidden="true">
        <Layer name="sky" />
        <Layer name="horizon" />
        <div className="broadcast-tower">
          <div
            ref={waves}
            className="broadcast-waves emitting"
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget.lastElementChild)
                event.currentTarget.classList.remove('emitting')
            }}
          >
            <i />
            <i />
            <i />
          </div>
          <Layer name="summit" />
          <span className="broadcast-beacon" />
        </div>
        <Layer name="near" />
      </div>
      <div className="hero-copy page-width">
        <h1 id="hero-title">
          See what matters
          <br /> in tech and markets.
        </h1>
        <p>
          <span>One big story. The wider pulse.</span> <span>Your own questions.</span>
        </p>
        <Link
          to="/#market-story"
          className="hero-link"
          onPointerEnter={() => waves.current?.classList.add('emitting')}
        >
          Read today’s story <ArrowDown size={17} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
