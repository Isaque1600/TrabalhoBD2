import { variaveisFaltando } from '@/lib/env'

// Sem as variáveis obrigatórias do .env, mostra o erro em vez de uma tela quebrada.
export function ErroConfiguracao() {
  return (
    <main className="flex min-h-svh items-center justify-center p-8">
      <div className="max-w-md space-y-2 rounded-lg border border-destructive/50 p-6">
        <h1 className="text-lg font-semibold">Configuração incompleta</h1>
        <p className="text-sm text-muted-foreground">
          Defina no arquivo <code>.env</code> do frontend (veja o <code>.env.example</code>):{' '}
          <code>{variaveisFaltando.join(', ')}</code>
        </p>
      </div>
    </main>
  )
}
