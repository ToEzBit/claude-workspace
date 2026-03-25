'use client'

import { useState, useRef, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Pencil } from 'lucide-react'
import { updateSessionName } from '@/lib/api'
import useSessionStore from '@/lib/store'

interface InlineNameEditorProps {
  sessionId: string
  name: string
}

export default function InlineNameEditor({ sessionId, name }: InlineNameEditorProps) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(name)
  const inputRef = useRef<HTMLInputElement>(null)
  const updateName = useSessionStore((s) => s.updateSessionName)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  const save = async () => {
    const trimmed = value.trim()
    if (trimmed && trimmed !== name) {
      try {
        await updateSessionName(sessionId, trimmed)
        updateName(sessionId, trimmed)
      } catch { setValue(name) }
    } else {
      setValue(name)
    }
    setEditing(false)
  }

  const cancel = () => { setValue(name); setEditing(false) }

  if (editing) {
    return (
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save()
          if (e.key === 'Escape') cancel()
        }}
        className="h-7 text-lg font-semibold bg-transparent border-primary px-1"
      />
    )
  }

  return (
    <div className="flex items-center gap-1.5 group">
      <span
        className="text-lg font-semibold text-[#d4d4d4] truncate cursor-pointer"
        onDoubleClick={() => setEditing(true)}
      >
        {name}
      </span>
      <button
        onClick={() => setEditing(true)}
        className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 text-[oklch(0.708_0_0)] hover:text-[#d4d4d4]"
        aria-label="Edit session name"
      >
        <Pencil size={14} />
      </button>
    </div>
  )
}
