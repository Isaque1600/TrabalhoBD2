import { Button } from '@/components/ui/button'
import { useColecao } from '@/hooks/useColecao'
import { api } from '@/lib/api'
import { formatarReais, somarReais } from '@/lib/dinheiro'

// Página provisória para conferir a camada de API; será trocada no passo 10.3.
function App() {
  const { dados: usuarios, carregando } = useColecao('usuarios', { ativo: 'true' })

  return (
    <main className="flex min-h-svh flex-col items-start gap-4 p-8">
      <h1 className="text-2xl font-semibold">Restaurante</h1>
      <p className="text-sm text-muted-foreground">
        {carregando ? 'Carregando usuários…' : `${usuarios.length} usuários ativos`}
      </p>
      <ul className="text-sm">
        {usuarios.map((u) => (
          <li key={u._id}>
            {u.nome} — {u.perfil}
          </li>
        ))}
      </ul>
      <p className="text-sm">22.00 + 3.50 = {formatarReais(somarReais(['22.00', '3.50']))}</p>
      <Button variant="destructive" onClick={() => void api.get('/inexistente').catch(() => {})}>
        Provocar erro 404
      </Button>
    </main>
  )
}

export default App
