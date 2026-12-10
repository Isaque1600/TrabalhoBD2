import { Briefcase, ChefHat, HandPlatter, ShieldUser, UserRound, Wallet, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

// O perfil é texto livre na API; os conhecidos ganham um ícone próprio.
const ICONES: Record<string, LucideIcon> = {
  Administrador: ShieldUser,
  Gerente: Briefcase,
  Caixa: Wallet,
  Cozinha: ChefHat,
  Garçom: HandPlatter,
}

export function IconePerfil({ perfil, className }: { perfil: string; className?: string }) {
  const Icone = ICONES[perfil] ?? UserRound
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full bg-muted', className)}>
      <Icone className="size-4" />
    </span>
  )
}
