'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createSession } from '@/lib/api'

export default function CreateSessionForm() {
  const router = useRouter()
  const [cwd, setCwd] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmed = cwd.trim()
    if (!trimmed) {
      setError('Working directory is required.')
      return
    }
    setError('')
    setIsSubmitting(true)
    try {
      const session = await createSession(trimmed)
      router.push(`/session/${session.id}`)
    } catch {
      setError('Could not create session. Check that the path exists and try again.')
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-[480px] bg-[#262626] p-6 border border-[#3f3f3f] rounded-lg">
      <h1 className="text-xl font-semibold text-[#d4d4d4] mb-4">New Session</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="cwd" className="block text-sm text-[#737373] mb-2">
            Working Directory
          </label>
          <Input
            id="cwd"
            name="cwd"
            type="text"
            placeholder="/path/to/your/project"
            value={cwd}
            onChange={(e) => setCwd(e.target.value)}
            style={{ fontSize: '16px' }}
            aria-invalid={!!error}
            className={`bg-[#2e2e2e] text-[#d4d4d4] placeholder:text-[#737373] focus:border-primary ${error ? 'border-destructive' : 'border-[#3f3f3f]'}`}
          />
        </div>
        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full"
        >
          {isSubmitting ? 'Creating...' : 'Create Session'}
        </Button>
      </form>
    </div>
  )
}
