import { ArrowLeftRight, CirclePlus, Package, Receipt, UtensilsCrossed, Users, type LucideIcon } from 'lucide-react'
import { matchPath, NavLink, Outlet, useLocation } from 'react-router'
import { IconePerfil } from '@/components/IconePerfil'
import { Separator } from '@/components/ui/separator'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { useUsuario } from '@/lib/contextoUsuario'
import { cn } from '@/lib/utils'

interface Link {
  para: string
  rotulo: string
  icone: LucideIcon
  exato?: boolean
}

const GRUPOS: { titulo: string; links: Link[] }[] = [
  {
    titulo: 'Atendimento',
    links: [
      { para: '/vendas', rotulo: 'Vendas', icone: Receipt, exato: true },
      { para: '/vendas/nova', rotulo: 'Nova venda', icone: CirclePlus, exato: true },
    ],
  },
  {
    titulo: 'Cadastros',
    links: [
      { para: '/produtos', rotulo: 'Produtos', icone: UtensilsCrossed },
      { para: '/insumos', rotulo: 'Insumos', icone: Package },
      { para: '/usuarios', rotulo: 'Usuários', icone: Users },
    ],
  },
]

const TODOS_OS_LINKS = GRUPOS.flatMap((g) => g.links)

// Blocos do topo e do rodapé: com a sidebar recolhida, o texto some e o ícone fica centralizado.
const BLOCO_RECOLHIVEL =
  'flex h-12 items-center gap-2 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'
const SOME_RECOLHIDA = 'group-data-[collapsible=icon]:hidden'

// Sidebar (recolhível no desktop, gaveta no celular) e a página atual no <Outlet />.
export function Layout() {
  const { pathname } = useLocation()
  const atual = TODOS_OS_LINKS.find((l) => matchPath({ path: l.para, end: l.exato ?? false }, pathname))

  return (
    <SidebarProvider>
      <MenuLateral />
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <span className="text-sm text-muted-foreground">{atual?.rotulo}</span>
        </header>
        <div className="flex-1 p-4 md:p-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

function MenuLateral() {
  const { usuario, sair } = useUsuario()
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        {/* Recolhida: só o ícone, centralizado */}
        <div className={BLOCO_RECOLHIVEL}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <UtensilsCrossed className="size-4" />
          </span>
          <span className={cn('leading-tight', SOME_RECOLHIDA)}>
            <span className="block font-semibold">Restaurante</span>
            <span className="block text-xs text-muted-foreground">CRUD com MongoDB</span>
          </span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {GRUPOS.map((grupo) => (
          <SidebarGroup key={grupo.titulo}>
            <SidebarGroupLabel>{grupo.titulo}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {grupo.links.map(({ para, rotulo, icone: Icone, exato }) => (
                  <SidebarMenuItem key={para}>
                    <SidebarMenuButton
                      asChild
                      tooltip={rotulo}
                      isActive={!!matchPath({ path: para, end: exato ?? false }, pathname)}
                    >
                      <NavLink to={para} end={exato} onClick={() => setOpenMobile(false)}>
                        <Icone />
                        <span>{rotulo}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <div className={BLOCO_RECOLHIVEL} title={`${usuario.nome} (${usuario.perfil})`}>
              <IconePerfil perfil={usuario.perfil} className="size-8" />
              <span className={cn('min-w-0 leading-tight', SOME_RECOLHIDA)}>
                <span className="block truncate font-medium">{usuario.nome}</span>
                <span className="block truncate text-xs text-muted-foreground">{usuario.perfil}</span>
              </span>
            </div>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Trocar usuário" onClick={sair}>
              <ArrowLeftRight />
              <span>Trocar usuário</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
