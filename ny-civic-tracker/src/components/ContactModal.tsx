'use client'

import { useState, useEffect, useRef } from 'react'
import styles from './ContactModal.module.css'
import type { Rep } from '@/app/page'

interface Bill {
  id: string
  printNo: string
  title: string
  summary: string
  impactLine: string
}

interface Props {
  bill: Bill
  rep: Rep
  onClose: () => void
}

type Stance = 'support' | 'oppose' | 'inform'

const STANCE_LABELS: Record<Stance, string> = {
  support: 'I support this bill',
  oppose:  'I oppose this bill',
  inform:  'I want more information',
}

export default function ContactModal({ bill, rep, onClose }: Props) {
  const [stance, setStance] = useState<Stance>('inform')
  const [emailBody, setEmailBody] = useState('')
  const [mailtoLink, setMailtoLink] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)

  // Close on overlay click
  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onClose()
  }

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function generateEmail() {
    setLoading(true)
    setEmailBody('')
    setMailtoLink(null)

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repName: rep.fullName,
          repEmail: rep.email,
          billTitle: bill.title,
          billSummary: bill.summary,
          userStance: STANCE_LABELS[stance],
        }),
      })
      const data = await res.json()
      setEmailBody(data.emailBody || '')
      setMailtoLink(data.mailtoLink || null)
    } catch {
      setEmailBody('Failed to generate email. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function copyToClipboard() {
    await navigator.clipboard.writeText(emailBody)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className={styles.overlay} ref={overlayRef} onClick={handleOverlayClick}>
      <div className={styles.modal} role="dialog" aria-modal="true">
        {/* Header */}
        <div className={styles.header}>
          <div>
            <div className={styles.headerLabel}>Contact your representative</div>
            <div className={styles.headerRep}>{rep.fullName}</div>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* Bill reference */}
        <div className={styles.billRef}>
          <span className={styles.printNo}>{bill.printNo}</span>
          <span className={styles.billTitle}>{bill.title}</span>
        </div>

        {/* Stance selector */}
        <div className={styles.stanceSection}>
          <div className={styles.stanceLabel}>Your position on this bill</div>
          <div className={styles.stanceButtons}>
            {(Object.entries(STANCE_LABELS) as [Stance, string][]).map(([key, label]) => (
              <button
                key={key}
                className={`${styles.stanceBtn} ${stance === key ? styles.stanceBtnActive : ''}`}
                onClick={() => setStance(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Generate button */}
        {!emailBody && (
          <button
            className={styles.generateBtn}
            onClick={generateEmail}
            disabled={loading}
          >
            {loading ? (
              <><span className={styles.spinner} /> Drafting email...</>
            ) : (
              'Generate email draft →'
            )}
          </button>
        )}

        {/* Generated email */}
        {emailBody && (
          <div className={styles.emailSection}>
            <div className={styles.emailLabel}>
              Email draft
              <button className={styles.regenerateBtn} onClick={generateEmail} disabled={loading}>
                {loading ? '...' : '↺ Regenerate'}
              </button>
            </div>

            <textarea
              className={styles.emailTextarea}
              value={emailBody}
              onChange={e => setEmailBody(e.target.value)}
              rows={10}
            />

            <p className={styles.editNote}>
              Edit the draft above before sending. Replace "[Your Name]" with your actual name.
            </p>

            <div className={styles.sendActions}>
              {mailtoLink ? (
                <a href={mailtoLink} className={styles.openMailBtn}>
                  Open in Mail app ↗
                </a>
              ) : (
                <div className={styles.noEmailNote}>
                  No public email found for this rep.{' '}
                  {rep.url && (
                    <a href={rep.url} target="_blank" rel="noopener">
                      Contact via official site ↗
                    </a>
                  )}
                </div>
              )}

              <button className={styles.copyBtn} onClick={copyToClipboard}>
                {copied ? '✓ Copied!' : 'Copy text'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
