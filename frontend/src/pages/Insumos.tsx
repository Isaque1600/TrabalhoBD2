import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { BadgeEstoqueBaixo } from '@/components/Badges'
import { Cabecalho } from '@/components/Cabecalho'
import { Campo } from '@/components/Campo'
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao'
import { LinhasCarregando } from '@/components/LinhasCarregando'
import { LinhaVazia } from '@/components/LinhaVazia'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FieldDescription, FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useColecao } from '@/hooks/useColecao'
import { useUsuario } from '@/lib/contextoUsuario'
import { formatarReais, lerReais } from '@/lib/dinheiro'
import { formatarDataHora, formatarNumero } from '@/lib/formatacao'
import { lerNumero, numeroParaCampo, reaisParaCampo, zNumero, zReais, zTexto } from '@/lib/formulario'
import { UNIDADES, type Insumo } from '@/types'

const esquema = z.object({
  nome: zTexto,
  unidade: z.enum(UNIDADES, 'escolha a unidade'),
  custo_unitario: zReais,
  quantidade: zNumero,
  quantidade_minima: zNumero,
})
type Valores = z.input<typeof esquema>

// Estoque no mínimo ou abaixo dele (como a vw_estoque_baixo da Unidade I).
const estoqueBaixo = (insumo: Insumo) => insumo.estoque.quantidade <= insumo.estoque.quantidade_minima

// Insumos: todos podem editar e excluir; criar e mudar o custo só Administrador
// e Gerente (criar um insumo conta como definir preço).
export function Insumos() {
  const { privilegiado } = useUsuario()
  const { dados: insumos, carregando, criar, atualizar, excluir } = useColecao('insumos')
  const [editando, setEditando] = useState<Insumo | 'novo' | null>(null)
  const baixos = insumos.filter(estoqueBaixo).length

  async function salvar(valores: Valores) {
    const corpo = {
      nome: valores.nome,
      unidade: valores.unidade,
      // sem privilégio o custo não é enviado (a API recusaria a alteração)
      ...(privilegiado && { custo_unitario: lerReais(valores.custo_unitario) }),
      estoque: {
        quantidade: lerNumero(valores.quantidade),
        quantidade_minima: lerNumero(valores.quantidade_minima),
      },
    }
    if (editando === 'novo') {
      await criar(corpo)
      toast.success('Insumo criado')
    } else if (editando) {
      await atualizar(editando._id, corpo)
      toast.success('Insumo atualizado')
    }
    setEditando(null)
  }

  async function remover(insumo: Insumo) {
    await excluir(insumo._id)
    toast.success('Insumo excluído')
  }

  return (
    <div className="space-y-4">
      <Cabecalho
        titulo="Insumos"
        descricao={`Ingredientes, custos e estoque.${baixos > 0 ? ` ${baixos} com estoque baixo.` : ''}`}
      >
        {privilegiado && (
          <Button onClick={() => setEditando('novo')}>
            <Plus />
            Novo insumo
          </Button>
        )}
      </Cabecalho>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>Unidade</TableHead>
            <TableHead className="text-right">Custo unitário</TableHead>
            <TableHead className="text-right">Estoque</TableHead>
            <TableHead className="text-right">Mínimo</TableHead>
            <TableHead>Atualizado em</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {carregando ? (
            <LinhasCarregando colunas={7} />
          ) : insumos.length === 0 ? (
            <LinhaVazia colunas={7} mensagem="Nenhum insumo cadastrado." />
          ) : (
            insumos.map((insumo) => (
              <TableRow key={insumo._id}>
                <TableCell className="font-medium">{insumo.nome}</TableCell>
                <TableCell>{insumo.unidade}</TableCell>
                <TableCell className="text-right">{formatarReais(insumo.custo_unitario)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {estoqueBaixo(insumo) && <BadgeEstoqueBaixo />}
                    {formatarNumero(insumo.estoque.quantidade)}
                  </div>
                </TableCell>
                <TableCell className="text-right">{formatarNumero(insumo.estoque.quantidade_minima)}</TableCell>
                <TableCell className="text-muted-foreground">{formatarDataHora(insumo.estoque.atualizado_em)}</TableCell>
                <TableCell className="space-x-2 text-right">
                  <Button variant="outline" size="sm" onClick={() => setEditando(insumo)}>
                    <Pencil />
                    Editar
                  </Button>
                  <ConfirmarExclusao descricao={`Excluir o insumo ${insumo.nome}?`} aoConfirmar={() => remover(insumo)} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando === 'novo' ? 'Novo insumo' : 'Editar insumo'}</DialogTitle>
          </DialogHeader>
          {editando !== null && (
            <FormularioInsumo
              inicial={editando === 'novo' ? undefined : editando}
              podeDefinirCusto={privilegiado}
              aoSalvar={salvar}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function FormularioInsumo({
  inicial,
  podeDefinirCusto,
  aoSalvar,
}: {
  inicial?: Insumo
  podeDefinirCusto: boolean
  aoSalvar: (valores: Valores) => Promise<void>
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nome: inicial?.nome ?? '',
      unidade: inicial?.unidade,
      custo_unitario: inicial ? reaisParaCampo(inicial.custo_unitario) : '',
      quantidade: inicial ? numeroParaCampo(inicial.estoque.quantidade) : '',
      quantidade_minima: inicial ? numeroParaCampo(inicial.estoque.quantidade_minima) : '',
    },
  })

  return (
    <form
      onSubmit={handleSubmit((valores) =>
        aoSalvar(valores).catch(() => {
          // erro da API: o toast já apareceu e o formulário continua aberto
        }),
      )}
    >
      <FieldGroup>
        <Campo id="nome" rotulo="Nome" erro={errors.nome}>
          <Input id="nome" {...register('nome')} />
        </Campo>
        <Campo id="unidade" rotulo="Unidade" erro={errors.unidade}>
          <Controller
            control={control}
            name="unidade"
            render={({ field }) => (
              <Select value={field.value ?? ''} onValueChange={field.onChange}>
                <SelectTrigger id="unidade" className="w-full">
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {UNIDADES.map((unidade) => (
                    <SelectItem key={unidade} value={unidade}>
                      {unidade}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Campo>
        <Campo id="custo_unitario" rotulo="Custo unitário (R$)" erro={errors.custo_unitario}>
          <Input
            id="custo_unitario"
            inputMode="decimal"
            readOnly={!podeDefinirCusto}
            className="read-only:opacity-60"
            {...register('custo_unitario')}
          />
          {!podeDefinirCusto && <FieldDescription>Só Administrador e Gerente alteram o custo.</FieldDescription>}
        </Campo>
        <div className="grid grid-cols-2 gap-4">
          <Campo id="quantidade" rotulo="Estoque" erro={errors.quantidade}>
            <Input id="quantidade" inputMode="decimal" {...register('quantidade')} />
          </Campo>
          <Campo id="quantidade_minima" rotulo="Estoque mínimo" erro={errors.quantidade_minima}>
            <Input id="quantidade_minima" inputMode="decimal" {...register('quantidade_minima')} />
          </Campo>
        </div>
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            Salvar
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
