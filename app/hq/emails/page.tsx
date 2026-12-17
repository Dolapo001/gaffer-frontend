'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { hqService, type EmailStatus } from '@/lib/services/hq.service'
import { Pager, Pill } from '@/components/hq/ui'
import { formatDateTime } from '@/lib/dates'

const STATUS: Record<EmailStatus, { label: string; tone: 'good' | 'bad' | 'neutral' }> = {
  sent: { label: 'Sent', tone: 'good' },
  failed: { label: 'Failed', tone: 'bad' },
  logged: { label: 'Not sent (no provider)', tone: 'neutral' },
}

const field = 'rounded-xl bg-gaffer-surface border border-gaffer-border px-3 py-2 font-body text-white'

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-gaffer-card border border-gaffer-border p-4">
      <p className="text-xs text-gaffer-muted font-body">{label}</p>
      <p className="font-chakra font-bold text-2xl">{value}</p>
    </div>
  )
}

/** Every email the app sends, with a live preview. */
function Templates() {
  const { data } = useQuery({ queryKey: ['hq', 'email-templates'], queryFn: hqService.emailTemplates })
  const [selected, setSelected] = useState<string | null>(null)
  const name = selected ?? data?.templates[0]?.name ?? null
  const { data: preview } = useQuery({ queryKey: ['hq', 'email-preview', name], queryFn: () => hqService.emailPreview(name!), enabled: !!name })
  const current = data?.templates.find((t) => t.name === name)

  return (
    <section className="rounded-2xl bg-gaffer-card border border-gaffer-border p-4 space-y-3">
      <div>
        <h2 className="font-display font-bold text-xl">Every email we send</h2>
        <p className="text-sm text-gaffer-muted font-body">All of these are sent automatically when the event happens. Pick one to preview it with sample details.</p>
      </div>
      <div className="grid md:grid-cols-[16rem_1fr] gap-4">
        <ul className="space-y-1 max-h-[640px] overflow-y-auto pr-1">
          {data?.templates.map((t) => (
            <li key={t.name}>
              <button
                onClick={() => setSelected(t.name)}
                className={`w-full text-left rounded-xl border px-3 py-2 ${t.name === name ? 'border-gaffer-orange bg-gaffer-surface' : 'border-transparent hover:bg-gaffer-surface'}`}
              >
                <span className="block font-body font-semibold text-sm">{t.label}</span>
                <span className="block text-xs text-gaffer-muted font-body">{t.audience}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="space-y-3 min-w-0">
          {current && (
            <dl className="grid sm:grid-cols-3 gap-2 text-sm font-body">
              <div><dt className="text-gaffer-muted">When</dt><dd>{current.when}</dd></div>
              <div><dt className="text-gaffer-muted">From</dt><dd>{current.from}@the-gaffer.com.ng</dd></div>
              <div><dt className="text-gaffer-muted">Subject</dt><dd className="break-words">{preview?.subject ?? '…'}</dd></div>
            </dl>
          )}
          {preview && (
            <iframe title={`Preview: ${current?.label ?? name}`} srcDoc={preview.html} sandbox="allow-same-origin" className="w-full h-[640px] rounded-xl border border-gaffer-border bg-[#181928]" />
          )}
        </div>
      </div>
    </section>
  )
}

/** Progress of the automatic one-time thank-you to organizers whose tournaments finished before launch. */
function PastOrganizers() {
  const { data, isLoading } = useQuery({ queryKey: ['hq', 'past-organizers'], queryFn: hqService.pastOrganizers })

  return (
    <section className="rounded-2xl bg-gaffer-card border border-gaffer-border p-4 space-y-3">
      <div>
        <h2 className="font-display font-bold text-xl">Thank-you to past organizers</h2>
        <p className="text-sm text-gaffer-muted font-body">
          Organizers whose tournaments finished before feedback emails existed get one &ldquo;Thank you for organizing with The Gaffer&rdquo; email with the feedback form. It goes out automatically, 25 an hour so our email provider never sees a big blast, and never twice to anyone.
        </p>
      </div>
      {isLoading || !data ? <p className="text-gaffer-muted font-body text-sm">Loading…</p> : (
        <>
          <p className="font-body text-sm">
            <span className="font-chakra font-bold text-lg">{data.sent}</span> thanked · <span className="font-chakra font-bold text-lg">{data.pending}</span> still to go
            {data.pending > 0 ? ` · about ${Math.ceil(data.pending / 25)} hour${Math.ceil(data.pending / 25) === 1 ? '' : 's'} left` : ' · all done'}
          </p>
          {data.organizers.length > 0 && (
            <details className="text-sm font-body">
              <summary className="cursor-pointer text-gaffer-muted">See who is next</summary>
              <ul className="mt-2 space-y-1">
                {data.organizers.map((o) => <li key={o.email}>{o.name ?? o.email} <span className="text-gaffer-muted">· {o.email} · {o.tournaments.join(', ')}</span></li>)}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  )
}

/** What went out, newest first. */
function Log() {
  const { data: templates } = useQuery({ queryKey: ['hq', 'email-templates'], queryFn: hqService.emailTemplates })
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useQuery({
    queryKey: ['hq', 'email-log', kind, status, page],
    queryFn: () => hqService.emailLog({ kind: kind || undefined, status: status || undefined, page }),
  })

  return (
    <section className="space-y-3">
      <h2 className="font-display font-bold text-xl">Sent emails</h2>
      {data && (
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Sent (30 days)" value={data.last30.sent} />
          <Stat label="Failed (30 days)" value={data.last30.failed} />
          <Stat label="Not sent, no provider (30 days)" value={data.last30.logged} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <select aria-label="Filter by email" value={kind} onChange={(e) => { setKind(e.target.value); setPage(1) }} className={field}>
          <option value="">All emails</option>
          {templates?.templates.map((t) => <option key={t.name} value={t.name}>{t.label}</option>)}
          <option value="test">Test copies</option>
        </select>
        <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className={field}>
          <option value="">Any status</option><option value="sent">Sent</option><option value="failed">Failed</option><option value="logged">Not sent</option>
        </select>
      </div>
      {isLoading ? <p className="text-gaffer-muted font-body">Loading…</p>
        : error || !data ? <p role="alert" className="text-red-400 font-body">Could not load the email log.</p>
        : data.emails.length === 0 ? <p className="text-gaffer-muted font-body">No emails yet.</p>
        : (
          <ul className="space-y-2">
            {data.emails.map((e) => (
              <li key={e.id} className="rounded-2xl bg-gaffer-card border border-gaffer-border p-3 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-body font-semibold text-sm break-words">{e.subject}</p>
                  <p className="text-xs text-gaffer-muted font-body break-all">{e.label} · to {e.to} · from {e.from === 'support' ? 'support@' : 'hello@'} · {formatDateTime(e.createdAt)}</p>
                  {e.error && <p className="text-xs text-red-400 font-body mt-1 break-words">{e.error}</p>}
                </div>
                <Pill label={STATUS[e.status].label} tone={STATUS[e.status].tone} />
              </li>
            ))}
          </ul>
        )}
      {data && <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />}
    </section>
  )
}

export default function HqEmailsPage() {
  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="font-display font-extrabold text-3xl">Emails</h1>
        <p className="text-sm text-gaffer-muted font-body">
          Every email is sent automatically when its event happens: sign-ups, password resets, invites, tournament days and finishes, fantasy deadlines and recaps, and your decisions on the Organisations page. Nothing here sends email; it shows what each one looks like and everything that went out.
        </p>
      </div>
      <Templates />
      <PastOrganizers />
      <Log />
    </div>
  )
}
