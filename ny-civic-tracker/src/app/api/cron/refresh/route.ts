// POST /api/cron/refresh
// Refreshes all NY legislators and their recent bills in Supabase.
// Run nightly — the legislature moves slowly so daily is plenty.
//
// HOW TO SCHEDULE:
//   Vercel: add to vercel.json (see README)
//   GitHub Actions: add a workflow with schedule: cron (see README)
//   Manual: POST to this endpoint with header Authorization: Bearer <CRON_SECRET>

import { NextRequest, NextResponse } from 'next/server'
import { fetchAllMembers, fetchBillsBySponsor, currentSessionYear } from '@/lib/openleg'
import { supabase } from '@/lib/supabase'

// Protect the endpoint from unauthorized calls
const CRON_SECRET = process.env.CRON_SECRET

export async function POST(req: NextRequest) {
  const auth = req.headers.get('authorization')
  if (CRON_SECRET && auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const results = { members: 0, bills: 0, errors: [] as string[] }

  try {
    // ── 1. Refresh all members ─────────────────────────────────────────────
    console.log('Fetching all NY members...')
    const members = await fetchAllMembers()
    results.members = members.length

    // Upsert in batches of 50
    for (let i = 0; i < members.length; i += 50) {
      const batch = members.slice(i, i + 50).map(m => ({
        id: m.id,
        full_name: m.fullName,
        party: m.party,
        chamber: m.chamber,
        district: m.district,
        email: m.email,
        url: m.url,
        updated_at: new Date().toISOString(),
      }))
      const { error } = await supabase.from('members').upsert(batch)
      if (error) results.errors.push(`Members batch ${i}: ${error.message}`)
    }

    // ── 2. Refresh bills for each member ───────────────────────────────────
    // Stagger requests to avoid hammering the Open Legislation API
    console.log(`Fetching bills for ${members.length} members...`)
    const sessionYear = currentSessionYear()

    for (const member of members) {
      try {
        const bills = await fetchBillsBySponsor(member.id, sessionYear)

        if (bills.length > 0) {
          const billRows = bills.map(b => ({
            id: b.id,
            session_year: b.sessionYear,
            print_no: b.printNo,
            chamber: b.chamber,
            title: b.title,
            memo: b.memo,
            status: b.status,
            sponsor_id: member.id,
            last_vote_date: b.lastActionDate,
            updated_at: new Date().toISOString(),
          }))

          const { error } = await supabase.from('bills').upsert(billRows)
          if (error) results.errors.push(`Bills for ${member.id}: ${error.message}`)
          else results.bills += bills.length
        }

        // Brief pause between members — be a good API citizen
        await new Promise(r => setTimeout(r, 100))
      } catch (err: any) {
        results.errors.push(`Member ${member.id}: ${err.message}`)
      }
    }

    console.log('Refresh complete:', results)
    return NextResponse.json({ success: true, ...results })
  } catch (err: any) {
    console.error('Cron refresh failed:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
