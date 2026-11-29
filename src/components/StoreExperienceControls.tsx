import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'

export default function StoreExperienceControls() {
  const [progress, setProgress] = useState(0)
  const [showBackToTop, setShowBackToTop] = useState(false)

  useEffect(() => {
    let frame = 0

    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const root = document.documentElement
        const scrollable = root.scrollHeight - window.innerHeight
        const current = Math.max(0, window.scrollY)
        setProgress(scrollable > 0 ? Math.min(1, current / scrollable) : 0)
        setShowBackToTop(current > 520)
      })
    }

    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  const backToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <>
      <div className="store-reading-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      {showBackToTop && (
        <button
          type="button"
          className="store-back-to-top"
          onClick={backToTop}
          aria-label="Revenir en haut de la page"
          title="Retour en haut"
        >
          <ArrowUp size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
      )}
    </>
  )
}
