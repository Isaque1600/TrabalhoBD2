import { Decimal } from 'decimal.js'

// Na API, dinheiro é string com 2 casas decimais ("22.00"). As contas usam
// decimal.js para não sofrer com os erros de arredondamento do float.

// Mesmo formato aceito pela API: até 9 dígitos inteiros e 2 casas decimais.
const FORMATO_DINHEIRO = /^\d{1,9}(\.\d{1,2})?$/

const formatoReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// "22.00" → "R$ 22,00"
export function formatarReais(valor: string): string {
  return formatoReais.format(new Decimal(valor).toNumber())
}

// Texto digitado pelo usuário ("22,5", "22.5", "22") → "22.50", ou null se inválido.
export function lerReais(texto: string): string | null {
  const normalizado = texto.trim().replace(',', '.')
  if (!FORMATO_DINHEIRO.test(normalizado)) return null
  return new Decimal(normalizado).toFixed(2)
}

// Soma de valores em reais: ["22.00", "3.50"] → "25.50"
export function somarReais(valores: string[]): string {
  return valores.reduce((soma, valor) => soma.plus(valor), new Decimal(0)).toFixed(2)
}

// Valor vezes quantidade: ("22.00", 3) → "66.00"
export function multiplicarReais(valor: string, quantidade: number): string {
  return new Decimal(valor).times(quantidade).toFixed(2)
}
