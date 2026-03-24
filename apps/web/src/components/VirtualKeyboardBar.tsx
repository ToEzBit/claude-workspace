'use client'

interface VirtualKeyboardBarProps {
  onSendInput: (data: string) => void
}

const VIRTUAL_KEYS = [
  { label: '\u2191', data: '\x1b[A', group: 'arrows' },  // up arrow
  { label: '\u2193', data: '\x1b[B', group: 'arrows' },  // down arrow
  { label: '\u2190', data: '\x1b[D', group: 'arrows' },  // left arrow
  { label: '\u2192', data: '\x1b[C', group: 'arrows' },  // right arrow
  { label: 'Enter',  data: '\r',     group: 'actions' },  // carriage return
  { label: 'Tab',    data: '\t',     group: 'actions' },  // tab character
  { label: 'Ctrl+C', data: '\x03',   group: 'actions' },  // ETX interrupt
]

export default function VirtualKeyboardBar({ onSendInput }: VirtualKeyboardBarProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 flex lg:hidden items-center justify-center gap-1 h-11 bg-[#262626] border-t border-[#3f3f3f]">
      {VIRTUAL_KEYS.map((key, i) => {
        const isFirstAction = key.group === 'actions' && VIRTUAL_KEYS[i - 1]?.group === 'arrows'
        return (
          <button
            key={key.label}
            onPointerDown={(e) => {
              e.preventDefault() // prevent focus loss from terminal
              onSendInput(key.data)
            }}
            className={`min-h-8 px-3 py-1 text-sm rounded bg-[#2e2e2e] text-[#d4d4d4] active:bg-[#3f3f3f] select-none${isFirstAction ? ' ml-2' : ''}`}
          >
            {key.label}
          </button>
        )
      })}
    </div>
  )
}
