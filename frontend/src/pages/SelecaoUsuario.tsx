import { UtensilsCrossed } from 'lucide-react'
import { IconePerfil } from '@/components/IconePerfil'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useColecao } from '@/hooks/useColecao'
import { PERFIS_PRIVILEGIADOS, type Usuario } from '@/types'

// Tela inicial: escolha de quem está usando o sistema (sem login).
export function SelecaoUsuario({ aoEscolher }: { aoEscolher: (usuario: Usuario) => void }) {
  const { dados: usuarios, carregando, recarregar } = useColecao('usuarios', { ativo: 'true' })

  return (
    <main className="mx-auto flex min-h-svh max-w-4xl flex-col justify-center gap-8 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <UtensilsCrossed className="size-6" />
        </span>
        <h1 className="text-3xl font-semibold tracking-tight">Quem está usando?</h1>
        <p className="text-sm text-muted-foreground">
          Escolha o usuário para entrar. Administrador e Gerente podem alterar preços e gerenciar a equipe.
        </p>
      </div>

      {!carregando && usuarios.length === 0 && (
        <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
          <p>Nenhum usuário ativo encontrado.</p>
          <Button variant="outline" onClick={recarregar}>
            Tentar de novo
          </Button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {carregando
          ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
          : usuarios.map((usuario) => (
              <button
                key={usuario._id}
                type="button"
                onClick={() => aoEscolher(usuario)}
                className="rounded-xl text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Card className="h-full transition-colors hover:bg-accent">
                  <CardHeader className="flex items-center gap-3">
                    <IconePerfil perfil={usuario.perfil} />
                    <div className="min-w-0">
                      <CardTitle className="truncate">{usuario.nome}</CardTitle>
                      <CardDescription className="truncate">
                        {usuario.perfil}
                        {PERFIS_PRIVILEGIADOS.includes(usuario.perfil) && ' · privilegiado'}
                      </CardDescription>
                      <CardDescription className="truncate text-xs">{usuario.email}</CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </button>
            ))}
      </div>
    </main>
  )
}
