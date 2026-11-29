import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { AlertTriangle, Package, RefreshCw, Search } from 'lucide-react'
import { supabase, type Product, type Category } from '@/lib/supabase'
import ProductCard from '@/components/ProductCard'
import { sanitizeSearchTerm } from '@/lib/format'
import posthog, { isPostHogEnabled } from '@/lib/posthog'
import { setPageSeo } from '@/lib/seo'

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesFailed, setCategoriesFailed] = useState(false)
  const [categoriesRetry, setCategoriesRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  // La recherche du bandeau arrive par l'URL (?q=...), ce qui rend le résultat
  // partageable et gère correctement le bouton Précédent du navigateur.
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('q') ?? '')
  const [activeCategory, setActiveCategory] = useState<string>('')
  const requestSequence = useRef(0)

  useEffect(() => {
    let active = true
    const loadCategories = async () => {
      try {
        const { data: cats, error } = await supabase
          .from('categories')
          .select('*')
          .eq('is_active', true)
          .order('name')
        if (error) throw error
        if (active) {
          setCategories((cats as Category[]) ?? [])
          setCategoriesFailed(false)
        }
      } catch {
        if (active) {
          setCategories([])
          setCategoriesFailed(true)
        }
      }
    }
    void loadCategories()
    return () => {
      active = false
    }
  }, [categoriesRetry])

  useEffect(() => {
    setPageSeo({ title: 'Boutique | PRINTESSA · STUDIO 3D', description: 'Découvrez notre catalogue de produits imprimés en 3D et de créations sur mesure en Algérie.', canonicalUrl: `${window.location.origin}/boutique/produits` })
  }, [])

  const urlQuery = searchParams.get('q') ?? ''
  useEffect(() => {
    setSearch((current) => (current === urlQuery ? current : urlQuery))
  }, [urlQuery])

  // Évite une requête Supabase à chaque caractère saisi, sans retarder la mise à jour de l’URL.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedSearch(search), 280)
    return () => window.clearTimeout(timeoutId)
  }, [search])

  const loadProducts = useCallback(async () => {
    const requestId = ++requestSequence.current
    setLoading(true)
    setFailed(false)
    try {
      let query = supabase
        .from('products')
        .select('*, category:categories(*), product_images(*), product_options(id, values:product_option_values(is_active)), product_variants(stock_quantity,made_to_order,is_active)')
        .eq('status', 'published')
        .order('created_at', { ascending: false })

      if (activeCategory) query = query.eq('category_id', activeCategory)
      // La saisie est nettoyée pour protéger la syntaxe du filtre PostgREST.
      const term = sanitizeSearchTerm(debouncedSearch)
      if (term) query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`)

      const { data, error } = await query
      if (requestId !== requestSequence.current) return
      if (error) throw error
      setProducts((data as Product[]) ?? [])
      setFailed(false)
    } catch {
      if (requestId !== requestSequence.current) return
      setProducts([])
      setFailed(true)
    } finally {
      if (requestId === requestSequence.current) setLoading(false)
    }
  }, [activeCategory, debouncedSearch])

  useEffect(() => {
    void loadProducts()
    return () => {
      requestSequence.current += 1
    }
  }, [loadProducts])

  const primaryImage = (p: Product) => p.product_images?.find((img) => img.is_primary)?.image_url ?? p.product_images?.[0]?.image_url

  const applyCategoryFilter = (categoryId: string) => {
    setActiveCategory(categoryId)
    if (isPostHogEnabled) {
      posthog.capture('product_filter_applied', {
        filter_type: categoryId ? 'category' : 'all_products',
        category_id: categoryId || undefined,
      })
    }
  }

  const activeCategoryName = categories.find((category) => category.id === activeCategory)?.name

  return (
    <div className="catalog-page mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="catalog-heading">
        <div>
          <p className="catalog-eyebrow"><span /> COLLECTION PRINTESSA · 3D PRINTED</p>
          <h1>La boutique<span>.</span></h1>
          <p className="catalog-intro">Des créations pensées avec précision, fabriquées avec passion. Trouvez la pièce qui vous ressemble.</p>
        </div>
        <div className="catalog-index" aria-hidden="true">
          <span>COLLECTION</span>
          <strong>01</strong>
          <span>OBJETS · DESIGN · 3D</span>
        </div>
      </header>

      {categoriesFailed && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-red/30 bg-brand-red/10 px-4 py-3 text-sm text-brand-red-light">
          <span>Les catégories ne sont pas disponibles pour le moment. Le catalogue reste consultable.</span>
          <button type="button" onClick={() => setCategoriesRetry((value) => value + 1)} className="btn-secondary">
            Réessayer
          </button>
        </div>
      )}

      <section className="catalog-controls" aria-label="Recherche et filtres du catalogue">
        <div className="catalog-toolbar">
          <label className="catalog-search">
            <Search className="h-4 w-4" aria-hidden="true" />
            <input
              type="search"
              placeholder="Rechercher une création..."
              value={search}
              onChange={(e) => {
                const value = e.target.value
                setSearch(value)
                const next = new URLSearchParams(searchParams)
                if (value.trim()) next.set('q', value)
                else next.delete('q')
                setSearchParams(next, { replace: true })
              }}
              aria-label="Rechercher un produit"
            />
            <span className="catalog-search-shortcut" aria-hidden="true">⌕</span>
          </label>
          <div className="catalog-result-count" aria-live="polite">
            <strong>{loading ? '—' : products.length.toString().padStart(2, '0')}</strong>
            <span>{products.length === 1 ? 'CRÉATION' : 'CRÉATIONS'}</span>
          </div>
        </div>

        {categories.length > 0 && (
          <div className="catalog-filters" aria-label="Filtrer par catégorie">
            <button type="button"
              onClick={() => applyCategoryFilter('')}
              aria-pressed={!activeCategory}
              className={`catalog-filter ${!activeCategory ? 'is-active' : ''}`}
            >
              Toutes les créations
            </button>
            {categories.map((cat) => (
              <button type="button"
                key={cat.id}
                onClick={() => applyCategoryFilter(cat.id)}
                aria-pressed={activeCategory === cat.id}
                className={`catalog-filter ${activeCategory === cat.id ? 'is-active' : ''}`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
        {activeCategoryName && <p className="catalog-active-filter">Filtre actif : <strong>{activeCategoryName}</strong></p>}
      </section>

      {categories.length > 0 && (
        <nav aria-label="Pages des catégories" className="catalog-category-links">
          {categories.map((category) => (
            <Link key={category.id} to={`/boutique/categories/${category.slug}`}>
              {category.name}<span aria-hidden="true">↗</span>
            </Link>
          ))}
        </nav>
      )}

      {loading ? (
        <div className="products-loading" role="status" aria-busy="true">
          <Package className="h-8 w-8 animate-pulse text-brand-red" />
          <span>Les créations prennent forme…</span>
        </div>
      ) : failed ? (
        <div className="catalog-empty" role="alert">
          <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-brand-red" />
          <h2>Le catalogue est momentanément indisponible.</h2>
          <p>Vérifiez votre connexion puis réessayez.</p>
          <button type="button" onClick={() => void loadProducts()} className="btn-ghost mx-auto mt-4">
            <RefreshCw className="h-4 w-4" /> Réessayer
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="catalog-empty">
          <Package className="mx-auto mb-4 h-10 w-10 text-charcoal-500" />
          <h2>Aucune création pour le moment.</h2>
          <p>{search ? 'Essayez un autre terme ou retirez les filtres.' : 'De nouvelles pièces arrivent bientôt dans le studio.'}</p>
          {(search || activeCategory) && (
            <button type="button" onClick={() => { setSearch(''); setActiveCategory(''); setSearchParams({}, { replace: true }) }} className="btn-secondary mt-5">
              Effacer les filtres
            </button>
          )}
          <p className="mt-5 text-sm text-charcoal-400">Vous imaginez une pièce qui n’existe pas encore ?</p>
          <Link to="/boutique/sur-mesure" className="btn-primary mt-3">Parler de mon projet</Link>
        </div>
      ) : (
        <div className="catalog-grid">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} imageUrl={primaryImage(p)} />
          ))}
        </div>
      )}
      <div className="catalog-footnote"><span /> DESIGN · PRINT · CREATE <span /> FABRIQUÉ EN ALGÉRIE</div>
    </div>
  )

}
