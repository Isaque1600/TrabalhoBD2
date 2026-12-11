import { createContext, useContext } from 'react'
import type { Usuario } from '@/types'

export interface ContextoUsuario {
  usuario: Usuario
  privilegiado: boolean
  sair: () => void
  atualizarUsuarioAtual: (usuario: Usuario) => void
}

export const ContextoUsuarioAtual = createContext<ContextoUsuario | null>(null)

export function useUsuario(): ContextoUsuario {
  const contexto = useContext(ContextoUsuarioAtual)
  if (!contexto) throw new Error('useUsuario precisa estar dentro do ProvedorUsuario')
  return contexto
}
