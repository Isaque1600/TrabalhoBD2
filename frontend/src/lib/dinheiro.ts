import { Decimal } from 'decimal.js'

const FORMATO_DINHEIRO = /^\d{1,9}(\.\d{1,2})?$/

const formatoReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatarReais(valor: string): string {
  return formatoReais.format(new Decimal(valor).toNumber())
}

export function lerReais(texto: string): string | null {
  const normalizado = texto.trim().replace(',', '.')
  if (!FORMATO_DINHEIRO.test(normalizado)) return null
  return new Decimal(normalizado).toFixed(2)
}

export function somarReais(valores: string[]): string {
  return valores.reduce((soma, valor) => soma.plus(valor), new Decimal(0)).toFixed(2)
}

export function multiplicarReais(valor: string, quantidade: number): string {
  return new Decimal(valor).times(quantidade).toFixed(2)
}
