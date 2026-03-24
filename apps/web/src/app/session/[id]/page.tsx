import TerminalViewLoader from '@/components/TerminalViewLoader'

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <TerminalViewLoader sessionId={id} />
}
