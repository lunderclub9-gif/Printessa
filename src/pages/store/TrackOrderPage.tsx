import { useRef, useState } from 'react'
import { Loader2, Search } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatDzd } from '@/lib/format'
import {
  DELIVERY_METHOD_LABELS,
  normalizeAlgerianPhone,
  orderErrorMessage,
  orderStatusLabel,
  type TrackedOrder,
} from '@/lib/checkout'

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState<TrackedOrder | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const requestSequence = useRef(0)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setOrder(null)

    const normalized = normalizeAlgerianPhone(phone)
    if (!normalized) {
      setError('Numéro de téléphone algérien invalide.')
      return
    }

    const sequence = ++requestSequence.current
    setLoading(true)
    try {
      const { data, error: rpcError } = await supabase.rpc('track_order', {
        p_order_number: orderNumber.trim(),
        p_phone: normalized,
      })

      if (sequence !== requestSequence.current) return
      if (rpcError || !data) {
        setError(
          orderErrorMessage(rpcError?.message, 'Aucune commande ne correspond à ces informations.')
        )
        return
      }
      setOrder(data as TrackedOrder)
    } catch {
      if (sequence === requestSequence.current) {
        setError('Connexion interrompue. Vérifiez votre connexion puis réessayez.')
      }
    } finally {
      if (sequence === requestSequence.current) setLoading(false)
    }
  }

  return (
    <div className="track-order-page mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <p className="catalog-eyebrow"><span /> APRÈS VOTRE COMMANDE · PRINTESSA</p>
      <h1 className="track-order-title">Votre commande.<br /><span>En chemin.</span></h1>
      <p className="mt-2 text-sm text-charcoal-400">
        Saisissez votre numéro de commande et le téléphone utilisé lors de la commande.
      </p>

      <form onSubmit={handleSubmit} aria-busy={loading} className="track-order-form admin-card mt-6 space-y-4">
        <label className="block">
          <span className="label-text">Numéro de commande</span>
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
            className="input-field font-mono"
            placeholder="Votre numéro de commande"
          />
        </label>
        <label className="block">
          <span className="label-text">Téléphone</span>
          <input
            type="tel"
            required
            inputMode="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="input-field"
            placeholder="0550 12 34 56"
          />
        </label>

        {error && (
          <p role="alert" aria-live="assertive" className="rounded-lg border border-brand-red/30 bg-brand-red/10 px-4 py-3 text-sm text-brand-red-light">
            {error}
          </p>
        )}

        <button type="submit" disabled={loading} aria-busy={loading} className="btn-primary w-full">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Recherche…</> : <><Search className="h-4 w-4" /> Rechercher</>}
        </button>
      </form>

      {order && (
        <div className="track-order-result admin-card mt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-sm text-offwhite">{order.order_number}</h2>
            <span className="rounded-full bg-charcoal-700 px-3 py-1 text-xs text-offwhite">
              {orderStatusLabel(order.status)}
            </span>
          </div>
          <p className="text-sm text-charcoal-300">
            {order.items_count} article{order.items_count > 1 ? 's' : ''} ·{' '}
            {formatDzd(order.total_dzd)} à la livraison
          </p>
          <p className="text-sm text-charcoal-300">
            {DELIVERY_METHOD_LABELS[order.delivery_method] ?? order.delivery_method} —{' '}
            {order.commune}, wilaya de {order.wilaya}
          </p>
          <p className="text-xs text-charcoal-500">
            Pour le détail complet, utilisez le lien reçu à la confirmation de la commande.
          </p>
        </div>
      )}
    </div>
  )
}
