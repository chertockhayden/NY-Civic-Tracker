'use client'

import { useState } from 'react'
import ContactModal from './ContactModal'
import styles from './BillCard.module.css'
import type { Rep } from '@/app/page'

interface Vote {
  memberId: string
  memberName: string
  vote: string
  date: string
}

interface Bill {
  id: string
  printNo: string
  title: string
  status: string
  summary: string
  impactLine: string
  lastActionDate: string | null
  votes: Vote[]
  sessionYear: number
}

interface Props {
  bill: Bill
  rep: Rep
}

const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  'In Committee':       { label: 'In Committee',  color: '#f0b840', bg: 'var(--amber-dim)' },
  'On Floor':           { label: 'On Floor',       color: '#4f7aff', bg: 'var(--accent-dim)' },
  'Passed Senate':      { label: 'Passed Senate',  color: '#2dd4a0', bg: 'var(--green-dim)' },
  'Passed Assembly':    { label: 'Passed Assembly', color: '#2dd4a0', bg: 'var(--green-dim)' },
  'Signed By Governor': { label: 'Signed ✓',       color: '#2dd4a0', bg: 'var(--green-dim)' },
  'Vetoed':             { label: 'Vetoed',          color: '#f06060', bg: 'var(--red-dim)' },
}

function getStatusStyle(status: string) {
  for (const [key, val] of Object.entries(STATUS_STYLES)) {
    if (status.toLowerCase().includes(key.toLowerCase())) return val
  }
  return { label: status, color: 'var(--text-muted)', bg: 'var(--bg-raised)' }
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function getRepVote(votes: Vote[], repId: string): Vote | null {
  return votes.find(v => v.memberId === repId) || null
}

const VOTE_DISPLAY: Record<string, { label: string; color: string; bg: string }> = {
  yea:     { label: 'Voted Yes', color: '#2dd4a0', bg: 'var(--green-dim)' },
  nay:     { label: 'Voted No',  color: '#f06060', bg: 'var(--red-dim)' },
  abstain: { label: 'Abstained', color: '#f0b840', bg: 'var(--amber-dim)' },
  absent:  { label: 'Absent',    color: 'var(--text-muted)', bg: 'var(--bg-raised)' },
}

export default function BillCard({ bill, rep }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)

  const statusStyle = getStatusStyle(bill.status)
  const repVote = getRepVote(bill.votes, rep.id)
  const nysenateUrl = `https://www.nysenate.gov/legislation/bills/${bill.sessionYear}/${bill.printNo}`

  return (
    <>
      <div className={styles.card}>
        {/* Top row: status + vote badge */}
        <div className={styles.topRow}>
          <span
            className={styles.statusBadge}
            style={{ color: statusStyle.color, background: statusStyle.bg }}
          >
            {statusStyle.label}
          </span>

          {repVote && (
            <span
              className={styles.voteBadge}
              style={{
                color: VOTE_DISPLAY[repVote.vote]?.color,
                background: VOTE_DISPLAY[repVote.vote]?.bg,
              }}
            >
              {VOTE_DISPLAY[repVote.vote]?.label || repVote.vote}
            </span>
          )}

          <span className={styles.printNo}>{bill.printNo}</span>
        </div>

        {/* Bill title */}
        <h3 className={styles.title}>{bill.title}</h3>

        {/* Impact line — always visible */}
        <p className={styles.impactLine}>{bill.impactLine}</p>

        {/* Expanded summary */}
        {expanded && (
          <div className={styles.expandedContent}>
            <p className={styles.summary}>{bill.summary}</p>

            {bill.lastActionDate && (
              <p className={styles.lastAction}>
                Last action: {formatDate(bill.lastActionDate)}
              </p>
            )}

            <div className={styles.actions}>
              <button
                className={styles.contactBtn}
                onClick={() => setContactOpen(true)}
              >
                ✉ Contact {rep.fullName.split(' ').pop()}
              </button>
              <a
                href={nysenateUrl}
                target="_blank"
                rel="noopener"
                className={styles.fullTextLink}
              >
                Full bill text ↗
              </a>
            </div>
          </div>
        )}

        {/* Expand toggle */}
        <button
          className={styles.expandBtn}
          onClick={() => setExpanded(e => !e)}
        >
          {expanded ? 'Less ↑' : 'More ↓'}
        </button>
      </div>

      {contactOpen && (
        <ContactModal
          bill={bill}
          rep={rep}
          onClose={() => setContactOpen(false)}
        />
      )}
    </>
  )
}
