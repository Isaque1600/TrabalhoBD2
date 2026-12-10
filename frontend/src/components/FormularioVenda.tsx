import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, X } from 'lucide-react'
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
import { FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet, Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatarReais, multiplicarReais, somarReais } from '@/lib/dinheiro'
import { ROTULO_ATENDIMENTO, ROTULO_PAGAMENTO, ROTULO_STATUS } from '@/lib/vendas'
import { FORMAS_PAGAMENTO, STATUS_VENDA, TIPOS_ATENDIMENTO, type Opcao, type Produto, type Venda } from '@/types'

// Formulário de venda, usado na página /vendas/nova e no Dialog de edição de
// uma venda que ainda não foi finalizada.
//
// Preços: o front só mostra; quem define é a API, com os valores do banco.
// Nada de preço é enviado. A tela usa as mesmas regras da API para mostrar o
// total: item que já estava na venda mantém o preço registrado; produto novo
// (ou trocado) e adicional novo entram pelo preço atual do cadastro.

export const SEM_PAGAMENTO = 'nenhuma' // o Select não aceita valor vazio
const INTEIRO_POSITIVO = /^[1-9]\d*$/

const esquema = z
  .object({
    tipo_atendimento: z.enum(TIPOS_ATENDIMENTO, 'escolha o tipo de atendimento'),
    mesa: z.string(),
    status: z.enum(STATUS_VENDA),
    forma_pagamento: z.enum([...FORMAS_PAGAMENTO, SEM_PAGAMENTO]),
    itens: z
      .array(
        z.object({
          produto_id: z.string().min(1, 'escolha o produto'),
          quantidade: z.string().regex(INTEIRO_POSITIVO, 'inteiro maior que zero'),
          observacao: z.string(),
          opcoes: z.array(z.object({ nome: z.string() })),
          // Só para exibir: o que estava registrado na venda (vazio em item novo)
          nome_registrado: z.string(),
          preco_registrado: z.string(),
          opcoes_registradas: z.array(z.object({ nome: z.string(), preco_adicional: z.string() })),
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
type Valores = z.input<typeof esquema>
type ValoresItem = Valores['itens'][number]

const ITEM_VAZIO: ValoresItem = {
  produto_id: '',
  quantidade: '1',
  observacao: '',
  opcoes: [],
  nome_registrado: '',
  preco_registrado: '',
  opcoes_registradas: [],
}

// Preço unitário e adicionais como a API vai calcular (registrado ou atual).
function precoDoItem(item: ValoresItem, produto: Produto | undefined): string | null {
  return item.preco_registrado || produto?.preco || null
}

function precoDoAdicional(item: ValoresItem, produto: Produto | undefined, nome: string): string | null {
  return (
    item.opcoes_registradas.find((o) => o.nome === nome)?.preco_adicional ??
    produto?.opcoes.find((o) => o.nome === nome)?.preco_adicional ??
    null
  )
}

// Subtotal: quantidade × (preço + adicionais); null enquanto o item está incompleto.
function subtotal(item: ValoresItem | undefined, produto: Produto | undefined): string | null {
  if (!item || !INTEIRO_POSITIVO.test(item.quantidade)) return null
  const valores = [precoDoItem(item, produto), ...(item.opcoes ?? []).map((o) => precoDoAdicional(item, produto, o.nome))]
  if (valores.some((v) => v === null)) return null
  return multiplicarReais(somarReais(valores as string[]), Number(item.quantidade))
}

// Corpo enviado à API (POST na criação, PUT na edição): sem nenhum preço.
function paraApi(valores: Valores) {
  return {
    tipo_atendimento: valores.tipo_atendimento,
    ...(valores.tipo_atendimento === 'MESA' && { mesa: Number(valores.mesa) }),
    status: valores.status,
    ...(valores.forma_pagamento !== SEM_PAGAMENTO && { forma_pagamento: valores.forma_pagamento }),
    itens: valores.itens.map((item) => ({
      produto_id: item.produto_id,
      quantidade: Number(item.quantidade),
      opcoes: item.opcoes.map((o) => o.nome),
      ...(item.observacao.trim() && { observacao: item.observacao.trim() }),
    })),
  }
}

export type CorpoVenda = ReturnType<typeof paraApi>

export function FormularioVenda({
  inicial,
  produtos,
  aoSalvar,
}: {
  inicial?: Venda
  produtos: Produto[]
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
    resolver: zodResolver(esquema),
    defaultValues: inicial
      ? {
          tipo_atendimento: inicial.tipo_atendimento,
          mesa: inicial.mesa !== undefined ? String(inicial.mesa) : '',
          status: inicial.status,
          forma_pagamento: inicial.forma_pagamento ?? SEM_PAGAMENTO,
          itens: inicial.itens.map((item) => ({
            produto_id: item.produto_id,
            quantidade: String(item.quantidade),
            observacao: item.observacao ?? '',
            opcoes: item.opcoes.map((o) => ({ nome: o.nome })),
            nome_registrado: item.nome,
            preco_registrado: item.preco,
            opcoes_registradas: item.opcoes,
          })),
        }
      : { mesa: '', status: 'ABERTA', forma_pagamento: SEM_PAGAMENTO, itens: [ITEM_VAZIO] },
  })
  const itens = useFieldArray({ control, name: 'itens' })
  const valores = useWatch({ control })
  const subtotais = (valores.itens ?? []).map((item) =>
    subtotal(item as ValoresItem | undefined, item?.produto_id ? produtoPorId.get(item.produto_id) : undefined),
  )
  const total = subtotais.length > 0 && subtotais.every((s) => s !== null) ? somarReais(subtotais as string[]) : null

  return (
    <form
      onSubmit={handleSubmit((dados) =>
        aoSalvar(paraApi(dados)).catch(() => {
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
          {itens.fields.map((campo, indice) => (
            <CamposItem
              key={campo.id}
              indice={indice}
              control={control}
              register={register}
              setValue={setValue}
              produtos={produtos}
              subtotal={subtotais[indice] ?? null}
              erros={errors.itens?.[indice]}
              aoRemover={itens.fields.length > 1 ? () => itens.remove(indice) : undefined}
            />
          ))}
          <FieldError errors={[errors.itens?.root ?? errors.itens]} />
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => itens.append(ITEM_VAZIO)}>
            <Plus />
            Adicionar item
          </Button>
        </FieldSet>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
          <span className="text-sm">
            Total da venda <strong className="ml-1 text-base">{total !== null ? formatarReais(total) : '—'}</strong>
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
  subtotal,
  erros,
  aoRemover,
}: {
  indice: number
  control: Control<Valores>
  register: UseFormRegister<Valores>
  setValue: UseFormSetValue<Valores>
  produtos: Produto[]
  subtotal: string | null
  erros?: ErrosItem
  aoRemover?: () => void
}) {
  const item = useWatch({ control, name: `itens.${indice}` }) ?? ITEM_VAZIO // vazio por um instante ao remover
  const adicionais = useFieldArray({ control, name: `itens.${indice}.opcoes` })
  const produto = produtos.find((p) => p._id === item.produto_id)

  // Produtos que podem ser escolhidos: os ativos e o que o item já tem (mesmo inativo ou excluído).
  const escolhiveis = produtos.filter((p) => p.ativo || p._id === item.produto_id)
  const semCadastro = item.produto_id && !produto

  // Adicionais que ainda podem entrar: os do produto e os já registrados no item, menos os escolhidos.
  const escolhidos = new Set((item.opcoes ?? []).map((o) => o.nome))
  const disponiveis: Opcao[] = [...(item.opcoes_registradas ?? []), ...(produto?.opcoes ?? [])].filter(
    (o, i, lista) => !escolhidos.has(o.nome) && lista.findIndex((x) => x.nome === o.nome) === i,
  )
  const preco = precoDoItem(item, produto)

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
                  // Produto trocado: entra pelo preço atual e sem adicionais (a API faz o mesmo)
                  field.onChange(id)
                  adicionais.replace([])
                  setValue(`itens.${indice}.nome_registrado`, '')
                  setValue(`itens.${indice}.preco_registrado`, '')
                  setValue(`itens.${indice}.opcoes_registradas`, [])
                }}
              >
                <SelectTrigger id={`itens.${indice}.produto_id`} className="w-full">
                  <SelectValue placeholder="Escolha o produto" />
                </SelectTrigger>
                <SelectContent>
                  {semCadastro && <SelectItem value={item.produto_id}>{item.nome_registrado} (removido)</SelectItem>}
                  {escolhiveis.map((p) => (
                    <SelectItem key={p._id} value={p._id}>
                      {p.nome}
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
        <Field>
          <FieldLabel>Preço unitário</FieldLabel>
          <span className="flex h-8 items-center text-sm">{preco ? formatarReais(preco) : '—'}</span>
        </Field>
      </div>

      {/* Adicionais: escolhidos num select e listados com opção de remover */}
      <div className="space-y-2">
        <Select
          value=""
          disabled={disponiveis.length === 0}
          onValueChange={(nome) => adicionais.append({ nome })}
        >
          <SelectTrigger className="w-full sm:w-72" aria-label="Adicionar adicional">
            <SelectValue
              placeholder={
                !item.produto_id
                  ? 'Escolha o produto para ver os adicionais'
                  : disponiveis.length === 0
                    ? 'Sem adicionais disponíveis'
                    : 'Adicionar adicional'
              }
            />
          </SelectTrigger>
          <SelectContent>
            {disponiveis.map((o) => (
              <SelectItem key={o.nome} value={o.nome}>
                {o.nome} (+{formatarReais(precoDoAdicional(item, produto, o.nome) ?? o.preco_adicional)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {adicionais.fields.length > 0 && (
          <ul className="space-y-1">
            {adicionais.fields.map((adicional, j) => {
              const precoAdicional = precoDoAdicional(item, produto, adicional.nome)
              return (
                <li key={adicional.id} className="flex items-center gap-2 rounded-md bg-muted/50 py-1 pr-1 pl-3 text-sm">
                  <span className="flex-1">{adicional.nome}</span>
                  <span className="text-muted-foreground">+{precoAdicional ? formatarReais(precoAdicional) : '—'}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remover ${adicional.nome}`}
                    onClick={() => adicionais.remove(j)}
                  >
                    <X />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Input
          className="min-w-48 flex-1"
          placeholder="Observação"
          aria-label="Observação"
          {...register(`itens.${indice}.observacao`)}
        />
        <span className="ml-auto w-28 shrink-0 text-right text-sm font-medium">
          {subtotal !== null ? formatarReais(subtotal) : '—'}
        </span>
        {aoRemover && (
          <Button type="button" variant="ghost" size="sm" onClick={aoRemover}>
            Remover item
          </Button>
        )}
      </div>
    </div>
  )
}
