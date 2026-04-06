'use client'

import { useState } from 'react'
import AddressForm from '@/components/AddressForm'
import RepPanel from '@/components/RepPanel'
import styles from './page.module.css'

export interface Rep {
  id: string
  fullName: string
  party: string
  chamber: 'senate' | 'assembly'
  district: number
  email: string | null
  url: string | null
}

export interface DistrictData {
  formattedAddress: string
  senator: Rep | null
  assemblymember: Rep | null
  senateDistrict: number | null
  assemblyDistrict: number | null
}

export default function Home() {
  const [districtData, setDistrictData] = useState<DistrictData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleAddressSubmit(address: string) {
    setLoading(true)
    setError(null)
    setDistrictData(null)

    try {
      const res = await fetch(`/api/district?address=${encodeURIComponent(address)}`)
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Something went wrong.')
        return
      }

      setDistrictData(data)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className={styles.main}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.logoArea}>
            <span className={styles.logoMark}>NY</span>
            <div>
              <div className={styles.logoTitle}>Civic Tracker</div>
              <div className={styles.logoSub}>New York State Legislature</div>
            </div>
          </div>
          <div className={styles.headerNote}>
            Bills from Albany, explained in plain English.
          </div>
        </div>
      </header>

      {/* Hero / Address Input */}
      {!districtData && (
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <h1 className={styles.heroTitle}>
              What is Albany<br />voting on for you?
            </h1>
            <p className={styles.heroSubtitle}>
              Enter your New York address to see active bills from your state
              senators and assembly members — no legalese, no spin.
            </p>
            <AddressForm onSubmit={handleAddressSubmit} loading={loading} />
            {error && <p className={styles.errorMsg}>{error}</p>}
            <p className={styles.heroNote}>
              Covers all 63 NY Senate districts and 150 Assembly districts.
              Data from the NY Senate Open Legislation API.
            </p>
          </div>
        </section>
      )}

      {/* Results */}
      {districtData && (
        <section className={styles.results}>
          <div className={styles.resultsHeader}>
            <div className={styles.addressLine}>
              <span className={styles.addressIcon}>◎</span>
              <span>{districtData.formattedAddress}</span>
            </div>
            <button
              className={styles.changeBtn}
              onClick={() => setDistrictData(null)}
            >
              Change address
            </button>
          </div>

          <div className={styles.repsGrid}>
            {districtData.senator && (
              <RepPanel rep={districtData.senator} />
            )}
            {districtData.assemblymember && (
              <RepPanel rep={districtData.assemblymember} />
            )}
            {!districtData.senator && !districtData.assemblymember && (
              <p className={styles.noReps}>
                No legislators found for this address. Try including your city and state, e.g. "123 Main St, Albany, NY".
              </p>
            )}
          </div>
        </section>
      )}

      <footer className={styles.footer}>
        <p>
          Data from{' '}
          <a href="https://legislation.nysenate.gov" target="_blank" rel="noopener">
            NY Open Legislation API
          </a>
          {' '}· Covers NY State Senate and Assembly only ·{' '}
          <a href="https://github.com" target="_blank" rel="noopener">
            View source
          </a>
        </p>
      </footer>
    </main>
  )
}
