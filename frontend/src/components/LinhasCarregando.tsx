import { Skeleton } from '@/components/ui/skeleton'
import { TableCell, TableRow } from '@/components/ui/table'

// Linhas de Skeleton enquanto a lista carrega.
export function LinhasCarregando({ colunas, linhas = 4 }: { colunas: number; linhas?: number }) {
  return Array.from({ length: linhas }, (_, linha) => (
    <TableRow key={linha}>
      {Array.from({ length: colunas }, (_, coluna) => (
        <TableCell key={coluna}>
          <Skeleton className="h-4 w-full" />
        </TableCell>
      ))}
    </TableRow>
  ))
}
