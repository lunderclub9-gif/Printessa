import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Box,
  CheckCircle2,
  Cpu,
  Layers3,
  Package,
  RefreshCw,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import { supabase, type Product } from '@/lib/supabase'
import ProductCard from '@/components/ProductCard'
import ScrollReveal from '@/components/ScrollReveal'

const principles = [
  {
    number: '01',
    icon: Layers3,
    title: 'Pensé avec précision',
    description: 'Chaque détail compte. Nous transformons une idée en un objet pensé pour durer.',
  },
  {
    number: '02',
    icon: Cpu,
    title: 'Fabriqué avec maîtrise',
    description: 'La technologie 3D donne forme aux idées, couche après couche, avec exigence.',
  },
  {
    number: '03',
    icon: WandSparkles,
    title: 'Créé pour vous',
    description: 'Une pièce de notre collection ou un projet imaginé spécialement pour vous.',
  },
]

const creationJourney = [
  { number: '01', eyebrow: 'LE POINT DE DÉPART', title: 'Une idée.', description: 'Un besoin, une envie, un croquis. Chaque création commence par une intention.', icon: Sparkles },
  { number: '02', eyebrow: 'LA CONCEPTION', title: 'Une forme.', description: 'Nous donnons une direction à votre idée pour en faire un objet pensé avec soin.', icon: Layers3 },
  { number: '03', eyebrow: 'À L’ATELIER', title: 'Des couches.', description: 'La matière prend forme progressivement, avec la précision de l’impression 3D.', icon: Cpu },
  { number: '04', eyebrow: 'LE RÉSULTAT', title: 'Du réel.', description: 'Une création quitte l’écran pour trouver sa place dans votre quotidien.', icon: Package },
]

const capabilities = [
  {
    index: '01 / COLLECTION',
    title: 'Objets qui donnent du caractère.',
    description: 'Des créations originales pour habiller vos espaces et exprimer votre style.',
    action: 'Explorer les créations',
    href: '/boutique/produits',
    className: 'capability-card--objects',
    icon: Box,
  },
  {
    index: '02 / SUR MESURE',
    title: 'Votre idée. Notre atelier.',
    description: 'Une pièce personnalisée, un prototype ou une idée qui mérite de prendre forme.',
    action: 'Parler de mon projet',
    href: '/boutique/sur-mesure',
    className: 'capability-card--custom',
    icon: Sparkles,
  },
]

export default function HomePage() {
  const [featured, setFeatured] = useState<Product[]>([])
  const [recent, setRecent] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const featuredQuery = supabase
        .from('products')
        .select('*, category:categories(*), product_images(*), product_options(id, values:product_option_values(is_active)), product_variants(stock_quantity,made_to_order,is_active)')
        .eq('status', 'published')
        .eq('is_featured', true)
        .order('created_at', { ascending: false })
        .limit(4)

      const recentQuery = supabase
        .from('products')
        .select('*, category:categories(*), product_images(*), product_options(id, values:product_option_values(is_active)), product_variants(stock_quantity,made_to_order,is_active)')
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(8)

      const [featuredResult, recentResult] = await Promise.all([featuredQuery, recentQuery])
      if (featuredResult.error || recentResult.error) throw featuredResult.error || recentResult.error

      setFeatured((featuredResult.data as Product[]) ?? [])
      setRecent((recentResult.data as Product[]) ?? [])
    } catch {
      setFeatured([])
      setRecent([])
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  const primaryImage = (product: Product) =>
    product.product_images?.find((image) => image.is_primary)?.image_url ??
    product.product_images?.[0]?.image_url

  return (
    <div className="storefront-home">
      <section className="hero-scene">
        <div className="hero-scene__grain" aria-hidden="true" />
        <div className="hero-scene__grid" aria-hidden="true" />
        <div className="hero-scene__glow hero-scene__glow--one" aria-hidden="true" />
        <div className="hero-scene__glow hero-scene__glow--two" aria-hidden="true" />

        <div className="hero-scene__inner">
          <div className="hero-copy">
            <div className="hero-kicker">
              <span className="hero-kicker__pulse" />
              <span>STUDIO DE FABRICATION 3D · ALGÉRIE</span>
            </div>

            <p className="hero-overline">L'IDÉE PREND FORME.</p>
            <h1 className="hero-title">
              MAKE IT
              <span> <em>REAL.</em></span>
            </h1>
            <p className="hero-description">
              Du premier croquis à l'objet réel. Nous donnons vie aux idées grâce à la précision
              de l'impression 3D et au goût du détail.
            </p>

            <div className="hero-actions">
              <Link to="/boutique/produits" className="hero-button hero-button--primary">
                Explorer la collection
                <ArrowUpRight size={17} />
              </Link>
              <Link to="/boutique/sur-mesure" className="hero-button hero-button--text">
                Créer sur mesure
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="hero-proof">
              <span><CheckCircle2 size={14} /> Création personnalisée</span>
              <span><CheckCircle2 size={14} /> Livraison en Algérie</span>
            </div>
          </div>

          <div className="hero-object" aria-label="Sculpture en vase imprimée en 3D, dessinée en couches">
            <div className="hero-object__orbit hero-object__orbit--outer" />
            <div className="hero-object__orbit hero-object__orbit--inner" />
            <div className="hero-object__axis hero-object__axis--vertical" />
            <div className="hero-object__axis hero-object__axis--horizontal" />
            <div className="hero-object__halo" />
            <div className="hero-object__cube">
              <svg viewBox="0 0 420 420" role="img" aria-hidden="true">
                <defs>
                  <linearGradient id="vesselShell" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9aa4" /><stop offset=".34" stopColor="#e7475a" /><stop offset="1" stopColor="#64101e" /></linearGradient>
                  <linearGradient id="vesselLight" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffb5bc" stopOpacity=".05" /><stop offset=".48" stopColor="#fff0f1" stopOpacity=".52" /><stop offset="1" stopColor="#ff7b89" stopOpacity=".02" /></linearGradient>
                  <linearGradient id="vesselDark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a51e31" /><stop offset="1" stopColor="#300b13" /></linearGradient>
                  <filter id="vesselShadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
                  <clipPath id="vesselClip"><path d="M210 47 C165 47 143 79 153 119 C160 151 184 169 159 198 C128 234 128 292 157 330 C172 350 190 362 210 369 C230 362 248 350 263 330 C292 292 292 234 261 198 C236 169 260 151 267 119 C277 79 255 47 210 47Z" /></clipPath>
                </defs>
                <ellipse cx="210" cy="365" rx="112" ry="19" fill="#e32636" opacity=".25" filter="url(#vesselShadow)" />
                <path d="M210 47 C165 47 143 79 153 119 C160 151 184 169 159 198 C128 234 128 292 157 330 C172 350 190 362 210 369 C230 362 248 350 263 330 C292 292 292 234 261 198 C236 169 260 151 267 119 C277 79 255 47 210 47Z" fill="url(#vesselShell)" stroke="#ffadb5" strokeOpacity=".7" strokeWidth="1.5" />
                <g clipPath="url(#vesselClip)" fill="none" stroke="#ffd4d8" strokeOpacity=".28" strokeWidth="1.5">
                  <path d="M118 102 Q210 130 302 102" /><path d="M118 118 Q210 146 302 118" /><path d="M118 134 Q210 162 302 134" /><path d="M118 150 Q210 178 302 150" /><path d="M118 166 Q210 194 302 166" /><path d="M118 182 Q210 210 302 182" /><path d="M118 198 Q210 226 302 198" /><path d="M118 214 Q210 242 302 214" /><path d="M118 230 Q210 258 302 230" /><path d="M118 246 Q210 274 302 246" /><path d="M118 262 Q210 290 302 262" /><path d="M118 278 Q210 306 302 278" /><path d="M118 294 Q210 322 302 294" /><path d="M118 310 Q210 338 302 310" /><path d="M118 326 Q210 354 302 326" />
                </g>
                <path d="M210 48 C177 49 160 78 168 113 C177 148 198 164 177 197 C150 238 151 292 177 326" fill="none" stroke="url(#vesselLight)" strokeWidth="12" strokeLinecap="round" />
                <path d="M210 47 C255 47 277 79 267 119 C260 151 236 169 261 198 C292 234 292 292 263 330 C248 350 230 362 210 369" fill="none" stroke="url(#vesselDark)" strokeWidth="8" opacity=".75" />
                <ellipse cx="210" cy="49" rx="43" ry="12" fill="#ffb1ba" opacity=".78" /><ellipse cx="210" cy="51" rx="31" ry="7" fill="#5c111d" opacity=".72" />
                <path d="M165 91 Q210 105 255 91" fill="none" stroke="#fff0f1" strokeOpacity=".38" strokeWidth="2" /><path d="M154 291 Q210 326 266 291" fill="none" stroke="#ff9aa4" strokeOpacity=".34" strokeWidth="2" /><path d="M184 369 Q210 382 236 369" fill="none" stroke="#ffb1ba" strokeOpacity=".45" strokeWidth="2" />
                <g fill="#ffe1e4"><circle cx="154" cy="119" r="2.5" opacity=".8" /><circle cx="267" cy="119" r="2.5" opacity=".65" /><circle cx="157" cy="330" r="2" opacity=".55" /><circle cx="263" cy="330" r="2" opacity=".55" /></g>
              </svg>
            </div>
            <div className="hero-object__label hero-object__label--top">
              <span>PRINTESSA / 001</span>
              <span>LAYERED FORM</span>
            </div>
            <div className="hero-object__label hero-object__label--bottom">
              <span className="hero-object__live-dot" />
              <span>CRAFTED LAYER BY LAYER</span>
            </div>
            <div className="hero-object__coordinate">36°45' N&nbsp; 5°03' E</div>
          </div>
        </div>

        <div className="hero-bottomline">
          <span>DESIGN · PRINT · CREATE</span>
          <a href="#atelier" className="hero-scroll-link">
            DÉFILER POUR DÉCOUVRIR <ArrowDownRight size={15} />
          </a>
          <span>FROM IMAGINATION TO REALITY</span>
        </div>
      </section>

      <section className="manifesto-section" id="atelier">
        <ScrollReveal className="manifesto-heading">
          <span className="section-eyebrow">L'ESPRIT PRINTESSA / 001</span>
          <h2>
            Pas seulement imprimé.
            <br />
            <span>Imaginé. Façonné. Révélé.</span>
          </h2>
        </ScrollReveal>
        <ScrollReveal className="manifesto-aside" delay={120}>
          <p>
            Nous croyons que les bonnes idées méritent mieux qu'un écran. Elles méritent une forme,
            une texture, une présence. C'est là que notre atelier entre en jeu.
          </p>
          <span className="manifesto-aside__mark">P.</span>
        </ScrollReveal>
      </section>

      <section className="principles-section">
        <div className="section-topline">
          <span className="section-eyebrow">NOTRE FAÇON DE FAIRE</span>
          <span className="section-index">001 — 003</span>
        </div>
        <div className="principles-grid">
          {principles.map((principle, index) => {
            const Icon = principle.icon
            return (
              <ScrollReveal key={principle.number} className="principle-card" delay={index * 100}>
                <div className="principle-card__top">
                  <span>{principle.number}</span>
                  <Icon size={20} strokeWidth={1.5} />
                </div>
                <h3>{principle.title}</h3>
                <p>{principle.description}</p>
                <div className="principle-card__line" />
              </ScrollReveal>
            )
          })}
        </div>
      </section>

      <section className="capabilities-section">
        <div className="capabilities-heading">
          <ScrollReveal>
            <span className="section-eyebrow">UN UNIVERS À EXPLORER</span>
            <h2>De l'inspiration<br /><em>à la matière.</em></h2>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <p>Une collection à découvrir. Une idée à concrétiser. Votre prochaine création commence ici.</p>
          </ScrollReveal>
        </div>
        <div className="capabilities-grid">
          {capabilities.map((capability, index) => {
            const Icon = capability.icon
            return (
              <ScrollReveal key={capability.index} className={`capability-card ${capability.className}`} delay={index * 130}>
                <Link to={capability.href} className="capability-card__link">
                  <div className="capability-card__art" aria-hidden="true">
                    <div className="capability-card__ring" />
                    <div className="capability-card__shape"><Icon size={76} strokeWidth={0.85} /></div>
                    <span className="capability-card__index">{capability.index}</span>
                  </div>
                  <div className="capability-card__content">
                    <h3>{capability.title}</h3>
                    <p>{capability.description}</p>
                    <span className="capability-card__action">{capability.action} <ArrowUpRight size={16} /></span>
                  </div>
                </Link>
              </ScrollReveal>
            )
          })}
        </div>
      </section>

      <section className="atelier-process" aria-labelledby="atelier-process-title">
        <div className="atelier-process__topline">
          <span className="section-eyebrow">DU PREMIER GESTE À LA PIÈCE FINALE</span>
          <span className="atelier-process__edition">PRINTESSA / PROCESS 001</span>
        </div>
        <div className="atelier-process__heading">
          <ScrollReveal>
            <h2 id="atelier-process-title">L’idée devient<br /><em>matière.</em></h2>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <p>Quatre temps. Une seule ambition : donner une présence réelle à ce que vous imaginez.</p>
          </ScrollReveal>
        </div>
        <div className="atelier-process__steps">
          {creationJourney.map((step, index) => {
            const Icon = step.icon
            return (
              <ScrollReveal key={step.number} className="atelier-process__step" delay={index * 90}>
                <div className="atelier-process__step-top">
                  <span>{step.number}</span>
                  <Icon size={21} strokeWidth={1.35} aria-hidden="true" />
                </div>
                <div className="atelier-process__step-rule" aria-hidden="true"><span /></div>
                <p className="atelier-process__eyebrow">{step.eyebrow}</p>
                <h3>{step.title}</h3>
                <p className="atelier-process__description">{step.description}</p>
              </ScrollReveal>
            )
          })}
        </div>
        <div className="atelier-process__signature">
          <span>DESIGN</span><span aria-hidden="true">✳</span><span>PRECISION</span><span aria-hidden="true">✳</span><span>REALITY</span>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="products-section products-section--featured">
          <div className="products-heading">
            <ScrollReveal>
              <span className="section-eyebrow">SÉLECTION DU STUDIO</span>
              <h2>Les pièces <em>remarquables.</em></h2>
            </ScrollReveal>
            <Link to="/boutique/produits" className="section-link">
              Toute la collection <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="products-grid">
            {featured.map((product, index) => (
              <ScrollReveal key={product.id} delay={index * 70}>
                <ProductCard product={product} imageUrl={primaryImage(product)} />
              </ScrollReveal>
            ))}
          </div>
        </section>
      )}

      <section className="studio-statement">
        <div className="studio-statement__backdrop" aria-hidden="true">P.</div>
        <ScrollReveal className="studio-statement__content">
          <span className="section-eyebrow">UNE IDÉE EN TÊTE ?</span>
          <h2>Le prochain objet<br /><em>pourrait être le vôtre.</em></h2>
          <p>Parlez-nous de votre idée. Nous vous aiderons à lui donner une forme.</p>
          <Link to="/boutique/sur-mesure" className="hero-button hero-button--primary">
            Démarrer mon projet <ArrowUpRight size={17} />
          </Link>
        </ScrollReveal>
      </section>

      <section className="products-section products-section--latest">
        <div className="products-heading">
          <div>
            <span className="section-eyebrow">FRAÎCHEMENT SORTI DE L'ATELIER</span>
            <h2>Les dernières <em>créations.</em></h2>
          </div>
          <Link to="/boutique/produits" className="section-link">
            Voir la boutique <ArrowRight size={16} />
          </Link>
        </div>
        {loading ? (
          <div className="products-loading" aria-busy="true">
            <Package className="h-8 w-8 animate-pulse text-brand-red" />
            <span>Les créations arrivent…</span>
          </div>
        ) : failed ? (
          <div className="products-loading" role="alert">
            <p>Impossible de charger les produits pour le moment.</p>
            <button type="button" onClick={() => void loadProducts()} className="btn-ghost">
              <RefreshCw size={16} /> Réessayer
            </button>
          </div>
        ) : recent.length === 0 ? (
          <div className="products-loading">
            <Package className="h-8 w-8 text-charcoal-500" />
            <p>La boutique ouvre bientôt. Revenez vite !</p>
          </div>
        ) : (
          <div className="products-grid">
            {recent.map((product, index) => (
              <ScrollReveal key={product.id} delay={index * 55}>
                <ProductCard product={product} imageUrl={primaryImage(product)} />
              </ScrollReveal>
            ))}
          </div>
        )}
      </section>

      <section className="closing-strip">
        <span>MADE TO BE REAL</span>
        <span className="closing-strip__symbol">✳</span>
        <span>DESIGN · PRINT · CREATE</span>
        <span className="closing-strip__symbol">✳</span>
        <span>ALGÉRIE</span>
      </section>
    </div>
  )
}
