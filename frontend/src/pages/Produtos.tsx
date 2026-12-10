import { zodResolver } from '@hookform/resolvers/zod'
import { ClipboardList, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { BadgeAtivo } from '@/components/Badges'
import { Cabecalho } from '@/components/Cabecalho'
import { Campo } from '@/components/Campo'
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao'
import { LinhasCarregando } from '@/components/LinhasCarregando'
import { LinhaVazia } from '@/components/LinhaVazia'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useColecao } from '@/hooks/useColecao'
import { useUsuario } from '@/lib/contextoUsuario'
import { formatarReais, lerReais } from '@/lib/dinheiro'
import { formatarNumero } from '@/lib/formatacao'
import { reaisParaCampo, zReais, zTexto } from '@/lib/formulario'
import type { Insumo, Produto } from '@/types'

const esquema = z.object({
  nome: zTexto,
  descricao: z.string().trim(),
  categoria: zTexto,
  preco: zReais.refine((valor) => Number(lerReais(valor)) > 0, 'o preço deve ser maior que zero'),
  ativo: z.boolean(),
  opcoes: z
    .array(z.object({ nome: zTexto, preco_adicional: zReais }))
    .refine((lista) => new Set(lista.map((o) => o.nome.trim())).size === lista.length, 'nomes de opções repetidos'),
})
type Valores = z.infer<typeof esquema>

// Produtos: todos podem editar nome, descrição, categoria e ativo, e excluir;
// criar, mudar o preço e mexer nas opções (que têm preço) só Administrador e Gerente.
// A ficha técnica aparece só para leitura.
export function Produtos() {
  const { privilegiado } = useUsuario()
  const { dados: produtos, carregando, criar, atualizar, excluir } = useColecao('produtos')
  const { dados: insumos } = useColecao('insumos')
  const [editando, setEditando] = useState<Produto | 'novo' | null>(null)
  const [fichaDe, setFichaDe] = useState<Produto | null>(null)

  const categorias = [...new Set(produtos.map((p) => p.categoria))].sort()

  async function salvar(valores: Valores) {
    const corpo = {
      nome: valores.nome,
      categoria: valores.categoria,
      ativo: valores.ativo,
      ...((valores.descricao || editando !== 'novo') && { descricao: valores.descricao }),
      // sem privilégio, preço e opções não são enviados (a API recusaria a alteração)
      ...(privilegiado && {
        preco: lerReais(valores.preco),
        opcoes: valores.opcoes.map((o) => ({ nome: o.nome.trim(), preco_adicional: lerReais(o.preco_adicional) })),
      }),
    }
    if (editando === 'novo') {
      await criar(corpo)
      toast.success('Produto criado')
    } else if (editando) {
      await atualizar(editando._id, corpo)
      toast.success('Produto atualizado')
    }
    setEditando(null)
  }

  async function remover(produto: Produto) {
    await excluir(produto._id)
    toast.success('Produto excluído')
  }

  return (
    <div className="space-y-4">
      <Cabecalho titulo="Produtos" descricao="Cardápio, opções e ficha técnica.">
        {privilegiado && (
          <Button onClick={() => setEditando('novo')}>
            <Plus />
            Novo produto
          </Button>
        )}
      </Cabecalho>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>Categoria</TableHead>
            <TableHead className="text-right">Preço</TableHead>
            <TableHead>Opções</TableHead>
            <TableHead>Ativo</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {carregando ? (
            <LinhasCarregando colunas={6} />
          ) : produtos.length === 0 ? (
            <LinhaVazia colunas={6} mensagem="Nenhum produto cadastrado." />
          ) : (
            produtos.map((produto) => (
              <TableRow key={produto._id}>
                <TableCell>
                  <span className="block font-medium">{produto.nome}</span>
                  {produto.descricao && (
                    <span className="block text-xs text-muted-foreground">{produto.descricao}</span>
                  )}
                </TableCell>
                <TableCell>{produto.categoria}</TableCell>
                <TableCell className="text-right">{formatarReais(produto.preco)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {produto.opcoes.length === 0 && <span className="text-muted-foreground">—</span>}
                    {produto.opcoes.map((o) => (
                      <Badge key={o.nome} variant="outline">
                        {o.nome} +{formatarReais(o.preco_adicional)}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <BadgeAtivo ativo={produto.ativo} />
                </TableCell>
                <TableCell className="space-x-2 text-right whitespace-nowrap">
                  <Button variant="outline" size="sm" onClick={() => setFichaDe(produto)}>
                    <ClipboardList />
                    Ficha técnica
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setEditando(produto)}>
                    <Pencil />
                    Editar
                  </Button>
                  <ConfirmarExclusao descricao={`Excluir o produto ${produto.nome}?`} aoConfirmar={() => remover(produto)} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando === 'novo' ? 'Novo produto' : 'Editar produto'}</DialogTitle>
          </DialogHeader>
          {editando !== null && (
            <FormularioProduto
              inicial={editando === 'novo' ? undefined : editando}
              categorias={categorias}
              podeDefinirPrecos={privilegiado}
              aoSalvar={salvar}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={fichaDe !== null} onOpenChange={(aberto) => !aberto && setFichaDe(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ficha técnica: {fichaDe?.nome}</DialogTitle>
          </DialogHeader>
          {fichaDe && <FichaTecnica produto={fichaDe} insumos={insumos} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Insumos usados por unidade do produto (só leitura).
function FichaTecnica({ produto, insumos }: { produto: Produto; insumos: Insumo[] }) {
  if (produto.ficha_tecnica.length === 0) {
    return <p className="text-sm text-muted-foreground">Este produto não tem ficha técnica.</p>
  }
  const insumoPorId = new Map(insumos.map((i) => [i._id, i]))
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Insumo</TableHead>
          <TableHead className="text-right">Quantidade</TableHead>
          <TableHead>Unidade</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {produto.ficha_tecnica.map((item) => {
          const insumo = insumoPorId.get(item.insumo_id)
          return (
            <TableRow key={item.insumo_id}>
              <TableCell>{insumo?.nome ?? `Insumo removido (${item.insumo_id})`}</TableCell>
              <TableCell className="text-right">{formatarNumero(item.quantidade)}</TableCell>
              <TableCell>{insumo?.unidade ?? '—'}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

function FormularioProduto({
  inicial,
  categorias,
  podeDefinirPrecos,
  aoSalvar,
}: {
  inicial?: Produto
  categorias: string[]
  podeDefinirPrecos: boolean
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
      descricao: inicial?.descricao ?? '',
      categoria: inicial?.categoria ?? '',
      preco: inicial ? reaisParaCampo(inicial.preco) : '',
      ativo: inicial?.ativo ?? true,
      opcoes: (inicial?.opcoes ?? []).map((o) => ({ nome: o.nome, preco_adicional: reaisParaCampo(o.preco_adicional) })),
    },
  })
  const opcoes = useFieldArray({ control, name: 'opcoes' })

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
        <Campo id="descricao" rotulo="Descrição" erro={errors.descricao}>
          <Textarea id="descricao" rows={2} {...register('descricao')} />
        </Campo>
        <div className="grid grid-cols-2 gap-4">
          <Campo id="categoria" rotulo="Categoria" erro={errors.categoria}>
            <Input id="categoria" list="categorias" {...register('categoria')} />
            <datalist id="categorias">
              {categorias.map((categoria) => (
                <option key={categoria} value={categoria} />
              ))}
            </datalist>
          </Campo>
          <Campo id="preco" rotulo="Preço (R$)" erro={errors.preco}>
            <Input
              id="preco"
              inputMode="decimal"
              readOnly={!podeDefinirPrecos}
              className="read-only:opacity-60"
              {...register('preco')}
            />
          </Campo>
        </div>

        <FieldSet>
          <FieldLegend variant="label">Opções</FieldLegend>
          {!podeDefinirPrecos && (
            <FieldDescription>Só Administrador e Gerente alteram o preço e as opções.</FieldDescription>
          )}
          {opcoes.fields.map((campo, indice) => (
            <div key={campo.id} className="flex items-start gap-2">
              <Field data-invalid={!!errors.opcoes?.[indice]?.nome}>
                <Input
                  aria-label="Nome da opção"
                  placeholder="Nome"
                  readOnly={!podeDefinirPrecos}
                  className="read-only:opacity-60"
                  {...register(`opcoes.${indice}.nome`)}
                />
                <FieldError errors={[errors.opcoes?.[indice]?.nome]} />
              </Field>
              <Field data-invalid={!!errors.opcoes?.[indice]?.preco_adicional} className="w-32 shrink-0">
                <Input
                  aria-label="Preço adicional (R$)"
                  placeholder="+ R$"
                  inputMode="decimal"
                  readOnly={!podeDefinirPrecos}
                  className="read-only:opacity-60"
                  {...register(`opcoes.${indice}.preco_adicional`)}
                />
                <FieldError errors={[errors.opcoes?.[indice]?.preco_adicional]} />
              </Field>
              {podeDefinirPrecos && (
                <Button type="button" variant="ghost" size="sm" onClick={() => opcoes.remove(indice)}>
                  Remover
                </Button>
              )}
            </div>
          ))}
          <FieldError errors={[errors.opcoes?.root ?? errors.opcoes]} />
          {podeDefinirPrecos && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => opcoes.append({ nome: '', preco_adicional: '' })}
            >
              Adicionar opção
            </Button>
          )}
        </FieldSet>

        <Controller
          control={control}
          name="ativo"
          render={({ field }) => (
            <Field orientation="horizontal">
              <Checkbox id="ativo" checked={field.value} onCheckedChange={(marcado) => field.onChange(marcado === true)} />
              <FieldLabel htmlFor="ativo">Ativo</FieldLabel>
            </Field>
          )}
        />
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            Salvar
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
