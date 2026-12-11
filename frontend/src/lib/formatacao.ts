const formatoDataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const formatoNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

export function formatarDataHora(iso: string): string {
  return formatoDataHora.format(new Date(iso))
}

export function formatarNumero(valor: number): string {
  return formatoNumero.format(valor)
}
