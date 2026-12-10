import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { ContextoUsuarioAtual } from '@/lib/contextoUsuario'
import { assinarUsuarioId, limparUsuarioId, obterUsuarioId, salvarUsuarioId } from '@/lib/usuarioAtual'
import { SelecaoUsuario } from '@/pages/SelecaoUsuario'
import { PERFIS_PRIVILEGIADOS, type Usuario } from '@/types'

// Resultado da conferência do id guardado: a que id se refere e o usuário achado.
interface Verificacao {
  id: string
  usuario: Usuario | null
}

// Mostra a tela de seleção enquanto não houver usuário; depois, os filhos.
// O id guardado no localStorage é conferido na lista de usuários ativos: se o
// usuário foi excluído ou desativado, ele é esquecido e volta a seleção.
export function ProvedorUsuario({ children }: { children: ReactNode }) {
  const id = useSyncExternalStore(assinarUsuarioId, obterUsuarioId)
  const [verificacao, setVerificacao] = useState<Verificacao | null>(null)

  useEffect(() => {
    if (!id || verificacao?.id === id) return
    let atual = true
    api
      .get<Usuario[]>('/usuarios', { params: { ativo: 'true' } })
      .then(({ data }) => {
        const usuario = data.find((u) => u._id === id) ?? null
        if (!usuario) limparUsuarioId()
        if (atual) setVerificacao({ id, usuario })
      })
      .catch(() => {
        // API fora do ar: mantém o id guardado e mostra a seleção (com o erro)
        if (atual) setVerificacao({ id, usuario: null })
      })
    return () => {
      atual = false
    }
  }, [id, verificacao])

  const usuario = id && verificacao?.id === id ? verificacao.usuario : null
  const verificando = id !== null && verificacao?.id !== id

  const contexto = useMemo(
    () =>
      usuario && {
        usuario,
        privilegiado: PERFIS_PRIVILEGIADOS.includes(usuario.perfil),
        sair: limparUsuarioId,
        atualizarUsuarioAtual: (atualizado: Usuario) => {
          if (atualizado.ativo) setVerificacao({ id: atualizado._id, usuario: atualizado })
          else limparUsuarioId()
        },
      },
    [usuario],
  )

  function entrar(escolhido: Usuario) {
    setVerificacao({ id: escolhido._id, usuario: escolhido }) // já veio da lista de ativos
    salvarUsuarioId(escolhido._id)
  }

  if (verificando) return <p className="p-8 text-sm text-muted-foreground">Carregando…</p>
  if (!contexto) return <SelecaoUsuario aoEscolher={entrar} />
  return <ContextoUsuarioAtual.Provider value={contexto}>{children}</ContextoUsuarioAtual.Provider>
}
