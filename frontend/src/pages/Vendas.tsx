import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao'
import { FormularioVenda, type CorpoVenda } from '@/components/FormularioVenda'
import { LinhasCarregando } from '@/components/LinhasCarregando'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useColecao } from '@/hooks/useColecao'
import { useUsuario } from '@/lib/contextoUsuario'
import { formatarReais } from '@/lib/dinheiro'
import { formatarDataHora } from '@/lib/formatacao'
import { descreverAtendimento, descreverItem, ROTULO_PAGAMENTO, ROTULO_STATUS } from '@/lib/vendas'
import type { Venda } from '@/types'

// Vendas: todos podem registrar e editar; excluir só Administrador e Gerente.
export function Vendas() {
  const { privilegiado } = useUsuario()
  const { dados: vendas, carregando, substituir, excluir } = useColecao('vendas')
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

  async function remover(venda: Venda) {
    await excluir(venda._id)
    toast.success('Venda excluída')
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Vendas</h1>
        <Button asChild>
          <Link to="/vendas/nova">Nova venda</Link>
        </Button>
      </div>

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
          ) : (
            ordenadas.map((venda) => (
              <TableRow key={venda._id}>
                <TableCell className="whitespace-nowrap">{formatarDataHora(venda.data_venda)}</TableCell>
                <TableCell>{venda.atendente.nome}</TableCell>
                <TableCell>{descreverAtendimento(venda)}</TableCell>
                <TableCell>{ROTULO_STATUS[venda.status]}</TableCell>
                <TableCell>{venda.forma_pagamento ? ROTULO_PAGAMENTO[venda.forma_pagamento] : '—'}</TableCell>
                <TableCell className="text-xs whitespace-normal">
                  {venda.itens.map((item, i) => (
                    <span key={i} className="block">
                      {descreverItem(item)}
                    </span>
                  ))}
                </TableCell>
                <TableCell className="text-right">{formatarReais(venda.total)}</TableCell>
                <TableCell className="space-x-2 text-right whitespace-nowrap">
                  <Button variant="outline" size="sm" onClick={() => setEditando(venda)}>
                    Editar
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
            <DialogTitle>Editar venda</DialogTitle>
            {editando && (
              <DialogDescription>
                {formatarDataHora(editando.data_venda)} · atendente {editando.atendente.nome}. Itens que continuam com o
                mesmo produto mantêm o preço registrado.
              </DialogDescription>
            )}
          </DialogHeader>
          {editando && (
            <FormularioVenda inicial={editando} produtos={produtos} privilegiado={privilegiado} aoSalvar={salvar} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
