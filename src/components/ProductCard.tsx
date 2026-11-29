import { useState } from 'react'
import { ArrowUpRight, Package } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Product } from '@/lib/supabase'
import { formatDzd } from '@/lib/format'
import posthog, { isPostHogEnabled } from '@/lib/posthog'
import { getProductAvailability } from '@/lib/product-availability'

type Props = {
  product: Product
  imageUrl?: string
}

export default function ProductCard({ product, imageUrl }: Props) {
  const [imageFailed, setImageFailed] = useState(false)
  const { available, label: availabilityLabel } = getProductAvailability(product)

  return (
    <Link
      to={`/boutique/produits/${product.slug}`}
      onClick={() => {
        if (isPostHogEnabled) {
          posthog.capture('product_selected', {
            product_id: product.id,
            category_id: product.category_id,
            made_to_order: product.made_to_order,
          })
        }
      }}
      className="product-card group card"
    >
      <div className="product-card__media">
        {imageUrl && !imageFailed ? (
          <img
            src={imageUrl}
            alt={product.name}
            onError={() => setImageFailed(true)}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="product-card__placeholder">
            <Package className="h-10 w-10" aria-hidden="true" />
            <span>Création 3D</span>
          </div>
        )}
        <span className={`product-card__availability ${available ? 'is-available' : 'is-unavailable'}`}>
          <span aria-hidden="true" className="product-card__availability-dot" />
          {availabilityLabel}
        </span>
        <span className="product-card__open" aria-hidden="true">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
      <div className="product-card__body">
        <div className="flex min-h-4 items-center justify-between gap-2">
          {product.category ? (
            <span className="product-card__category">{product.category.name}</span>
          ) : <span className="product-card__category">PRINTESSA</span>}
        </div>
        <h3 className="product-card__title">{product.name}</h3>
        <div className="product-card__footer">
          <span className="product-card__price">{formatDzd(product.price_dzd)}</span>
          <span className="product-card__discover">Découvrir <ArrowUpRight className="h-3.5 w-3.5" /></span>
        </div>
      </div>
    </Link>
  )
}
