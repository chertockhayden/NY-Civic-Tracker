// ── Google Civic Information API Client ──────────────────────────────────────
// Docs: https://developers.google.com/civic-information
// Maps any NY address → Senate district, Assembly district, and rep contact info

import crypto from 'crypto'
import { supabase } from './supabase'

const CIVIC_API_KEY = process.env.GOOGLE_CIVIC_API_KEY!

export interface DistrictResult {
  senateDistrict: number | null
  assemblyDistrict: number | null
  formattedAddress: string | null
  error?: string
}

// Normalize address for consistent cache keys
function normalizeAddress(address: string): string {
  return address.toLowerCase().replace(/\s+/g, ' ').trim()
}

function hashAddress(address: string): string {
  return crypto.createHash('sha256').update(normalizeAddress(address)).digest('hex')
}

export async function resolveDistricts(rawAddress: string): Promise<DistrictResult> {
  const hash = hashAddress(rawAddress)

  // 1. Check Supabase cache first
  const { data: cached } = await supabase
    .from('address_cache')
    .select('senate_district, assembly_district')
    .eq('address_hash', hash)
    .single()

  if (cached) {
    return {
      senateDistrict: cached.senate_district,
      assemblyDistrict: cached.assembly_district,
      formattedAddress: rawAddress,
    }
  }

  // 2. Hit Google Civic API
  const url = new URL('https://www.googleapis.com/civicinfo/v2/representatives')
  url.searchParams.set('key', CIVIC_API_KEY)
  url.searchParams.set('address', rawAddress)
  // Only request NY state-level offices
  url.searchParams.set('levels', 'administrativeArea1')
  url.searchParams.set('roles', 'legislatorUpperBody')

  let formattedAddress: string | null = null
  let senateDistrict: number | null = null
  let assemblyDistrict: number | null = null

  try {
    const res = await fetch(url.toString())
    if (!res.ok) {
      return { senateDistrict: null, assemblyDistrict: null, formattedAddress: null, error: 'Address not found' }
    }

    const data = await res.json()
    formattedAddress = data.normalizedInput
      ? `${data.normalizedInput.line1}, ${data.normalizedInput.city}, ${data.normalizedInput.state} ${data.normalizedInput.zip}`
      : rawAddress

    // Parse district numbers from division IDs
    // Google Civic returns OCD division IDs like:
    // "ocd-division/country:us/state:ny/sldu:34"  → Senate district 34
    // "ocd-division/country:us/state:ny/sldl:89"  → Assembly district 89
    for (const divisionId of Object.keys(data.divisions || {})) {
      const senateMatch = divisionId.match(/state:ny\/sldu:(\d+)/)
      const assemblyMatch = divisionId.match(/state:ny\/sldl:(\d+)/)
      if (senateMatch) senateDistrict = parseInt(senateMatch[1])
      if (assemblyMatch) assemblyDistrict = parseInt(assemblyMatch[1])
    }

    // 3. Store in cache
    await supabase.from('address_cache').upsert({
      address_hash: hash,
      senate_district: senateDistrict,
      assembly_district: assemblyDistrict,
    })

    return { senateDistrict, assemblyDistrict, formattedAddress }
  } catch (err) {
    return {
      senateDistrict: null,
      assemblyDistrict: null,
      formattedAddress: null,
      error: 'Failed to resolve address',
    }
  }
}
