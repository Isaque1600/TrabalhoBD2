import { Badge } from '@/components/ui/badge'
import { ROTULO_STATUS } from '@/lib/vendas'
import { cn } from '@/lib/utils'
import type { StatusVenda } from '@/types'

const COR_STATUS: Record<StatusVenda, string> = {
  ABERTA: 'bg-sky-500/15 text-sky-300',
  EM_PREPARO: 'bg-amber-500/15 text-amber-300',
  ENTREGUE: 'bg-violet-500/15 text-violet-300',
  PAGA: 'bg-emerald-500/15 text-emerald-300',
  CANCELADA: 'bg-red-500/15 text-red-300',
}

export function BadgeStatus({ status }: { status: StatusVenda }) {
  return <Badge className={cn('border-transparent', COR_STATUS[status])}>{ROTULO_STATUS[status]}</Badge>
}

export function BadgeAtivo({ ativo }: { ativo: boolean }) {
  return ativo ? (
    <Badge className="border-transparent bg-emerald-500/15 text-emerald-300">Ativo</Badge>
  ) : (
    <Badge variant="outline" className="text-muted-foreground">
      Inativo
    </Badge>
  )
}

export function BadgeEstoqueBaixo() {
  return <Badge variant="destructive">Estoque baixo</Badge>
}
