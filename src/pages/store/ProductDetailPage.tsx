import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Package, Loader2, ShoppingCart, Check, ChevronLeft, ChevronRight, Maximize2, X, Image as ImageIcon, Box } from 'lucide-react'
import {
  supabase,
  type Product,
  type ProductImage,
  type ProductOption,
  type ProductVariant,
} from '@/lib/supabase'
import { formatDzd } from '@/lib/format'
import Viewer3D from '@/components/Viewer3D'
import { useCart } from '@/lib/cart'
import { setPageSeo } from '@/lib/seo'
import { storageObjectPath } from '@/lib/media'

export default function ProductDetailPage() {
  const { slug } = useParams()
  const [product, setProduct] = useState<Product | null>(null)
  const [images, setImages] = useState<ProductImage[]>([])
  const [options, setOptions] = useState<ProductOption[]>([])
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [activeImage, setActiveImage] = useState<string | null>(null)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const [mediaMode, setMediaMode] = useState<'photos' | '3d'>('photos')
  const [modelSrc, setModelSrc] = useState<string | null>(null)
  const [modelLoading, setModelLoading] = useState(false)
  const [modelLoadError, setModelLoadError] = useState(false)
  const [imageFullscreen, setImageFullscreen] = useState(false)
  const fullscreenTriggerRef = useRef<HTMLButtonElement>(null)
  const fullscreenCloseRef = useRef<HTMLButtonElement>(null)
  const [selectedColor, setSelectedColor] = useState<string | null>(null)
  const [selection, setSelection] = useState<Record<string, string>>({})
  const [added, setAdded] = useState(false)
  const [cartLimitError, setCartLimitError] = useState<string | null>(null)
  const { add } = useCart()

  useEffect(() => {
    let active = true
    if (!slug) {
      setProduct(null)
      setLoading(false)
      return
    }

    ;(async () => {
      setLoading(true)
      setLoadError(null)
      setProduct(null)
      setImages([])
      setFailedImages({})
      setOptions([])
      setVariants([])
      setSelection({})
      setSelectedColor(null)
      try {
        const { data, error: productError } = await supabase
          .from('products')
          .select('*, category:categories(*)')
          .eq('slug', slug)
          .eq('status', 'published')
          .maybeSingle()

        if (productError) throw productError
        if (!data) return

        const p = data as Product
        const [imageResult, optionResult, variantResult] = await Promise.all([
          supabase.from('product_images').select('*').eq('product_id', p.id).order('sort_order'),
          supabase
            .from('product_options')
            .select('*, values:product_option_values(*)')
            .eq('product_id', p.id)
            .order('sort_order'),
          supabase
            .from('product_variants')
            .select('*, values:product_variant_values(option_value_id)')
            .eq('product_id', p.id)
            .eq('is_active', true),
        ])

        const queryError = imageResult.error || optionResult.error || variantResult.error
        if (queryError) throw queryError

        if (!active) return
        const imgList = (imageResult.data as ProductImage[]) ?? []
        const optionList = ((optionResult.data as ProductOption[]) ?? []).map((option) => ({
          ...option,
          values: [...(option.values ?? [])]
            .filter((value) => value.is_active)
            .sort((a, b) => a.sort_order - b.sort_order || a.value.localeCompare(b.value)),
        }))

        setProduct(p)
        setImages(imgList)
        const primary = imgList.find((image) => image.is_primary) ?? imgList[0]
        setActiveImage(primary?.image_url ?? null)
        setMediaMode(imgList.length > 0 ? 'photos' : p.model_url ? '3d' : 'photos')
        setOptions(optionList)
        setVariants((variantResult.data as ProductVariant[]) ?? [])
        // Let the customer choose each option in sequence; never preselect a value.
        if (p.available_colors?.length > 0) setSelectedColor(p.available_colors[0])
      } catch {
        if (active) setLoadError('Impossible de charger ce produit. Vérifiez votre connexion puis réessayez.')
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [slug, reloadKey])

  useEffect(() => {
    let active = true
    setModelSrc(null)
    setModelLoadError(false)

    if (!product?.model_url) {
      setModelLoading(false)
      return
    }

    const path = storageObjectPath(product.model_url, 'product-models')
    if (!path) {
      setModelLoading(false)
      setModelLoadError(true)
      return
    }

    setModelLoading(true)
    const loadSignedModel = async () => {
      try {
        const { data, error } = await supabase.storage
          .from('product-models')
          .createSignedUrl(path, 60 * 60)
        if (error || !data?.signedUrl) throw error ?? new Error('Signed model URL unavailable')
        if (active) setModelSrc(data.signedUrl)
      } catch {
        if (active) setModelLoadError(true)
      } finally {
        if (active) setModelLoading(false)
      }
    }
    void loadSignedModel()

    return () => {
      active = false
    }
  }, [product?.id, product?.model_url])

  useEffect(() => {
    if (!imageFullscreen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    fullscreenCloseRef.current?.focus()

    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setImageFullscreen(false)
      } else if (event.key === 'Tab') {
        // The lightbox contains one action; keep keyboard focus inside it.
        event.preventDefault()
        fullscreenCloseRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleDialogKeyDown)
    return () => {
      window.removeEventListener('keydown', handleDialogKeyDown)
      document.body.style.overflow = previousOverflow
      fullscreenTriggerRef.current?.focus()
    }
  }, [imageFullscreen])

  useEffect(() => {
    if (!product) return
    const description = product.seo_description?.trim() || product.description?.trim() || `${product.name} — disponible chez PRINTESSA en Algérie.`
    const image = images.find((item) => item.is_primary)?.image_url ?? images[0]?.image_url ?? undefined
    setPageSeo({
      title: product.seo_title?.trim() || `${product.name} | PRINTESSA`,
      description,
      keywords: product.seo_keywords ?? [],
      canonicalUrl: `${window.location.origin}/boutique/produits/${encodeURIComponent(product.slug)}`,
      imageUrl: image,
      type: 'product',
    })
  }, [product, images])

  const selectableOptions = useMemo(
    () => options.filter((option) => (option.values ?? []).length > 0),
    [options]
  )

  // Options are presented progressively: choose the first option (e.g. Forme),
  // then only values belonging to real variants matching the previous choices.
  const nextOptionIndex = selectableOptions.findIndex((option) => !selection[option.id])
  const visibleOptionCount = nextOptionIndex === -1 ? selectableOptions.length : nextOptionIndex + 1

  const matchedVariant = useMemo(() => {
    if (selectableOptions.length === 0) return null
    const chosen = selectableOptions.map((option) => selection[option.id])
    if (chosen.some((valueId) => !valueId)) return null

    return (
      variants.find((variant) => {
        const valueIds = (variant.values ?? []).map((item) => item.option_value_id)
        return valueIds.length === chosen.length && chosen.every((valueId) => valueIds.includes(valueId))
      }) ?? null
    )
  }, [selectableOptions, selection, variants])

  const isOptionValueAvailable = (optionIndex: number, valueId: string) => {
    const required = selectableOptions
      .slice(0, optionIndex)
      .map((option) => selection[option.id])
      .filter(Boolean)
    return variants.some((variant) => {
      const ids = (variant.values ?? []).map((item) => item.option_value_id)
      return ids.includes(valueId) && required.every((selectedId) => ids.includes(selectedId))
    })
  }

  const selectOptionValue = (optionIndex: number, valueId: string) => {
    const option = selectableOptions[optionIndex]
    setSelection((previous) => {
      const next = { ...previous, [option.id]: valueId }
      selectableOptions.slice(optionIndex + 1).forEach((laterOption) => delete next[laterOption.id])
      return next
    })
  }

  useEffect(() => {
    if (!product?.id) return
    if (matchedVariant?.image_url) {
      setActiveImage(matchedVariant.image_url)
      setMediaMode('photos')
      return
    }
    const selectedOptionImage = [...selectableOptions]
      .reverse()
      .map((option) => option.values?.find((value) => value.id === selection[option.id])?.image_url)
      .find(Boolean)
    if (selectedOptionImage) {
      setActiveImage(selectedOptionImage)
      setMediaMode('photos')
      return
    }
    const primary = images.find((image) => image.is_primary) ?? images[0]
    setActiveImage(primary?.image_url ?? null)
  }, [matchedVariant?.id, matchedVariant?.image_url, product?.id, images, selection, selectableOptions])

  if (loading) {
    return (
      <div role="status" aria-label="Chargement du produit" className="flex min-h-64 items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-brand-red" />
        <span className="sr-only">Chargement du produit…</span>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center">
        <p role="alert" className="mb-4 text-sm text-brand-red-light">{loadError}</p>
        <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="btn-primary">
          Réessayer
        </button>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center">
        <Package className="mx-auto mb-4 h-12 w-12 text-charcoal-500" />
        <h1 className="text-xl font-semibold text-offwhite">Produit introuvable</h1>
        <Link to="/boutique/produits" className="btn-primary mt-6">
          <ArrowLeft className="h-4 w-4" />
          Retour à la boutique
        </Link>
      </div>
    )
  }

  const madeToOrder = matchedVariant?.made_to_order ?? product.made_to_order
  const stockQuantity = matchedVariant?.stock_quantity ?? product.stock_quantity
  const displayPrice = matchedVariant?.price_dzd ?? product.price_dzd
  const allOptionsSelected = selectableOptions.every((option) => Boolean(selection[option.id]))
  const combinationAvailable = selectableOptions.length === 0 || (allOptionsSelected && matchedVariant !== null)
  const inStock = combinationAvailable && (madeToOrder || stockQuantity > 0)

  const selectedVariantLabel = matchedVariant
    ? matchedVariant.label ??
      selectableOptions
        .map((option) => `${option.name}: ${option.values?.find((value) => value.id === selection[option.id])?.value ?? ''}`)
        .filter(Boolean)
        .join(' · ') ??
      null
    : null

  const handleAddToCart = () => {
    if (!product || !inStock) return
    const accepted = add({
      productId: product.id,
      variantId: matchedVariant?.id ?? null,
      slug: product.slug,
      name: product.name,
      variantLabel: selectedVariantLabel || null,
      selectedColor: selectableOptions.length === 0 ? selectedColor : null,
      unitPriceDzd: displayPrice,
      imageUrl: activeImage,
    })
    if (!accepted) {
      setCartLimitError('Votre panier contient déjà 20 références différentes. Retirez un article avant d’en ajouter un autre.')
      return
    }
    setCartLimitError(null)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 3000)
  }

  return (
    <div className="product-detail-shell mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/boutique/produits" className="btn-ghost mb-6">
        <ArrowLeft className="h-4 w-4" />
        Retour
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="product-detail-gallery product-gallery space-y-4" aria-label="Photos et aperçu du produit">
          {product.model_url && images.length > 0 && (
            <div className="product-media-switch flex gap-2 rounded-xl border border-charcoal-400/15 bg-charcoal-800/60 p-1" role="group" aria-label="Mode d’affichage du produit">
              <button type="button" onClick={() => setMediaMode('photos')} aria-pressed={mediaMode === 'photos'} className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${mediaMode === 'photos' ? 'bg-brand-red text-white' : 'text-charcoal-300 hover:text-white'}`}>
                <ImageIcon className="h-4 w-4" /> Photos
              </button>
              <button type="button" onClick={() => setMediaMode('3d')} aria-pressed={mediaMode === '3d'} className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${mediaMode === '3d' ? 'bg-brand-red text-white' : 'text-charcoal-300 hover:text-white'}`}>
                <Box className="h-4 w-4" /> Vue 3D
              </button>
            </div>
          )}

          {mediaMode === '3d' && product.model_url ? (
            modelSrc ? (
              <Viewer3D src={modelSrc} poster={activeImage ?? undefined} alt={product.name} />
            ) : (
              <div className="flex aspect-square items-center justify-center rounded-xl border border-charcoal-400/15 bg-charcoal-800">
                {modelLoading ? <Loader2 className="h-8 w-8 animate-spin text-brand-red" /> : <p role="status" className="px-6 text-center text-sm text-charcoal-400">{modelLoadError ? 'Impossible de charger le modèle 3D. Réessayez plus tard.' : 'Le modèle 3D n’est pas disponible pour le moment.'}</p>}
              </div>
            )
          ) : activeImage && !failedImages[activeImage] ? (
            <div className="product-main-image group relative aspect-square overflow-hidden rounded-xl border border-charcoal-400/15 bg-charcoal-800">
              <img src={activeImage} alt={product.name} onError={() => { setFailedImages((current) => ({ ...current, [activeImage]: true })); setImageFullscreen(false) }} className="h-full w-full object-contain" />
              {images.length > 1 && (
                <>
                  <button type="button" onClick={() => { const index = images.findIndex((img) => img.image_url === activeImage); const currentIndex = index < 0 ? 0 : index; setActiveImage(images[(currentIndex - 1 + images.length) % images.length].image_url) }} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-2 text-white" aria-label="Photo précédente"><ChevronLeft className="h-5 w-5" /></button>
                  <button type="button" onClick={() => { const index = images.findIndex((img) => img.image_url === activeImage); const currentIndex = index < 0 ? 0 : index; setActiveImage(images[(currentIndex + 1) % images.length].image_url) }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/65 p-2 text-white" aria-label="Photo suivante"><ChevronRight className="h-5 w-5" /></button>
                </>
              )}
              <button ref={fullscreenTriggerRef} type="button" onClick={() => setImageFullscreen(true)} className="absolute bottom-3 right-3 rounded-lg bg-black/65 p-2 text-white" aria-label="Agrandir la photo"><Maximize2 className="h-4 w-4" /></button>
            </div>
          ) : activeImage && failedImages[activeImage] ? (
            <div className="flex aspect-square flex-col items-center justify-center gap-3 rounded-xl border border-charcoal-400/15 bg-charcoal-800">
              <Package className="h-12 w-12 text-charcoal-600" />
              <p className="text-xs text-charcoal-400">Cette photo n’est plus disponible</p>
            </div>
          ) : product.model_url ? (
            modelSrc ? (
              <Viewer3D src={modelSrc} alt={product.name} />
            ) : (
              <div className="flex aspect-square items-center justify-center rounded-xl border border-charcoal-400/15 bg-charcoal-800">
                {modelLoading ? <Loader2 className="h-8 w-8 animate-spin text-brand-red" /> : <p role="status" className="px-6 text-center text-sm text-charcoal-400">{modelLoadError ? 'Impossible de charger le modèle 3D. Réessayez plus tard.' : 'Le modèle 3D n’est pas disponible pour le moment.'}</p>}
              </div>
            )
          ) : (
            <div className="flex aspect-square flex-col items-center justify-center gap-3 rounded-xl border border-charcoal-400/15 bg-charcoal-800">
              <Package className="h-12 w-12 text-charcoal-600" />
              <p className="text-xs text-charcoal-400">Aperçu photo indisponible</p>
            </div>
          )}

          {images.length > 0 && mediaMode === 'photos' && (
            <div className="product-thumbnails grid grid-cols-4 gap-2 sm:grid-cols-5">
              {images.map((img) => (
                <button key={img.id} type="button" onClick={() => setActiveImage(img.image_url)} aria-label={`Afficher ${img.alt_text || 'la photo'}`} aria-pressed={activeImage === img.image_url} className={`aspect-square overflow-hidden rounded-lg border-2 transition-colors ${activeImage === img.image_url ? 'border-brand-red' : 'border-transparent hover:border-charcoal-400'}`}>
                  {failedImages[img.image_url] ? <Package className="h-7 w-7 text-charcoal-500" aria-hidden="true" /> : <img src={img.image_url} alt={img.alt_text ?? product.name} loading="lazy" onError={() => setFailedImages((current) => ({ ...current, [img.image_url]: true }))} className="h-full w-full object-cover" />}
                </button>
              ))}
            </div>
          )}
          {imageFullscreen && activeImage && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4" role="dialog" aria-modal="true" aria-label="Aperçu de la photo" onClick={() => setImageFullscreen(false)}>
              <button ref={fullscreenCloseRef} type="button" onClick={() => setImageFullscreen(false)} className="absolute right-4 top-4 rounded-full bg-charcoal-800 p-3 text-white" aria-label="Fermer l’aperçu"><X className="h-5 w-5" /></button>
              <img src={activeImage} alt={product.name} className="max-h-full max-w-full object-contain" onClick={(event) => event.stopPropagation()} />
            </div>
          )}
        </section>

        <section className="product-detail-info product-info space-y-6">
          <div className="product-info-heading">
            <p className="catalog-eyebrow"><span /> PIÈCE DU STUDIO · PRINTESSA · 3D</p>
            {product.category && (
              <span className="text-xs font-medium tracking-wide text-brand-red uppercase">
                {product.category.name}
              </span>
            )}
            <h1 className="product-info-title mt-1 text-3xl font-bold text-offwhite">{product.name}</h1>
            <div className="mt-3 flex items-center gap-3">
              <span className="text-2xl font-bold text-offwhite">{formatDzd(displayPrice)}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  inStock ? 'bg-green-600/20 text-green-400' : 'bg-brand-red/20 text-brand-red-light'
                }`}
              >
                {!combinationAvailable ? 'Combinaison indisponible' : madeToOrder ? 'Sur commande' : inStock ? 'En stock' : 'Épuisé'}
              </span>
            </div>
          </div>

          {product.description && (
            <div className="text-sm leading-relaxed text-charcoal-300 whitespace-pre-line">
              {product.description}
            </div>
          )}

          {selectableOptions.slice(0, visibleOptionCount).map((option, optionIndex) => {
            const availableValues = (option.values ?? []).filter((value) =>
              isOptionValueAvailable(optionIndex, value.id)
            )
            return (
              <div key={option.id} className="rounded-xl border border-charcoal-400/15 bg-charcoal-800/30 p-4">
                <h3 className="mb-2 text-sm font-semibold text-offwhite">
                  {optionIndex + 1}. {option.name}
                </h3>
                <div className="flex flex-wrap gap-2" role="group" aria-label={`Choisir ${option.name}`}>
                  {availableValues.map((value) => (
                    <button
                      key={value.id}
                      type="button"
                      onClick={() => selectOptionValue(optionIndex, value.id)}
                      aria-pressed={selection[option.id] === value.id}
                      className={`rounded-lg border px-4 py-2 text-sm font-medium transition-all ${
                        selection[option.id] === value.id
                          ? 'border-brand-red bg-brand-red/10 text-brand-red-light'
                          : 'border-charcoal-400/20 text-charcoal-300 hover:border-charcoal-300'
                      }`}
                    >
                      {value.image_url && <img src={value.image_url} alt="" onError={(event) => { event.currentTarget.hidden = true }} className="mb-1 h-10 w-10 rounded-md object-cover" />}
                      {value.value}
                    </button>
                  ))}
                  {availableValues.length === 0 && (
                    <p className="text-xs text-charcoal-400">Aucune valeur disponible pour cette sélection.</p>
                  )}
                </div>
              </div>
            )
          })}

          {selectableOptions.length === 0 && product.available_colors.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-offwhite">Couleurs disponibles</h3>
              <div className="flex flex-wrap gap-2">
                {product.available_colors.map((color) => (
                  <button type="button"
                    key={color}
                    aria-pressed={selectedColor === color}
                    onClick={() => setSelectedColor(color)}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium transition-all ${
                      selectedColor === color
                        ? 'border-brand-red bg-brand-red/10 text-brand-red-light'
                        : 'border-charcoal-400/20 text-charcoal-300 hover:border-charcoal-300'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="product-specs grid grid-cols-2 gap-4 rounded-xl border border-charcoal-400/15 bg-charcoal-800/50 p-4">
            {product.material && (
              <div>
                <span className="text-xs text-charcoal-400">Matière</span>
                <p className="text-sm font-medium text-offwhite">{product.material}</p>
              </div>
            )}
            {product.dimensions && (
              <div>
                <span className="text-xs text-charcoal-400">Dimensions</span>
                <p className="text-sm font-medium text-offwhite">{product.dimensions}</p>
              </div>
            )}
            {product.weight_g && (
              <div>
                <span className="text-xs text-charcoal-400">Poids</span>
                <p className="text-sm font-medium text-offwhite">{product.weight_g} g</p>
              </div>
            )}
            {product.production_lead_days != null && (
              <div>
                <span className="text-xs text-charcoal-400">Délai de production</span>
                <p className="text-sm font-medium text-offwhite">{product.production_lead_days} jours</p>
              </div>
            )}
          </div>

          <div className="product-purchase flex flex-col gap-2">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!inStock || (selectableOptions.length > 0 && !allOptionsSelected)}
                className="btn-primary flex-1"
              >
                <ShoppingCart className="h-4 w-4" />
                {!allOptionsSelected && selectableOptions.length > 0 ? 'Choisissez les options' : inStock ? 'Ajouter au panier' : combinationAvailable ? 'Indisponible' : 'Combinaison indisponible'}
              </button>
              <Link to="/boutique/panier" className="btn-secondary">
                Voir le panier
              </Link>
            </div>
            {cartLimitError && (
              <p role="alert" className="text-sm text-brand-red-light">{cartLimitError}</p>
            )}
            {added && (
              <p role="status" className="text-sm text-green-400">
                Ajouté au panier.
              </p>
            )}
          </div>

          <div className="product-promise rounded-xl border border-charcoal-400/15 bg-charcoal-800/30 p-4">
            <div className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-500" />
              <p className="text-xs text-charcoal-300">
                Paiement à la livraison disponible partout en Algérie. Livraison à domicile et points relais.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
