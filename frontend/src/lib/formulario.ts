import { z } from 'zod'
import { lerReais } from '@/lib/dinheiro'

z.config(z.locales.pt())

export const zTexto = z.string().trim().min(1, 'obrigatório')

export const zReais = z.string().refine((valor) => lerReais(valor) !== null, 'valor inválido, ex.: 22,50')

export const zNumero = z.string().refine((valor) => lerNumero(valor) !== null, 'número inválido')

export function lerNumero(texto: string): number | null {
  const normalizado = texto.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normalizado)) return null
  return Number(normalizado)
}

export function numeroParaCampo(valor: number): string {
  return String(valor).replace('.', ',')
}

export function reaisParaCampo(valor: string): string {
  return valor.replace('.', ',')
}
