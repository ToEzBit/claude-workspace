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
          NEW SESSION
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>NEW SESSION</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label className="text-[var(--text-dim)]" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>WORKING DIRECTORY</Label>
            <Input
              value={cwd}
              onChange={(e) => setCwd(e.target.value)}
              placeholder="Working directory path (e.g. /Users/you/project)"
              aria-invalid={!!error}
              autoFocus
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[var(--text-dim)]" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>NAME (OPTIONAL)</Label>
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
            <Label htmlFor="skip-permissions" className="cursor-pointer" style={{ fontFamily: 'var(--font-pixel)', fontSize: '7px', color: 'var(--text)', letterSpacing: '0.05em' }}>
              SKIP PERMISSIONS
            </Label>
          </div>
          <div className="space-y-1">
            <Label className="text-[var(--text-dim)]" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>FLAGS (OPTIONAL)</Label>
            <Input
              value={additionalFlags}
              onChange={(e) => setAdditionalFlags(e.target.value)}
              placeholder="Additional flags (e.g. --verbose --model claude-opus-4-5)"
            />
          </div>
          {error && (
            <p className="text-xs" style={{ color: 'var(--red)', fontFamily: 'var(--font-mono)' }}>{error}</p>
          )}
          <Button
            type="submit"
            disabled={!cwd.trim() || submitting}
            className="w-full"
          >
            {submitting ? 'LAUNCHING...' : 'LAUNCH SESSION'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
