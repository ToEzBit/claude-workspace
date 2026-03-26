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
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Plus } from 'lucide-react'
import { createSession } from '@/lib/api'
import useSessionStore from '@/lib/store'

export default function CreateSessionModal() {
  const [open, setOpen] = useState(false)
  const [cwd, setCwd] = useState('')
  const [name, setName] = useState('')
  const [skipPermissions, setSkipPermissions] = useState(false)
  const [additionalFlags, setAdditionalFlags] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()
  const addSession = useSessionStore((s) => s.addSession)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cwd.trim()) return
    setError('')
    setSubmitting(true)

    const flags: string[] = []
    if (skipPermissions) flags.push('--dangerously-skip-permissions')
    if (additionalFlags.trim()) {
      flags.push(...additionalFlags.trim().split(/\s+/))
    }

    try {
      const session = await createSession(cwd.trim(), name.trim() || undefined, flags.length > 0 ? flags : undefined)
      addSession(session)
      setOpen(false)
      router.push(`/session/${session.id}`)
    } catch {
      setError('Could not create session. Check that the path exists and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen)
      if (isOpen) {
        setCwd('')
        setName('')
        setSkipPermissions(false)
        setAdditionalFlags('')
        setError('')
      }
    }}>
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
              aria-invalid={!!error}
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
          <div className="flex items-center space-x-2 min-h-[44px]">
            <Checkbox
              id="skip-permissions"
              checked={skipPermissions}
              onCheckedChange={(checked) => setSkipPermissions(checked === true)}
            />
            <Label htmlFor="skip-permissions" className="text-sm text-foreground cursor-pointer">
              Skip permissions (--dangerously-skip-permissions)
            </Label>
          </div>
          <div>
            <Input
              value={additionalFlags}
              onChange={(e) => setAdditionalFlags(e.target.value)}
              placeholder="Additional flags (e.g. --verbose --model claude-opus-4-5)"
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
