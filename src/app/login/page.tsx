'use client'

import { useState } from 'react'
import { TestNotice } from '@/components/layout/TestNotice'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

export default function LoginPage() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (response.ok) {
        // This page usually stands in for the one that was asked for, so load that one again
        if (window.location.pathname === '/login') window.location.replace('/')
        else window.location.reload()
        return
      }
      setError(response.status === 401 ? 'That password is not right.' : 'Something went wrong. Please try again.')
    } catch {
      setError('Could not connect. Please try again.')
    }
    setLoading(false)
  }

  return (
    <Card className="max-w-md mx-auto mt-12 space-y-5">
      <h1 className="text-xl font-bold text-gray-900">Enter the password to try StrataLens</h1>
      <TestNotice />
      <form onSubmit={handleSubmit} className="space-y-3">
        <label htmlFor="password" className="block text-sm font-medium text-gray-700">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <Button type="submit" loading={loading} className="w-full">
          Continue
        </Button>
      </form>
    </Card>
  )
}
