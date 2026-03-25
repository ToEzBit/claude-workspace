'use client'

import { useState, useEffect, useRef } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { X, Search, ArrowUpDown } from 'lucide-react'
import useSessionStore from '@/lib/store'
import type { FilterStatus, SortBy } from '@/lib/store'
import { cn } from '@/lib/utils'

const FILTER_OPTIONS: { value: FilterStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'running', label: 'Running' },
  { value: 'closed', label: 'Closed' },
]

const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: 'lastActive', label: 'Last Active' },
  { value: 'status', label: 'Status' },
]

export default function FilterBar() {
  const filterStatus = useSessionStore((s) => s.filterStatus)
  const setFilterStatus = useSessionStore((s) => s.setFilterStatus)
  const setFilterName = useSessionStore((s) => s.setFilterName)
  const sortBy = useSessionStore((s) => s.sortBy)
  const setSortBy = useSessionStore((s) => s.setSortBy)
  const [searchInput, setSearchInput] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Debounce search input 200ms per UI-SPEC
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setFilterName(searchInput)
    }, 200)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [searchInput, setFilterName])

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
      {/* Status toggle buttons */}
      <div className="flex gap-1.5 overflow-x-auto">
        {FILTER_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            variant="outline"
            size="sm"
            onClick={() => setFilterStatus(opt.value)}
            className={cn(
              'text-sm',
              filterStatus === opt.value
                ? 'border-primary text-primary bg-primary/10'
                : 'border-[oklch(0.3_0_0)] text-[oklch(0.708_0_0)]'
            )}
          >
            {opt.label}
          </Button>
        ))}
      </div>

      {/* Sort control (per DASH-04) */}
      <div className="flex gap-1.5">
        {SORT_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            variant="outline"
            size="sm"
            onClick={() => setSortBy(opt.value)}
            className={cn(
              'text-sm gap-1',
              sortBy === opt.value
                ? 'border-primary text-primary bg-primary/10'
                : 'border-[oklch(0.3_0_0)] text-[oklch(0.708_0_0)]'
            )}
          >
            <ArrowUpDown size={14} />
            {opt.label}
          </Button>
        ))}
      </div>

      {/* Search input */}
      <div className="relative w-full sm:w-64">
        <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[oklch(0.708_0_0)]" />
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by name or path..."
          className="pl-8 pr-8 h-9 text-sm"
        />
        {searchInput && (
          <button
            onClick={() => setSearchInput('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[oklch(0.708_0_0)] hover:text-[#d4d4d4]"
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
