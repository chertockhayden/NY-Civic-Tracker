'use client'

import { useState } from 'react'
import styles from './AddressForm.module.css'

interface Props {
  onSubmit: (address: string) => void
  loading: boolean
}

export default function AddressForm({ onSubmit, loading }: Props) {
  const [address, setAddress] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (address.trim().length > 4) onSubmit(address.trim())
  }

  return (
    <div className={styles.formWrap}>
      <form onSubmit={handleSubmit} className={styles.form}>
        <input
          type="text"
          className={styles.input}
          placeholder="Your NY address, e.g. 350 5th Ave, New York, NY"
          value={address}
          onChange={e => setAddress(e.target.value)}
          disabled={loading}
          autoComplete="street-address"
        />
        <button
          type="submit"
          className={styles.btn}
          disabled={loading || address.trim().length < 5}
        >
          {loading ? (
            <span className={styles.spinner} />
          ) : (
            'Find my reps →'
          )}
        </button>
      </form>
      <p className={styles.privacy}>
        Your address is only used to look up your legislative district. It is not stored or shared.
      </p>
    </div>
  )
}
