// ── NY Open Legislation API Client ───────────────────────────────────────────
// Docs: https://legislation.nysenate.gov/static/docs/html/index.html
// All legislative data for NY Senate + Assembly. Same feed that powers nysenate.gov.

const BASE_URL = 'https://legislation.nysenate.gov/api/3'
const KEY = process.env.OPEN_LEG_API_KEY!

// NY session years are always odd (2025 = 2025-2026 session)
export function currentSessionYear(): number {
  const year = new Date().getFullYear()
  return year % 2 === 0 ? year - 1 : year
}

async function openLegFetch(path: string, params: Record<string, string> = {}) {
  const url = new URL(`${BASE_URL}${path}`)
  url.searchParams.set('key', KEY)
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))

  const res = await fetch(url.toString(), { next: { revalidate: 3600 } })
  if (!res.ok) throw new Error(`Open Legislation API error: ${res.status} on ${path}`)

  const data = await res.json()
  // API wraps all responses in { success, message, responseType, result }
  if (!data.success) throw new Error(`Open Legislation error: ${data.message}`)
  return data.result
}

// ── Members ───────────────────────────────────────────────────────────────────

export interface NYMember {
  id: string           // e.g. "NYS-SEN-034"
  fullName: string
  party: string
  chamber: 'senate' | 'assembly'
  district: number
  email: string | null
  url: string | null
}

export async function fetchAllMembers(sessionYear = currentSessionYear()): Promise<NYMember[]> {
  // Fetch both chambers
  const [senateResult, assemblyResult] = await Promise.all([
    openLegFetch(`/members/${sessionYear}`, { chamber: 'senate', limit: '100' }),
    openLegFetch(`/members/${sessionYear}`, { chamber: 'assembly', limit: '200' }),
  ])

  const normalize = (raw: any, chamber: 'senate' | 'assembly'): NYMember => ({
    id: raw.memberId || `NYS-${chamber.toUpperCase()}-${String(raw.districtCode).padStart(3, '0')}`,
    fullName: raw.fullName,
    party: raw.party || 'Unknown',
    chamber,
    district: raw.districtCode,
    email: raw.email || null,
    url: raw.url || null,
  })

  return [
    ...senateResult.items.map((m: any) => normalize(m, 'senate')),
    ...assemblyResult.items.map((m: any) => normalize(m, 'assembly')),
  ]
}

export async function fetchMemberByDistrict(
  district: number,
  chamber: 'senate' | 'assembly',
  sessionYear = currentSessionYear()
): Promise<NYMember | null> {
  try {
    const result = await openLegFetch(`/members/${sessionYear}`, {
      chamber,
      district: String(district),
      limit: '1',
    })
    if (!result.items?.length) return null
    const raw = result.items[0]
    return {
      id: raw.memberId,
      fullName: raw.fullName,
      party: raw.party || 'Unknown',
      chamber,
      district: raw.districtCode,
      email: raw.email || null,
      url: raw.url || null,
    }
  } catch {
    return null
  }
}

// ── Bills ─────────────────────────────────────────────────────────────────────

export interface NYBill {
  id: string           // e.g. "2025-S1234"
  sessionYear: number
  printNo: string      // e.g. "S1234"
  chamber: 'senate' | 'assembly'
  title: string
  memo: string | null  // Sponsor memo — USE THIS for AI summarization, not raw text
  status: string
  sponsorId: string | null
  sponsorName: string | null
  lastActionDate: string | null
  votes: NYVote[]
}

export interface NYVote {
  memberId: string
  memberName: string
  vote: 'yea' | 'nay' | 'abstain' | 'absent'
  date: string
}

export async function fetchBillsBySponsor(
  memberId: string,
  sessionYear = currentSessionYear()
): Promise<NYBill[]> {
  try {
    const result = await openLegFetch(`/bills/${sessionYear}`, {
      sponsorId: memberId,
      limit: '20',
      order: 'desc',
    })

    return (result.items || []).map(normalizeBill)
  } catch {
    return []
  }
}

export async function fetchBill(
  printNo: string,
  sessionYear = currentSessionYear()
): Promise<NYBill | null> {
  try {
    const result = await openLegFetch(`/bills/${sessionYear}/${printNo}`)
    return normalizeBill(result)
  } catch {
    return null
  }
}

export async function fetchBillVotes(
  printNo: string,
  sessionYear = currentSessionYear()
): Promise<NYVote[]> {
  try {
    const result = await openLegFetch(`/bills/${sessionYear}/${printNo}/votes`)
    if (!result.items?.length) return []

    const votes: NYVote[] = []
    for (const voteInfo of result.items) {
      for (const memberVote of voteInfo.memberVotes?.items || []) {
        votes.push({
          memberId: memberVote.member?.memberId || '',
          memberName: memberVote.member?.fullName || '',
          vote: normalizeVoteType(memberVote.voteType),
          date: voteInfo.voteDate || '',
        })
      }
    }
    return votes
  } catch {
    return []
  }
}

function normalizeVoteType(raw: string): NYVote['vote'] {
  const v = raw?.toLowerCase()
  if (v === 'yea' || v === 'aye') return 'yea'
  if (v === 'nay' || v === 'no') return 'nay'
  if (v === 'abstain' || v === 'exc') return 'abstain'
  return 'absent'
}

function normalizeBill(raw: any): NYBill {
  const chamber = raw.billType?.chamber === 'SENATE' ? 'senate' : 'assembly'
  return {
    id: `${raw.session}-${raw.printNo}`,
    sessionYear: raw.session,
    printNo: raw.printNo,
    chamber,
    title: raw.title || 'Untitled Bill',
    // Memo is the plain-English sponsor explanation — far better for AI than raw text
    memo: raw.amendments?.items?.[0]?.memo || raw.memo || null,
    status: raw.status?.statusDesc || 'In Progress',
    sponsorId: raw.sponsor?.member?.memberId || null,
    sponsorName: raw.sponsor?.member?.fullName || null,
    lastActionDate: raw.status?.actionDate || null,
    votes: [],
  }
}
