// GET /api/bills?memberId=NYS-SEN-034&memberName=Jane+Smith
// Returns active bills sponsored by a member, each with an AI summary.
// Summaries are cached — Claude is only called once per bill ever.

import { NextRequest, NextResponse } from 'next/server'
import { fetchBillsBySponsor, fetchBillVotes } from '@/lib/openleg'
import { summarizeBill } from '@/lib/summarize'

export async function GET(req: NextRequest) {
  const memberId = req.nextUrl.searchParams.get('memberId')

  if (!memberId) {
    return NextResponse.json({ error: 'memberId is required' }, { status: 400 })
  }

  // Fetch bills sponsored by this member
  const bills = await fetchBillsBySponsor(memberId)

  if (!bills.length) {
    return NextResponse.json({ bills: [] })
  }

  // For each bill: get votes + AI summary in parallel
  // Limit to 10 most recent bills to keep response fast
  const recentBills = bills.slice(0, 10)

  const enriched = await Promise.all(
    recentBills.map(async (bill) => {
      const [votes, summary] = await Promise.all([
        fetchBillVotes(bill.printNo, bill.sessionYear),
        summarizeBill(bill.id, bill.title, bill.memo, bill.status),
      ])

      return {
        ...bill,
        votes,
        summary: summary.summary,
        impactLine: summary.impactLine,
      }
    })
  )

  return NextResponse.json({ bills: enriched })
}
