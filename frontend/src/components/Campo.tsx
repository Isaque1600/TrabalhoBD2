import type { ReactNode } from 'react'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'

// Rótulo, controle e mensagem de erro de um campo de formulário.
export function Campo({
  id,
  rotulo,
  erro,
  children,
}: {
  id: string
  rotulo: string
  erro?: { message?: string }
  children: ReactNode
}) {
  return (
    <Field data-invalid={!!erro}>
      <FieldLabel htmlFor={id}>{rotulo}</FieldLabel>
      {children}
      <FieldError errors={[erro]} />
    </Field>
  )
}
