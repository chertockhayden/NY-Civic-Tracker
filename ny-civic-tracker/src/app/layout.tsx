import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'NY Civic Tracker — Know What Albany Is Voting On',
  description: 'Enter your New York address to see active bills from your state legislators, explained in plain English.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
