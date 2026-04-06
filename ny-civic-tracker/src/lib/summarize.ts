// ── Claude AI Summarizer ─────────────────────────────────────────────────────
// Generates plain-English summaries of NY bills using the sponsor memo.
// CRITICAL: Results are cached in Supabase. Claude is called ONCE per bill,
// never once per user. This keeps API costs near zero.

import { supabase } from './supabase'

export interface BillSummary {
  summary: string      // 3 sentences, plain English
  impactLine: string   // "What this means for you" — 1 sentence
  fromCache: boolean
}

export async function summarizeBill(
  billId: string,
  billTitle: string,
  sponsorMemo: string | null,
  status: string
): Promise<BillSummary> {

  // 1. Check cache first
  const { data: cached } = await supabase
    .from('bill_summaries')
    .select('summary, impact_line')
    .eq('bill_id', billId)
    .single()

  if (cached) {
    return {
      summary: cached.summary,
      impactLine: cached.impact_line,
      fromCache: true,
    }
  }

  // 2. Nothing to summarize if no memo
  if (!sponsorMemo || sponsorMemo.trim().length < 50) {
    const fallback = `${billTitle}. No sponsor memo is available for this bill. Check nysenate.gov for more details.`
    return { summary: fallback, impactLine: 'Full details available on nysenate.gov.', fromCache: false }
  }

  // 3. Call Claude API
  const prompt = `You are helping New York State residents understand legislation that affects them.

Below is a sponsor memo for a NY State bill. Your job is to explain it clearly to an everyday resident — no legal jargon, no partisan framing.

Bill title: ${billTitle}
Current status: ${status}

Sponsor memo:
${sponsorMemo.slice(0, 3000)}

Respond with ONLY a JSON object in this exact format:
{
  "summary": "3 sentences max. What does this bill do? What problem is it trying to solve? Who does it affect?",
  "impactLine": "1 sentence starting with 'If passed, this bill would...' — concrete and specific to NY residents."
}`

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001', // Haiku is fast and cheap — perfect for summarization
      max_tokens: 400,
      messages: [{ role: 'user', content: prompt }],
    }),
  })

  if (!res.ok) {
    throw new Error(`Anthropic API error: ${res.status}`)
  }

  const data = await res.json()
  const rawText = data.content?.[0]?.text || '{}'

  let parsed: { summary: string; impactLine: string }
  try {
    parsed = JSON.parse(rawText.replace(/```json|```/g, '').trim())
  } catch {
    parsed = {
      summary: billTitle,
      impactLine: 'See nysenate.gov for full details.',
    }
  }

  // 4. Store in cache — this Claude call will never happen again for this bill
  await supabase.from('bill_summaries').upsert({
    bill_id: billId,
    summary: parsed.summary,
    impact_line: parsed.impactLine,
  })

  return { summary: parsed.summary, impactLine: parsed.impactLine, fromCache: false }
}
