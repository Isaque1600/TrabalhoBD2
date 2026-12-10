import { NavLink, Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { useUsuario } from '@/lib/contextoUsuario'
import { cn } from '@/lib/utils'

const LINKS = [
  { para: '/vendas', rotulo: 'Vendas', exato: true },
  { para: '/vendas/nova', rotulo: 'Nova venda', exato: true },
  { para: '/produtos', rotulo: 'Produtos' },
  { para: '/insumos', rotulo: 'Insumos' },
  { para: '/usuarios', rotulo: 'Usuários' },
]

// Sidebar com a navegação e o usuário atual; as páginas aparecem no <Outlet />.
export function Layout() {
  const { usuario, sair } = useUsuario()

  return (
    <div className="flex min-h-svh">
      <aside className="flex w-56 shrink-0 flex-col gap-4 border-r p-4">
        <span className="font-semibold">Restaurante</span>
        <nav className="flex flex-col gap-1">
          {LINKS.map(({ para, rotulo, exato }) => (
            <NavLink
              key={para}
              to={para}
              end={exato}
              className={({ isActive }) =>
                cn('rounded-md px-2 py-1 text-sm hover:bg-accent', isActive && 'bg-accent font-medium')
              }
            >
              {rotulo}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-2 border-t pt-4 text-sm">
          <div>
            <span className="block font-medium">{usuario.nome}</span>
            <span className="block text-xs text-muted-foreground">{usuario.perfil}</span>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={sair}>
            Trocar usuário
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6">
        <Outlet />
      </main>
    </div>
  )
}
