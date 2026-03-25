'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Plus } from 'lucide-react'
import { createSession } from '@/lib/api'
import useSessionStore from '@/lib/store'

export default function CreateSessionModal() {
  const [open, setOpen] = useState(false)
  const [cwd, setCwd] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()
  const addSession = useSessionStore((s) => s.addSession)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cwd.trim()) return
    setError('')
    setSubmitting(true)
    try {
      const session = await createSession(cwd.trim(), name.trim() || undefined)
      addSession(session)
      setOpen(false)
      setCwd('')
      setName('')
      router.push(`/session/${session.id}`)
    } catch {
      setError('Could not create session. Check that the path exists and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-1.5">
          <Plus size={16} />
          New Session
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Session</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Input
              value={cwd}
              onChange={(e) => setCwd(e.target.value)}
              placeholder="Working directory path (e.g. /Users/you/project)"
              required
              autoFocus
            />
          </div>
          <div>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (optional — defaults to folder name)"
            />
          </div>
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
          <Button
            type="submit"
            disabled={!cwd.trim() || submitting}
            className="w-full"
          >
            {submitting ? 'Creating...' : 'Create Session'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
