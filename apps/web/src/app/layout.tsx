export const metadata = {
  title: 'Claude Code Web Manager',
  description: 'Manage Claude Code CLI sessions from the browser',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
