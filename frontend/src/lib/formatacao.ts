const formatoDataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const formatoNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

// "2026-11-05T15:30:00.000Z" → "05/11/2026, 12:30" (no fuso do navegador)
export function formatarDataHora(iso: string): string {
  return formatoDataHora.format(new Date(iso))
}

// 0.03 → "0,03"
export function formatarNumero(valor: number): string {
  return formatoNumero.format(valor)
}
