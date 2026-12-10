import { z } from 'zod'
import { lerReais } from '@/lib/dinheiro'

// Mensagens de validação do zod em português (como no backend).
z.config(z.locales.pt())

// Os campos dos formulários são texto (é o que os inputs devolvem); a conversão
// para o formato da API ("22.00", números) é feita no envio.

export const zTexto = z.string().trim().min(1, 'obrigatório')

// Reais digitados com vírgula ou ponto: "22,5" → válido
export const zReais = z.string().refine((valor) => lerReais(valor) !== null, 'valor inválido, ex.: 22,50')

// Número não negativo, com vírgula ou ponto: "0,5" → válido
export const zNumero = z.string().refine((valor) => lerNumero(valor) !== null, 'número inválido')

export function lerNumero(texto: string): number | null {
  const normalizado = texto.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normalizado)) return null
  return Number(normalizado)
}

// Número para exibir num campo de texto: 0.03 → "0,03"
export function numeroParaCampo(valor: number): string {
  return String(valor).replace('.', ',')
}

// "22.00" → "22,00", para preencher um campo de reais
export function reaisParaCampo(valor: string): string {
  return valor.replace('.', ',')
}
