// Marcador das páginas que chegam nos passos 10.4 e 10.5.
export function EmConstrucao({ titulo }: { titulo: string }) {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <p className="text-sm text-muted-foreground">Em construção.</p>
    </div>
  )
}
