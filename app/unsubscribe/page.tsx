'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { unsubscribeFromEmails } from '@/lib/services/auth.service'
import { GradientButton } from '@/components/GradientButton'
import { CheckCircle, AlertCircle, MailX } from 'lucide-react'

// Opened from the Unsubscribe link in feedback emails. It asks before unsubscribing,
// because some mail apps open every link in an email to scan it.
function UnsubscribeForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const u = searchParams.get('u')
  const t = searchParams.get('t')

  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onConfirm = async () => {
    if (!u || !t) return
    setLoading(true)
    setError(null)
    try {
      await unsubscribeFromEmails(u, t)
      setDone(true)
    } catch {
      setError('This unsubscribe link is not valid. Please use the link from your most recent email.')
    } finally {
      setLoading(false)
    }
  }

  const invalid = !u || !t
  const Icon = done ? CheckCircle : invalid ? AlertCircle : MailX
  const tone = done
    ? { ring: 'bg-green-500/10 border-green-500/30', icon: 'text-green-400' }
    : invalid
      ? { ring: 'bg-red-500/10 border-red-500/30', icon: 'text-red-400' }
      : { ring: 'bg-orange-500/10 border-orange-500/30', icon: 'text-orange-400' }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col items-center justify-center text-center gap-5 max-w-sm mx-auto"
    >
      <div className={`w-16 h-16 rounded-full border flex items-center justify-center ${tone.ring}`}>
        <Icon size={32} className={tone.icon} />
      </div>
      <div>
        <h2 className="font-display font-bold text-2xl text-white mb-2">
          {done ? "You're unsubscribed" : invalid ? 'Invalid link' : 'Unsubscribe from Gaffer emails?'}
        </h2>
        <p className="font-body text-gaffer-muted text-sm leading-relaxed">
          {done
            ? "We won't send you feedback requests or other non-essential emails. You'll still get account emails, like password resets."
            : invalid
              ? 'This unsubscribe link is incomplete. Please use the link from your most recent email.'
              : "You'll stop getting feedback requests and other non-essential emails. Account emails, like password resets, still go out."}
        </p>
      </div>
      {error && (
        <div className="w-full px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-body">
          {error}
        </div>
      )}
      {done || invalid ? (
        <GradientButton onClick={() => router.push('/')}>Go to The Gaffer</GradientButton>
      ) : (
        <GradientButton onClick={onConfirm} loading={loading}>
          Unsubscribe
        </GradientButton>
      )}
    </motion.div>
  )
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen bg-gaffer-bg flex flex-col px-6 py-12">
      <Suspense fallback={<div className="flex-1" />}>
        <UnsubscribeForm />
      </Suspense>
    </div>
  )
}
