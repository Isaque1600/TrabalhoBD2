import { zodResolver } from '@hookform/resolvers/zod'
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form'
import { z } from 'zod'
import { Campo } from '@/components/Campo'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatarReais, lerReais, multiplicarReais, somarReais } from '@/lib/dinheiro'
import { reaisParaCampo, zReais } from '@/lib/formulario'
import { ROTULO_ATENDIMENTO, ROTULO_PAGAMENTO, ROTULO_STATUS } from '@/lib/vendas'
import {
  FORMAS_PAGAMENTO,
  STATUS_VENDA,
  TIPOS_ATENDIMENTO,
  type Opcao,
  type Produto,
  type Venda,
} from '@/types'

// Formulário de venda, usado na página /vendas/nova e no Dialog de edição.
//
// Preços: a API é quem define. Usuário comum só escolhe produtos, quantidades e
// opções; os preços aparecem como prévia (o registrado na venda para itens que
// já estavam nela, o atual do produto para itens novos). Administrador e
// Gerente podem alterar o preço do item e de cada opção, e esses valores são enviados.

const SEM_PAGAMENTO = 'nenhuma' // o Select não aceita valor vazio
const INTEIRO_POSITIVO = /^[1-9]\d*$/

function criarEsquema(privilegiado: boolean) {
  const zPreco = privilegiado ? zReais : z.string()
  return z
    .object({
      tipo_atendimento: z.enum(TIPOS_ATENDIMENTO, 'escolha o tipo de atendimento'),
      mesa: z.string(),
      status: z.enum(STATUS_VENDA),
      forma_pagamento: z.enum([...FORMAS_PAGAMENTO, SEM_PAGAMENTO]),
      itens: z
        .array(
          z.object({
            produto_id: z.string().min(1, 'escolha o produto'),
            nome: z.string(), // nome registrado na venda (item que já existia)
            quantidade: z.string().regex(INTEIRO_POSITIVO, 'inteiro maior que zero'),
            observacao: z.string(),
            preco: zPreco,
            opcoes: z.array(z.object({ nome: z.string(), marcada: z.boolean(), preco_adicional: zPreco })),
          }),
        )
        .min(1, 'a venda precisa de ao menos um item'),
    })
    .superRefine((venda, ctx) => {
      // Regras da Unidade I (a API confere de novo)
      if (venda.tipo_atendimento === 'MESA' && !INTEIRO_POSITIVO.test(venda.mesa.trim())) {
        ctx.addIssue({ code: 'custom', path: ['mesa'], message: 'obrigatória no atendimento em mesa' })
      }
      if (venda.status === 'PAGA' && venda.forma_pagamento === SEM_PAGAMENTO) {
        ctx.addIssue({ code: 'custom', path: ['forma_pagamento'], message: 'obrigatória quando a venda está paga' })
      }
    })
}
type Valores = z.input<ReturnType<typeof criarEsquema>>
type ValoresItem = Valores['itens'][number]

// Opções que o item pode ter: as já registradas (marcadas, com o preço registrado)
// e as demais do produto (desmarcadas, com o preço atual).
function opcoesDoItem(produto: Produto | undefined, registradas: Opcao[] = []): ValoresItem['opcoes'] {
  const lista = registradas.map((o) => ({ nome: o.nome, marcada: true, preco_adicional: reaisParaCampo(o.preco_adicional) }))
  for (const o of produto?.opcoes ?? []) {
    if (!lista.some((x) => x.nome === o.nome)) {
      lista.push({ nome: o.nome, marcada: false, preco_adicional: reaisParaCampo(o.preco_adicional) })
    }
  }
  return lista
}

const ITEM_VAZIO: ValoresItem = { produto_id: '', nome: '', quantidade: '1', observacao: '', preco: '', opcoes: [] }

// Subtotal de um item: quantidade × (preço + adicionais marcados); null se algum valor for inválido.
function subtotal(item: ValoresItem | undefined): string | null {
  if (!item) return null
  const valores = [item.preco, ...(item.opcoes ?? []).filter((o) => o.marcada).map((o) => o.preco_adicional)].map(lerReais)
  if (valores.some((v) => v === null) || !INTEIRO_POSITIVO.test(item.quantidade)) return null
  return multiplicarReais(somarReais(valores as string[]), Number(item.quantidade))
}

// Corpo enviado à API (POST na criação, PUT na edição).
function paraApi(valores: Valores, privilegiado: boolean) {
  return {
    tipo_atendimento: valores.tipo_atendimento,
    ...(valores.tipo_atendimento === 'MESA' && { mesa: Number(valores.mesa) }),
    status: valores.status,
    ...(valores.forma_pagamento !== SEM_PAGAMENTO && { forma_pagamento: valores.forma_pagamento }),
    itens: valores.itens.map((item) => ({
      produto_id: item.produto_id,
      quantidade: Number(item.quantidade),
      ...(item.observacao.trim() && { observacao: item.observacao.trim() }),
      ...(privilegiado && { preco: lerReais(item.preco) }),
      opcoes: item.opcoes
        .filter((o) => o.marcada)
        .map((o) => (privilegiado ? { nome: o.nome, preco_adicional: lerReais(o.preco_adicional) } : o.nome)),
    })),
  }
}

export type CorpoVenda = ReturnType<typeof paraApi>

export function FormularioVenda({
  inicial,
  produtos,
  privilegiado,
  aoSalvar,
}: {
  inicial?: Venda
  produtos: Produto[]
  privilegiado: boolean
  aoSalvar: (corpo: CorpoVenda) => Promise<void>
}) {
  const produtoPorId = new Map(produtos.map((p) => [p._id, p]))
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(criarEsquema(privilegiado)),
    defaultValues: inicial
      ? {
          tipo_atendimento: inicial.tipo_atendimento,
          mesa: inicial.mesa !== undefined ? String(inicial.mesa) : '',
          status: inicial.status,
          forma_pagamento: inicial.forma_pagamento ?? SEM_PAGAMENTO,
          itens: inicial.itens.map((item) => ({
            produto_id: item.produto_id,
            nome: item.nome,
            quantidade: String(item.quantidade),
            observacao: item.observacao ?? '',
            preco: reaisParaCampo(item.preco),
            opcoes: opcoesDoItem(produtoPorId.get(item.produto_id), item.opcoes),
          })),
        }
      : { mesa: '', status: 'ABERTA', forma_pagamento: SEM_PAGAMENTO, itens: [ITEM_VAZIO] },
  })
  const itens = useFieldArray({ control, name: 'itens' })
  const valores = useWatch({ control })
  const subtotais = (valores.itens ?? []).map((item) => subtotal(item as ValoresItem | undefined))
  const total = subtotais.every((s) => s !== null) ? somarReais(subtotais as string[]) : null

  return (
    <form
      onSubmit={handleSubmit((dados) =>
        aoSalvar(paraApi(dados, privilegiado)).catch(() => {
          // erro da API: o toast já apareceu e o formulário continua preenchido
        }),
      )}
    >
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Campo id="tipo_atendimento" rotulo="Atendimento" erro={errors.tipo_atendimento}>
            <SelectSimples
              control={control}
              nome="tipo_atendimento"
              opcoes={TIPOS_ATENDIMENTO.map((t) => [t, ROTULO_ATENDIMENTO[t]])}
            />
          </Campo>
          {valores.tipo_atendimento === 'MESA' && (
            <Campo id="mesa" rotulo="Mesa" erro={errors.mesa}>
              <Input id="mesa" inputMode="numeric" {...register('mesa')} />
            </Campo>
          )}
          <Campo id="status" rotulo="Status" erro={errors.status}>
            <SelectSimples control={control} nome="status" opcoes={STATUS_VENDA.map((s) => [s, ROTULO_STATUS[s]])} />
          </Campo>
          <Campo id="forma_pagamento" rotulo="Pagamento" erro={errors.forma_pagamento}>
            <SelectSimples
              control={control}
              nome="forma_pagamento"
              opcoes={[[SEM_PAGAMENTO, 'Não informado'], ...FORMAS_PAGAMENTO.map((f) => [f, ROTULO_PAGAMENTO[f]] as const)]}
            />
          </Campo>
        </div>

        <FieldSet>
          <FieldLegend variant="label">Itens</FieldLegend>
          {!privilegiado && (
            <FieldDescription>Os preços são definidos pela API; os valores abaixo são uma prévia.</FieldDescription>
          )}
          {itens.fields.map((campo, indice) => (
            <CamposItem
              key={campo.id}
              indice={indice}
              control={control}
              register={register}
              setValue={setValue}
              produtos={produtos}
              privilegiado={privilegiado}
              subtotal={subtotais[indice] ?? null}
              erros={errors.itens?.[indice]}
              aoRemover={itens.fields.length > 1 ? () => itens.remove(indice) : undefined}
            />
          ))}
          <FieldError errors={[errors.itens?.root ?? errors.itens]} />
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => itens.append(ITEM_VAZIO)}>
            Adicionar item
          </Button>
        </FieldSet>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
          <span className="text-sm">
            Total {privilegiado ? '' : 'estimado '}
            <strong>{total !== null ? formatarReais(total) : '—'}</strong>
            <span className="block text-xs text-muted-foreground">O total final é calculado pela API.</span>
          </span>
          <Button type="submit" disabled={isSubmitting}>
            Salvar venda
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}

// Select ligado a um campo do formulário, com pares [valor, rótulo].
function SelectSimples({
  control,
  nome,
  opcoes,
}: {
  control: Control<Valores>
  nome: 'tipo_atendimento' | 'status' | 'forma_pagamento'
  opcoes: (readonly [string, string])[]
}) {
  return (
    <Controller
      control={control}
      name={nome}
      render={({ field }) => (
        <Select value={field.value ?? ''} onValueChange={field.onChange}>
          <SelectTrigger id={nome} className="w-full">
            <SelectValue placeholder="Escolha" />
          </SelectTrigger>
          <SelectContent>
            {opcoes.map(([valor, rotulo]) => (
              <SelectItem key={valor} value={valor}>
                {rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  )
}

type ErrosItem = NonNullable<FieldErrors<Valores>['itens']>[number]

function CamposItem({
  indice,
  control,
  register,
  setValue,
  produtos,
  privilegiado,
  subtotal,
  erros,
  aoRemover,
}: {
  indice: number
  control: Control<Valores>
  register: UseFormRegister<Valores>
  setValue: UseFormSetValue<Valores>
  produtos: Produto[]
  privilegiado: boolean
  subtotal: string | null
  erros?: ErrosItem
  aoRemover?: () => void
}) {
  const item = useWatch({ control, name: `itens.${indice}` }) ?? ITEM_VAZIO // vazio por um instante ao remover
  const opcoes = useFieldArray({ control, name: `itens.${indice}.opcoes` })

  // Produtos que podem ser escolhidos: os ativos e o que o item já tem (mesmo inativo ou excluído).
  const escolhiveis = produtos.filter((p) => p.ativo || p._id === item.produto_id)
  const semCadastro = item.produto_id && !produtos.some((p) => p._id === item.produto_id)

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="grid grid-cols-2 items-start gap-2 sm:grid-cols-[1fr_6rem_8rem]">
        <Field data-invalid={!!erros?.produto_id} className="col-span-2 sm:col-span-1">
          <FieldLabel htmlFor={`itens.${indice}.produto_id`}>Produto</FieldLabel>
          <Controller
            control={control}
            name={`itens.${indice}.produto_id`}
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(id) => {
                  // Produto trocado: preço atual e opções do novo produto (a API faz o mesmo)
                  const produto = produtos.find((p) => p._id === id)
                  field.onChange(id)
                  opcoes.replace(opcoesDoItem(produto))
                  setValue(`itens.${indice}.preco`, produto ? reaisParaCampo(produto.preco) : '')
                  setValue(`itens.${indice}.nome`, '')
                }}
              >
                <SelectTrigger id={`itens.${indice}.produto_id`} className="w-full">
                  <SelectValue placeholder="Escolha o produto" />
                </SelectTrigger>
                <SelectContent>
                  {semCadastro && <SelectItem value={item.produto_id}>{item.nome} (removido)</SelectItem>}
                  {escolhiveis.map((p) => (
                    <SelectItem key={p._id} value={p._id}>
                      {p.nome} — {formatarReais(p.preco)}
                      {!p.ativo && ' (inativo)'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[erros?.produto_id]} />
        </Field>
        <Field data-invalid={!!erros?.quantidade}>
          <FieldLabel htmlFor={`itens.${indice}.quantidade`}>Qtd.</FieldLabel>
          <Input id={`itens.${indice}.quantidade`} inputMode="numeric" {...register(`itens.${indice}.quantidade`)} />
          <FieldError errors={[erros?.quantidade]} />
        </Field>
        <Field data-invalid={!!erros?.preco}>
          <FieldLabel htmlFor={`itens.${indice}.preco`}>Preço (R$)</FieldLabel>
          <Input
            id={`itens.${indice}.preco`}
            inputMode="decimal"
            readOnly={!privilegiado}
            className="read-only:opacity-60"
            {...register(`itens.${indice}.preco`)}
          />
          <FieldError errors={[erros?.preco]} />
        </Field>
      </div>

      {opcoes.fields.length > 0 && (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {opcoes.fields.map((opcao, j) => (
            <div key={opcao.id} className="flex items-center gap-2">
              <Controller
                control={control}
                name={`itens.${indice}.opcoes.${j}.marcada`}
                render={({ field }) => (
                  <Checkbox
                    id={`itens.${indice}.opcoes.${j}`}
                    checked={field.value}
                    onCheckedChange={(marcado) => field.onChange(marcado === true)}
                  />
                )}
              />
              <FieldLabel htmlFor={`itens.${indice}.opcoes.${j}`} className="font-normal">
                {opcao.nome}
              </FieldLabel>
              {privilegiado ? (
                <Input
                  aria-label={`Preço adicional de ${opcao.nome} (R$)`}
                  inputMode="decimal"
                  className="h-7 w-20"
                  aria-invalid={!!erros?.opcoes?.[j]?.preco_adicional}
                  {...register(`itens.${indice}.opcoes.${j}.preco_adicional`)}
                />
              ) : (
                <span className="text-xs text-muted-foreground">
                  +{formatarReais(lerReais(item.opcoes?.[j]?.preco_adicional ?? '') ?? '0')}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Input className="min-w-48 flex-1" placeholder="Observação" aria-label="Observação" {...register(`itens.${indice}.observacao`)} />
        <span className="ml-auto w-28 shrink-0 text-right text-sm font-medium">{subtotal !== null ? formatarReais(subtotal) : '—'}</span>
        {aoRemover && (
          <Button type="button" variant="ghost" size="sm" onClick={aoRemover}>
            Remover
          </Button>
        )}
      </div>
    </div>
  )
}
