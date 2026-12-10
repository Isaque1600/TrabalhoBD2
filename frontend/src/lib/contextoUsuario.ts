import { createContext, useContext } from 'react'
import type { Usuario } from '@/types'

export interface ContextoUsuario {
  usuario: Usuario
  privilegiado: boolean // Administrador ou Gerente
  sair: () => void // volta para a tela de seleção
  // Depois de editar o próprio usuário: atualiza nome e perfil na tela, ou volta
  // para a seleção se ele ficou inativo (a API recusaria as próximas requisições).
  atualizarUsuarioAtual: (usuario: Usuario) => void
}

export const ContextoUsuarioAtual = createContext<ContextoUsuario | null>(null)

// Usuário escolhido na tela de seleção. Só pode ser usado dentro do layout,
// que só é mostrado depois que há um usuário.
export function useUsuario(): ContextoUsuario {
  const contexto = useContext(ContextoUsuarioAtual)
  if (!contexto) throw new Error('useUsuario precisa estar dentro do ProvedorUsuario')
  return contexto
}
