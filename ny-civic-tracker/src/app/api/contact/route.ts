// POST /api/contact
// Generates a personalized email draft for a constituent to send to their rep
// about a specific bill. Does not send the email — gives the user a draft.

import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { repName, repEmail, billTitle, billSummary, userStance } = await req.json()

  if (!repName || !billTitle) {
    return NextResponse.json({ error: 'repName and billTitle are required' }, { status: 400 })
  }

  const prompt = `Write a short, respectful email from a constituent to their NY State legislator about a bill.

Legislator name: ${repName}
Bill: ${billTitle}
Summary: ${billSummary}
Constituent's position: ${userStance || 'concerned and wants more information'}

Rules:
- 3 short paragraphs max
- Respectful, not aggressive
- First paragraph: who they are (a constituent) and why they're writing
- Second paragraph: their specific concern or support for the bill
- Third paragraph: a clear ask (vote yes/no, hold a hearing, etc.)
- Sign off as "[Your Name]"
- No subject line, just the body
- Return ONLY the email body text, nothing else`

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    }),
  })

  const data = await res.json()
  const emailBody = data.content?.[0]?.text || ''

  // Build a mailto: link so the user opens their own email client
  // We never send email on their behalf
  const subject = encodeURIComponent(`Re: ${billTitle}`)
  const body = encodeURIComponent(emailBody)
  const mailtoLink = repEmail
    ? `mailto:${repEmail}?subject=${subject}&body=${body}`
    : null

  return NextResponse.json({
    emailBody,
    mailtoLink,
    repEmail: repEmail || null,
  })
}
