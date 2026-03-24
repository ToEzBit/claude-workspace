export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <div className="min-h-screen bg-[#1a1a1a]">
      <div className="text-[#d4d4d4] p-4">
        Session: {id} -- Terminal component loading in Plan 02
      </div>
    </div>
  )
}
