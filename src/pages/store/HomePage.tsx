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
  Printer,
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

          <div className="hero-object" aria-label="Illustration abstraite d'un objet conçu en trois dimensions">
            <div className="hero-object__orbit hero-object__orbit--outer" />
            <div className="hero-object__orbit hero-object__orbit--inner" />
            <div className="hero-object__axis hero-object__axis--vertical" />
            <div className="hero-object__axis hero-object__axis--horizontal" />
            <div className="hero-object__halo" />
            <div className="hero-object__cube">
              <svg viewBox="0 0 420 420" role="img" aria-hidden="true">
                <defs>
                  <linearGradient id="cubeFront" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f65b68" />
                    <stop offset="1" stopColor="#8f1522" />
                  </linearGradient>
                  <linearGradient id="cubeSide" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#a91d2c" />
                    <stop offset="1" stopColor="#360c12" />
                  </linearGradient>
                  <linearGradient id="cubeTop" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ff9aa2" />
                    <stop offset="1" stopColor="#c42b3a" />
                  </linearGradient>
                  <filter id="cubeShadow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="16" />
                  </filter>
                </defs>
                <ellipse cx="215" cy="340" rx="125" ry="24" fill="#e32636" opacity=".22" filter="url(#cubeShadow)" />
                <g className="hero-object__solid">
                  <path d="M210 64 345 139 210 215 75 139Z" fill="url(#cubeTop)" stroke="#ffadb4" strokeOpacity=".7" />
                  <path d="M75 139 210 215 210 365 75 288Z" fill="url(#cubeFront)" stroke="#f76c78" strokeOpacity=".55" />
                  <path d="M210 215 345 139 345 288 210 365Z" fill="url(#cubeSide)" stroke="#e94b59" strokeOpacity=".55" />
                  <path d="M210 64V215M75 139 210 215 345 139" fill="none" stroke="#ffd2d5" strokeOpacity=".45" strokeWidth="2" />
                  <path d="M105 156 210 215 210 330M315 156 210 215" fill="none" stroke="#ffb0b7" strokeOpacity=".2" strokeWidth="1.5" />
                  <path d="M75 288 210 365 345 288" fill="none" stroke="#ff9aa2" strokeOpacity=".3" strokeWidth="2" />
                </g>
                <g fill="none" stroke="#ff9aa2" strokeOpacity=".32" strokeWidth="1">
                  <path d="M95 151 210 216 325 151" />
                  <path d="M95 176 210 241 325 176" />
                  <path d="M95 201 210 266 325 201" />
                  <path d="M95 226 210 291 325 226" />
                  <path d="M95 251 210 316 325 251" />
                </g>
              </svg>
            </div>
            <div className="hero-object__label hero-object__label--top">
              <span>FIG. 001</span>
              <span>FORM / MATTER</span>
            </div>
            <div className="hero-object__label hero-object__label--bottom">
              <span className="hero-object__live-dot" />
              <span>DESIGNED TO EXIST</span>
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
          <span className="section-eyebrow">L'ESPRIT LUNDER / 001</span>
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
          <span className="manifesto-aside__mark">L.</span>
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
        <div className="studio-statement__backdrop" aria-hidden="true">L.</div>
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
