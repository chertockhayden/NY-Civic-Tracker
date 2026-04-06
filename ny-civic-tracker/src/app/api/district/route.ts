// GET /api/district?address=123+Main+St+Albany+NY
// Returns the user's two reps based on their address.
// This is the first API call the frontend makes.

import { NextRequest, NextResponse } from 'next/server'
import { resolveDistricts } from '@/lib/civic'
import { fetchMemberByDistrict } from '@/lib/openleg'

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address')

  if (!address || address.trim().length < 5) {
    return NextResponse.json({ error: 'Please provide a valid NY address.' }, { status: 400 })
  }

  // Step 1: Address → district numbers
  const districts = await resolveDistricts(address)

  if (districts.error || (!districts.senateDistrict && !districts.assemblyDistrict)) {
    return NextResponse.json(
      { error: districts.error || 'Could not find NY districts for this address. Make sure it\'s a New York State address.' },
      { status: 404 }
    )
  }

  // Step 2: District numbers → rep names and IDs (parallel)
  const [senator, assemblymember] = await Promise.all([
    districts.senateDistrict
      ? fetchMemberByDistrict(districts.senateDistrict, 'senate')
      : null,
    districts.assemblyDistrict
      ? fetchMemberByDistrict(districts.assemblyDistrict, 'assembly')
      : null,
  ])

  return NextResponse.json({
    formattedAddress: districts.formattedAddress,
    senateDistrict: districts.senateDistrict,
    assemblyDistrict: districts.assemblyDistrict,
    senator,
    assemblymember,
  })
}
