import { Link, Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Printer, Menu, X, ShoppingCart, Search, Phone, MessageCircle, Mail, Instagram, Facebook, Music2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useCart } from '@/lib/cart'
import { supabase } from '@/lib/supabase'
import { safeExternalUrl } from '@/lib/url'
import { toMailtoHref, toTelHref, toWhatsAppHref } from '@/lib/contact'
import StoreExperienceControls from '@/components/StoreExperienceControls'
import { setPageSeo } from '@/lib/seo'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium transition-colors ${isActive ? 'text-brand-red' : 'text-charcoal-200 hover:text-offwhite'}`

const SOCIAL_LABELS: Record<string, string> = {
  instagram_url: 'Instagram',
  facebook_url: 'Facebook',
  tiktok_url: 'TikTok',
}

export default function StoreLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const { count } = useCart()
  const navigate = useNavigate()
  const location = useLocation()
  const [settings, setSettings] = useState<Record<string, string>>({})

  useEffect(() => {
    setMobileOpen(false)
    setSearchOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const handleMenuKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileOpen(false)
        mobileMenuButtonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleMenuKeyDown)
    return () => window.removeEventListener('keydown', handleMenuKeyDown)
  }, [mobileOpen])

  useEffect(() => {
    let active = true
    const loadSettings = async () => {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('key, value')
          .eq('is_public', true)
        if (error) throw error
        if (!active) return
        const next: Record<string, string> = {}
        ;((data as { key: string; value: string | null }[]) ?? []).forEach((row) => {
          if (row.value) next[row.key] = row.value
        })
        setSettings(next)
      } catch {
        // Public settings are optional; keep the storefront usable with safe defaults.
        if (active) setSettings({})
      }
    }
    void loadSettings()
    return () => {
      active = false
    }
  }, [])

  useLayoutEffect(() => {
    const path = location.pathname
    const page = path === '/boutique'
      ? { title: "PRINTESSA · STUDIO 3D — Impression 3D en Algérie", description: "Design · Print · Create. Impression 3D et fabrication sur mesure en Algérie." }
      : path === '/boutique/produits'
        ? { title: "Boutique | PRINTESSA · STUDIO 3D", description: "Découvrez notre catalogue de produits imprimés en 3D et de créations sur mesure en Algérie." }
        : path === '/boutique/panier'
          ? { title: "Mon panier | PRINTESSA · STUDIO 3D", description: "Consultez les articles sélectionnés avant de passer votre commande." }
          : path === '/boutique/commande'
            ? { title: "Commander | PRINTESSA · STUDIO 3D", description: "Finalisez votre commande avec paiement à la livraison en Algérie." }
            : path === '/boutique/sur-mesure'
              ? { title: "Fabrication sur mesure | PRINTESSA · STUDIO 3D", description: "Décrivez votre projet et demandez une fabrication 3D sur mesure en Algérie." }
              : path === '/boutique/informations'
                ? { title: "Informations et politiques | PRINTESSA · STUDIO 3D", description: "Retrouvez les informations, conditions et politiques de la boutique." }
                : path.startsWith('/boutique/produits/')
                  ? { title: "Produit | PRINTESSA · STUDIO 3D", description: "Découvrez ce produit imprimé en 3D." }
                  : path.startsWith('/boutique/categories/')
                    ? { title: "Catégorie | PRINTESSA · STUDIO 3D", description: "Découvrez les produits de cette catégorie." }
                    : path.includes('/confirmation')
                      ? { title: "Confirmation de commande | PRINTESSA · STUDIO 3D", description: "Consultez le récapitulatif de votre commande." }
                      : path.includes('/suivi')
                        ? { title: "Suivi | PRINTESSA · STUDIO 3D", description: "Consultez le suivi de votre commande ou de votre demande." }
                        : { title: "PRINTESSA · STUDIO 3D", description: "Impression 3D et fabrication sur mesure en Algérie." }

    setPageSeo({
      title: page.title,
      description: page.description,
      canonicalUrl: `${window.location.origin}${path}`,
      noIndex:
        path === '/boutique/panier' ||
        path === '/boutique/commande' ||
        path === '/boutique/suivi' ||
        path.includes('/confirmation') ||
        path.endsWith('/suivi'),
    })
  }, [location.pathname])

  const telHref = toTelHref(settings.phone)
  const whatsappHref = toWhatsAppHref(settings.whatsapp || settings.phone)
  const mailHref = toMailtoHref(settings.email)

  // Les liens externes ne sont rendus que si l'URL est réellement http(s).
  const socials = Object.keys(SOCIAL_LABELS)
    .map((key) => ({ key, label: SOCIAL_LABELS[key], url: safeExternalUrl(settings[key]) }))
    .filter((social): social is { key: string; label: string; url: string } => Boolean(social.url))

  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    const term = searchTerm.trim()
    setSearchOpen(false)
    setMobileOpen(false)
    navigate(term ? `/boutique/produits?q=${encodeURIComponent(term)}` : '/boutique/produits')
  }

  return (
    <div className="storefront min-h-screen bg-charcoal-900 text-offwhite">
      <StoreExperienceControls />
      <header className="store-header sticky top-0 z-50 border-b border-charcoal-400/10 bg-charcoal-900/90 backdrop-blur-xl">
        <div className="store-header__inner mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/boutique" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
            <div className="store-brand-mark flex h-9 w-9 items-center justify-center rounded-lg bg-brand-red">
              <Printer className="h-5 w-5 text-white" />
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-bold tracking-wide text-offwhite">PRINTESSA · STUDIO 3D</div>
              <div className="text-[10px] font-medium tracking-widest text-charcoal-300">DESIGN · PRINT · CREATE</div>
            </div>
          </Link>

          <nav className="store-nav hidden items-center gap-8 md:flex">
            <NavLink to="/boutique" end className={navLinkClass}>
              Accueil
            </NavLink>
            <NavLink to="/boutique/produits" className={navLinkClass}>
              Boutique
            </NavLink>
            <NavLink to="/boutique/sur-mesure" className={navLinkClass}>
              Sur mesure
            </NavLink>
            <NavLink to="/boutique/suivi" className={navLinkClass}>
              Suivre ma commande
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/boutique/panier"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg text-charcoal-200 transition-colors hover:text-offwhite"
              aria-label={`Panier${count > 0 ? `, ${count} article(s)` : ''}`}
            >
              <ShoppingCart className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>
            <button
              className="btn-ghost hidden md:inline-flex"
              aria-label="Rechercher"
              aria-expanded={searchOpen}
              aria-controls="store-desktop-search"
              type="button"
              onClick={() => setSearchOpen((open) => !open)}
            >
              <Search className="h-5 w-5" />
            </button>
            <button
              ref={mobileMenuButtonRef}
              className="md:hidden"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={mobileOpen}
              aria-controls="store-mobile-navigation"
              type="button"
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <form id="store-desktop-search" onSubmit={submitSearch} className="hidden border-t border-charcoal-400/10 px-4 py-3 md:block" role="search">
            <div className="relative mx-auto max-w-3xl">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-400" />
              <input
                type="search"
                value={searchTerm}
                autoFocus
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Rechercher un produit..."
                aria-label="Rechercher un produit"
                className="input-field pl-10"
              />
            </div>
          </form>
        )}

        <nav id="store-mobile-navigation" aria-label="Navigation mobile" hidden={!mobileOpen} className="border-t border-charcoal-400/10 bg-charcoal-900 px-4 py-3 md:hidden">
            <form onSubmit={submitSearch} className="mb-2" role="search">
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Rechercher un produit..."
                aria-label="Rechercher un produit"
                className="input-field"
              />
            </form>
            <NavLink
              to="/boutique"
              end
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-charcoal-200"
            >
              Accueil
            </NavLink>
            <NavLink
              to="/boutique/produits"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-charcoal-200"
            >
              Boutique
            </NavLink>
            <NavLink
              to="/boutique/sur-mesure"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-charcoal-200"
            >
              Sur mesure
            </NavLink>
            <NavLink
              to="/boutique/suivi"
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-charcoal-200"
            >
              Suivre ma commande
            </NavLink>
        </nav>
      </header>

      <main className="store-main min-h-[calc(100vh-4rem)]">
        <Outlet />
      </main>

      <footer className="store-footer border-t border-charcoal-400/10 bg-charcoal-950 py-8">
        <div className="store-footer__inner mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="store-footer__feature">
            <div className="store-footer__feature-copy">
              <p className="catalog-eyebrow"><span /> L'ATELIER PRINTESSA</p>
              <h2>Les idées prennent <span>forme.</span></h2>
              <p>Un objet imaginé pour vous. Une pièce façonnée couche après couche. Une création qui n'appartient qu'à vous.</p>
            </div>
            <div className="store-footer__feature-actions">
              <Link to="/boutique/produits" className="btn-primary">Explorer les créations</Link>
              <Link to="/boutique/sur-mesure" className="btn-ghost">Imaginer une pièce <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className="store-footer__content flex flex-col items-center gap-4 text-center">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-red">
                <Printer className="h-4 w-4 text-white" />
              </div>
              <span className="text-sm font-bold tracking-wide">PRINTESSA · STUDIO 3D</span>
            </div>
            <p className="text-xs text-charcoal-400">DESIGN · PRINT · CREATE — From Imagination to Reality</p>
            <p className="text-xs text-charcoal-500">Algérie · Paiement à la livraison</p>
            {(telHref || whatsappHref || mailHref || socials.length > 0) && (
              <div className="flex flex-wrap items-center justify-center gap-3" aria-label="Contact et réseaux sociaux">
                {telHref && (
                  <a
                    href={telHref}
                    aria-label={`Appeler ${settings.phone}`}
                    title={`Téléphone : ${settings.phone}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-charcoal-400/20 bg-charcoal-900 text-charcoal-200 transition hover:border-brand-red hover:bg-brand-red hover:text-white"
                  >
                    <Phone className="h-5 w-5" aria-hidden="true" />
                  </a>
                )}
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Contacter sur WhatsApp"
                    title="WhatsApp"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-charcoal-400/20 bg-charcoal-900 text-charcoal-200 transition hover:border-brand-red hover:bg-brand-red hover:text-white"
                  >
                    <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  </a>
                )}
                {mailHref && (
                  <a
                    href={mailHref}
                    aria-label={`Envoyer un email à ${settings.email}`}
                    title={`Email : ${settings.email}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-charcoal-400/20 bg-charcoal-900 text-charcoal-200 transition hover:border-brand-red hover:bg-brand-red hover:text-white"
                  >
                    <Mail className="h-5 w-5" aria-hidden="true" />
                  </a>
                )}
                {socials.map((social) => {
                  const Icon = social.key === 'instagram_url'
                    ? Instagram
                    : social.key === 'facebook_url'
                      ? Facebook
                      : Music2
                  return (
                    <a
                      key={social.key}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Visiter ${social.label}`}
                      title={social.label}
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-charcoal-400/20 bg-charcoal-900 text-charcoal-200 transition hover:border-brand-red hover:bg-brand-red hover:text-white"
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </a>
                  )
                })}
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-4">
              <Link to="/boutique/suivi" className="text-xs text-charcoal-400 underline-offset-4 hover:text-offwhite hover:underline">
                Suivre ma commande
              </Link>
              <Link to="/boutique/informations" className="text-xs text-charcoal-400 underline-offset-4 hover:text-offwhite hover:underline">
                Informations et politiques
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
