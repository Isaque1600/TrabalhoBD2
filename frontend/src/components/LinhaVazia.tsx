import { TableCell, TableRow } from '@/components/ui/table'

// Linha mostrada quando a lista não tem nenhum documento.
export function LinhaVazia({ colunas, mensagem }: { colunas: number; mensagem: string }) {
  return (
    <TableRow>
      <TableCell colSpan={colunas} className="h-24 text-center text-muted-foreground">
        {mensagem}
      </TableCell>
    </TableRow>
  )
}
