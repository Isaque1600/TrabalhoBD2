import { CircleCheck, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { BadgeStatus } from '@/components/Badges'
import { Cabecalho } from '@/components/Cabecalho'
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao'
import { FormularioVenda, type CorpoVenda } from '@/components/FormularioVenda'
import { FormularioVendaFinalizada, type CorpoVendaFinalizada } from '@/components/FormularioVendaFinalizada'
import { LinhasCarregando } from '@/components/LinhasCarregando'
import { LinhaVazia } from '@/components/LinhaVazia'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useColecao } from '@/hooks/useColecao'
import { useUsuario } from '@/lib/contextoUsuario'
import { formatarReais } from '@/lib/dinheiro'
import { formatarDataHora } from '@/lib/formatacao'
import { descreverAtendimento, descreverItem, estaFinalizada, ROTULO_PAGAMENTO, ROTULO_STATUS } from '@/lib/vendas'
import { STATUS_VENDA, type StatusVenda, type Venda } from '@/types'

const TODOS = 'todos' // o Select não aceita valor vazio

// Vendas: todos podem registrar e editar; excluir só Administrador e Gerente.
// Venda finalizada (Entregue, Paga ou Cancelada) só muda status e pagamento.
export function Vendas() {
  const { privilegiado } = useUsuario()
  const [status, setStatus] = useState<StatusVenda | typeof TODOS>(TODOS)
  // Filtro feito pela API: GET /api/vendas?status=ABERTA
  const { dados: vendas, carregando, substituir, atualizar, excluir } = useColecao(
    'vendas',
    status === TODOS ? undefined : { status },
  )
  const { dados: produtos } = useColecao('produtos')
  const [editando, setEditando] = useState<Venda | null>(null)

  // Mais recentes primeiro
  const ordenadas = [...vendas].sort((a, b) => b.data_venda.localeCompare(a.data_venda))

  async function salvar(corpo: CorpoVenda) {
    if (!editando) return
    const atualizada = await substituir(editando._id, corpo) // PUT: mantém atendente e data
    toast.success(`Venda atualizada: ${formatarReais(atualizada.total)}`)
    setEditando(null)
  }

  async function salvarFinalizada(corpo: CorpoVendaFinalizada) {
    if (!editando) return
    await atualizar(editando._id, corpo) // PATCH: só status e forma de pagamento
    toast.success('Venda atualizada')
    setEditando(null)
  }

  async function remover(venda: Venda) {
    await excluir(venda._id)
    toast.success('Venda excluída')
  }

  return (
    <div className="space-y-4">
      <Cabecalho titulo="Vendas" descricao="Pedidos registrados, dos mais recentes aos mais antigos.">
        <Select value={status} onValueChange={(valor) => setStatus(valor as typeof status)}>
          <SelectTrigger className="w-44" aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os status</SelectItem>
            {STATUS_VENDA.map((s) => (
              <SelectItem key={s} value={s}>
                {ROTULO_STATUS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button asChild>
          <Link to="/vendas/nova">
            <Plus />
            Nova venda
          </Link>
        </Button>
      </Cabecalho>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Atendente</TableHead>
            <TableHead>Atendimento</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Pagamento</TableHead>
            <TableHead>Itens</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {carregando ? (
            <LinhasCarregando colunas={8} />
          ) : ordenadas.length === 0 ? (
            <LinhaVazia
              colunas={8}
              mensagem={
                status === TODOS ? 'Nenhuma venda registrada.' : `Nenhuma venda com status "${ROTULO_STATUS[status]}".`
              }
            />
          ) : (
            ordenadas.map((venda) => (
              <TableRow key={venda._id}>
                <TableCell className="whitespace-nowrap">{formatarDataHora(venda.data_venda)}</TableCell>
                <TableCell>{venda.atendente.nome}</TableCell>
                <TableCell>{descreverAtendimento(venda)}</TableCell>
                <TableCell>
                  <BadgeStatus status={venda.status} />
                </TableCell>
                <TableCell>{venda.forma_pagamento ? ROTULO_PAGAMENTO[venda.forma_pagamento] : '—'}</TableCell>
                <TableCell className="text-xs whitespace-normal">
                  {venda.itens.map((item, i) => (
                    <span key={i} className="block">
                      {descreverItem(item)}
                    </span>
                  ))}
                </TableCell>
                <TableCell className="text-right font-medium">{formatarReais(venda.total)}</TableCell>
                <TableCell className="space-x-2 text-right whitespace-nowrap">
                  <Button variant="outline" size="sm" onClick={() => setEditando(venda)}>
                    {estaFinalizada(venda) ? <CircleCheck /> : <Pencil />}
                    {estaFinalizada(venda) ? 'Status' : 'Editar'}
                  </Button>
                  {privilegiado && (
                    <ConfirmarExclusao
                      descricao={`Excluir a venda de ${formatarDataHora(venda.data_venda)} (${formatarReais(venda.total)})?`}
                      aoConfirmar={() => remover(venda)}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{editando && estaFinalizada(editando) ? 'Venda finalizada' : 'Editar venda'}</DialogTitle>
            {editando && (
              <DialogDescription>
                {formatarDataHora(editando.data_venda)} · atendente {editando.atendente.nome}.{' '}
                {estaFinalizada(editando)
                  ? 'Os itens não podem mais mudar; só o status e a forma de pagamento.'
                  : 'Itens que continuam com o mesmo produto mantêm o preço registrado.'}
              </DialogDescription>
            )}
          </DialogHeader>
          {editando &&
            (estaFinalizada(editando) ? (
              <FormularioVendaFinalizada venda={editando} aoSalvar={salvarFinalizada} />
            ) : (
              <FormularioVenda inicial={editando} produtos={produtos} aoSalvar={salvar} />
            ))}
        </DialogContent>
      </Dialog>
    </div>
  )
}
