'use client'

import { useState, useEffect } from 'react'
import BillCard from './BillCard'
import styles from './RepPanel.module.css'
import type { Rep } from '@/app/page'

interface Bill {
  id: string
  printNo: string
  title: string
  status: string
  summary: string
  impactLine: string
  lastActionDate: string | null
  votes: Array<{
    memberId: string
    memberName: string
    vote: string
    date: string
  }>
  sessionYear: number
}

interface Props {
  rep: Rep
}

const PARTY_COLORS: Record<string, string> = {
  D: '#4f7aff',
  R: '#f06060',
  I: '#f0b840',
}

const CHAMBER_LABELS: Record<string, string> = {
  senate: 'State Senate',
  assembly: 'State Assembly',
}

export default function RepPanel({ rep }: Props) {
  const [bills, setBills] = useState<Bill[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadBills() {
      try {
        const res = await fetch(`/api/bills?memberId=${encodeURIComponent(rep.id)}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error)
        setBills(data.bills || [])
      } catch (err: any) {
        setError('Could not load bills.')
      } finally {
        setLoading(false)
      }
    }
    loadBills()
  }, [rep.id])

  const partyInitial = rep.party?.charAt(0).toUpperCase() || '?'
  const partyColor = PARTY_COLORS[partyInitial] || 'var(--text-muted)'

  return (
    <div className={styles.panel}>
      {/* Rep header */}
      <div className={styles.repHeader}>
        <div className={styles.repAvatar} style={{ borderColor: partyColor }}>
          {rep.fullName.split(' ').map(n => n[0]).slice(0, 2).join('')}
        </div>
        <div className={styles.repInfo}>
          <div className={styles.repName}>{rep.fullName}</div>
          <div className={styles.repMeta}>
            <span className={styles.chamberBadge}>{CHAMBER_LABELS[rep.chamber]}</span>
            <span className={styles.districtLabel}>District {rep.district}</span>
            <span className={styles.partyTag} style={{ color: partyColor, borderColor: partyColor }}>
              {rep.party}
            </span>
          </div>
        </div>
        {rep.url && (
          <a
            href={rep.url}
            target="_blank"
            rel="noopener"
            className={styles.profileLink}
            title="Official profile"
          >
            ↗
          </a>
        )}
      </div>

      {/* Bills section */}
      <div className={styles.billsSection}>
        <div className={styles.sectionLabel}>
          Active sponsored bills
          {!loading && bills.length > 0 && (
            <span className={styles.billCount}>{bills.length}</span>
          )}
        </div>

        {loading && (
          <div className={styles.loadingState}>
            <div className={styles.skeleton} />
            <div className={styles.skeleton} style={{ width: '85%' }} />
            <div className={styles.skeleton} style={{ width: '70%' }} />
          </div>
        )}

        {error && <p className={styles.errorMsg}>{error}</p>}

        {!loading && !error && bills.length === 0 && (
          <p className={styles.emptyMsg}>
            No active sponsored bills found for the current session.
          </p>
        )}

        {!loading && bills.map(bill => (
          <BillCard key={bill.id} bill={bill} rep={rep} />
        ))}
      </div>
    </div>
  )
}
