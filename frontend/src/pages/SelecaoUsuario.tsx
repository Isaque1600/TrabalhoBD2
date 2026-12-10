import { Button } from '@/components/ui/button'
import { useColecao } from '@/hooks/useColecao'
import type { Usuario } from '@/types'

// Tela inicial: escolha de quem está usando o sistema (sem login).
export function SelecaoUsuario({ aoEscolher }: { aoEscolher: (usuario: Usuario) => void }) {
  const { dados: usuarios, carregando, recarregar } = useColecao('usuarios', { ativo: 'true' })

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-4 p-8">
      <h1 className="text-2xl font-semibold">Quem está usando?</h1>
      {carregando && <p className="text-sm text-muted-foreground">Carregando usuários…</p>}
      {!carregando && usuarios.length === 0 && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Nenhum usuário ativo encontrado.</p>
          <Button variant="outline" onClick={recarregar}>
            Tentar de novo
          </Button>
        </div>
      )}
      <ul className="space-y-2">
        {usuarios.map((usuario) => (
          <li key={usuario._id}>
            <Button variant="outline" className="h-auto w-full justify-start py-2" onClick={() => aoEscolher(usuario)}>
              <span className="text-left">
                <span className="block font-medium">{usuario.nome}</span>
                <span className="block text-xs text-muted-foreground">
                  {usuario.perfil} · {usuario.email}
                </span>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </main>
  )
}
