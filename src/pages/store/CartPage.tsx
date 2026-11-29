import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Minus, Package, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { useCart } from '@/lib/cart'
import { formatDzd } from '@/lib/format'
import { MAX_ORDER_LINES } from '@/lib/cart-storage'

export default function CartPage() {
  const { items, subtotal, setQuantity, remove } = useCart()
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})

  return (
    <div className="cart-page mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="cart-heading"><p className="catalog-eyebrow"><span /> VOTRE SÉLECTION · PRINTESSA</p><h1>Votre panier<span>.</span></h1><p>Les pièces que vous avez choisies, réunies au même endroit.</p><div className="cart-heading__count" aria-live="polite">{items.length.toString().padStart(2, "0")} ARTICLE{items.length > 1 ? "S" : ""}</div></header>

      {items.length === 0 ? (
        <div className="cart-empty card py-16 text-center">
          <ShoppingCart className="mx-auto mb-4 h-12 w-12 text-charcoal-500" />
          <p className="text-charcoal-300">Votre panier est vide.</p>
          <Link to="/boutique/produits" className="btn-primary mt-6">
            Découvrir la boutique
          </Link>
        </div>
      ) : (
        <div className="cart-content">
          {items.length > MAX_ORDER_LINES && (
            <div role="alert" className="cart-alert admin-feedback admin-feedback-error">
              Votre panier contient {items.length} références différentes. Une commande ne peut
              contenir que {MAX_ORDER_LINES} références. Retirez-en {items.length - MAX_ORDER_LINES}
              avant de continuer.
            </div>
          )}
          <div className="space-y-3">
            {items.map((line) => (
              <div key={line.key} className="cart-line card flex gap-4 p-4">
                <div className="cart-line__image h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-charcoal-800">
                  {line.imageUrl && !failedImages[line.key] ? (
                    <img
                      src={line.imageUrl}
                      alt={line.name}
                      loading="lazy"
                      onError={() => setFailedImages((current) => ({ ...current, [line.key]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center" role="img" aria-label="Image du produit indisponible">
                      <Package className="h-7 w-7 text-charcoal-500" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <Link
                    to={`/boutique/produits/${line.slug}`}
                    className="text-sm font-semibold text-offwhite hover:text-brand-red"
                  >
                    {line.name}
                  </Link>
                  {line.variantLabel && (
                    <p className="text-xs text-charcoal-400">{line.variantLabel}</p>
                  )}
                  {line.selectedColor && (
                    <p className="text-xs text-charcoal-400">Couleur : {line.selectedColor}</p>
                  )}
                  <p className="mt-1 text-sm text-charcoal-300">{formatDzd(line.unitPriceDzd)}</p>

                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex items-center rounded-lg border border-charcoal-400/20">
                      <button
                        type="button"
                        onClick={() => setQuantity(line.key, line.quantity - 1)}
                        className="p-2 text-charcoal-300 hover:text-offwhite"
                        aria-label={`Réduire la quantité de ${line.name}`}
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-8 text-center text-sm text-offwhite">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(line.key, line.quantity + 1)}
                        className="p-2 text-charcoal-300 hover:text-offwhite"
                        aria-label={`Augmenter la quantité de ${line.name}`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => remove(line.key)}
                      className="inline-flex items-center gap-1 text-xs text-charcoal-400 hover:text-brand-red"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Retirer
                    </button>
                  </div>
                </div>

                <div className="text-right text-sm font-semibold text-offwhite">
                  {formatDzd(line.unitPriceDzd * line.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div className="cart-summary card p-4">
            <div className="flex items-center justify-between text-sm text-charcoal-300">
              <span>Sous-total</span>
              <span className="text-base font-semibold text-offwhite">{formatDzd(subtotal)}</span>
            </div>
            <p className="mt-2 text-xs text-charcoal-500">
              Les frais de livraison sont calculés à l'étape suivante, selon votre wilaya et votre
              commune. Le montant final est recalculé par la boutique.
            </p>
          </div>

          <div className="cart-actions flex flex-col gap-3 sm:flex-row sm:justify-between">
            <Link to="/boutique/produits" className="btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Continuer mes achats
            </Link>
            {items.length > MAX_ORDER_LINES ? (
              <button type="button" disabled className="btn-primary opacity-50">
                Réduisez votre panier pour commander
              </button>
            ) : (
              <Link to="/boutique/commande" className="btn-primary">
                Passer la commande
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
