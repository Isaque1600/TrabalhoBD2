import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Cabecalho } from '@/components/Cabecalho'
import { FormularioVenda, type CorpoVenda } from '@/components/FormularioVenda'
import { Skeleton } from '@/components/ui/skeleton'
import { useColecao } from '@/hooks/useColecao'
import { api } from '@/lib/api'
import { useUsuario } from '@/lib/contextoUsuario'
import { formatarReais } from '@/lib/dinheiro'
import type { Venda } from '@/types'

// Registro de uma venda. O atendente é o usuário atual (a API usa o X-Usuario-Id)
// e a data é a do momento do registro.
export function NovaVenda() {
  const { usuario, privilegiado } = useUsuario()
  const { dados: produtos, carregando } = useColecao('produtos')
  const navegar = useNavigate()

  async function salvar(corpo: CorpoVenda) {
    const { data } = await api.post<Venda>('/vendas', corpo)
    toast.success(`Venda registrada: ${formatarReais(data.total)}`)
    navegar('/vendas')
  }

  return (
    <div className="max-w-4xl space-y-4">
      <Cabecalho titulo="Nova venda" descricao={`Atendente: ${usuario.nome}. A data é a do momento do registro.`} />
      {carregando ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <FormularioVenda produtos={produtos} privilegiado={privilegiado} aoSalvar={salvar} />
      )}
    </div>
  )
}
