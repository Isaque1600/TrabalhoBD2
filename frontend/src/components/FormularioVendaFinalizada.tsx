import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Campo } from '@/components/Campo'
import { SEM_PAGAMENTO } from '@/components/FormularioVenda'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatarReais, multiplicarReais, somarReais } from '@/lib/dinheiro'
import { descreverItem, ROTULO_PAGAMENTO, ROTULO_STATUS, STATUS_FINALIZADOS } from '@/lib/vendas'
import { FORMAS_PAGAMENTO, type Venda } from '@/types'

const esquema = z
  .object({
    status: z.enum(STATUS_FINALIZADOS),
    forma_pagamento: z.enum([...FORMAS_PAGAMENTO, SEM_PAGAMENTO]),
  })
  .superRefine((venda, ctx) => {
    if (venda.status === 'PAGA' && venda.forma_pagamento === SEM_PAGAMENTO) {
      ctx.addIssue({ code: 'custom', path: ['forma_pagamento'], message: 'obrigatória quando a venda está paga' })
    }
  })
type Valores = z.infer<typeof esquema>

export interface CorpoVendaFinalizada {
  status: Valores['status']
  forma_pagamento?: Exclude<Valores['forma_pagamento'], typeof SEM_PAGAMENTO>
}

// Venda finalizada: os itens aparecem só para leitura; muda apenas o status
// (entre Entregue, Paga e Cancelada) e a forma de pagamento, por PATCH.
export function FormularioVendaFinalizada({
  venda,
  aoSalvar,
}: {
  venda: Venda
  aoSalvar: (corpo: CorpoVendaFinalizada) => Promise<void>
}) {
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      status: venda.status as Valores['status'],
      forma_pagamento: venda.forma_pagamento ?? SEM_PAGAMENTO,
    },
  })

  // O PATCH não remove campos: se a venda já tem pagamento, não oferece "Não informado".
  const formas: [string, string][] = [
    ...(venda.forma_pagamento ? [] : [[SEM_PAGAMENTO, 'Não informado'] as [string, string]]),
    ...FORMAS_PAGAMENTO.map((f): [string, string] => [f, ROTULO_PAGAMENTO[f]]),
  ]

  return (
    <form
      onSubmit={handleSubmit((dados) =>
        aoSalvar({
          status: dados.status,
          ...(dados.forma_pagamento !== SEM_PAGAMENTO && { forma_pagamento: dados.forma_pagamento }),
        }).catch(() => {
          // erro da API: o toast já apareceu e o formulário continua aberto
        }),
      )}
    >
      <FieldGroup>
        <div className="space-y-1 rounded-lg border p-3 text-sm">
          {venda.itens.map((item, i) => (
            <div key={i} className="flex justify-between gap-4">
              <span>
                {descreverItem(item)}
                {item.observacao && <span className="text-muted-foreground"> · {item.observacao}</span>}
              </span>
              <span className="shrink-0">
                {formatarReais(
                  multiplicarReais(somarReais([item.preco, ...item.opcoes.map((o) => o.preco_adicional)]), item.quantidade),
                )}
              </span>
            </div>
          ))}
          <div className="flex justify-between border-t pt-2 font-medium">
            <span>Total da venda</span>
            <span>{formatarReais(venda.total)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Campo id="status" rotulo="Status" erro={errors.status}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="status" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_FINALIZADOS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {ROTULO_STATUS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Campo>
          <Campo id="forma_pagamento" rotulo="Pagamento" erro={errors.forma_pagamento}>
            <Controller
              control={control}
              name="forma_pagamento"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="forma_pagamento" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formas.map(([valor, rotulo]) => (
                      <SelectItem key={valor} value={valor}>
                        {rotulo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Campo>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            Salvar
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
