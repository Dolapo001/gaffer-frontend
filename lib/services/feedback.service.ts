import { api } from '@/lib/api'

// The Gaffer feedback form. The signed link from the email (u, c, t) is the only credential.

export type UseAgain = 'yes' | 'maybe' | 'no'

export interface FeedbackLink {
  u: string
  c?: string
  t: string
}

export interface FeedbackAnswers {
  rating: number
  useAgain: UseAgain
  liked: string
  improve: string
  wishlist: string
  canContact: boolean
}

export interface FeedbackForm {
  firstName: string
  tournamentName: string | null
  answers: FeedbackAnswers | null
}

function qs(link: FeedbackLink) {
  const p = new URLSearchParams({ u: link.u, t: link.t })
  if (link.c) p.set('c', link.c)
  return p.toString()
}

export const feedbackService = {
  getForm: (link: FeedbackLink) => api.get<FeedbackForm>(`/feedback?${qs(link)}`, { public: true }),
  submit: (link: FeedbackLink, answers: FeedbackAnswers) =>
    api.post<{ message: string }>('/feedback', { ...link, ...answers }, { public: true }),
}
