import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { Colecao, DocumentoPorColecao } from '@/types'

export function useColecao<C extends Colecao>(colecao: C, filtros?: Record<string, string>) {
  type Documento = DocumentoPorColecao[C]

  const [dados, setDados] = useState<Documento[]>([])
  const [carregando, setCarregando] = useState(true)
  const [versao, setVersao] = useState(0)

  const chaveFiltros = JSON.stringify(filtros ?? {})

  useEffect(() => {
    let atual = true
    api
      .get<Documento[]>(`/${colecao}`, { params: JSON.parse(chaveFiltros) })
      .then(({ data }) => {
        if (atual) setDados(data)
      })
      .catch(() => {
        // o toast já foi mostrado pelo interceptor
      })
      .finally(() => {
        if (atual) setCarregando(false)
      })
    return () => {
      atual = false
    }
  }, [colecao, chaveFiltros, versao])

  const atualizarLista = useCallback(() => setVersao((v) => v + 1), [])

  const recarregar = useCallback(() => {
    setCarregando(true)
    setVersao((v) => v + 1)
  }, [])

  const criar = useCallback(
    async (corpo: object) => {
      const { data } = await api.post<Documento>(`/${colecao}`, corpo)
      atualizarLista()
      return data
    },
    [colecao, atualizarLista],
  )

  const substituir = useCallback(
    async (id: string, corpo: object) => {
      const { data } = await api.put<Documento>(`/${colecao}/${id}`, corpo)
      atualizarLista()
      return data
    },
    [colecao, atualizarLista],
  )

  const atualizar = useCallback(
    async (id: string, corpo: object) => {
      const { data } = await api.patch<Documento>(`/${colecao}/${id}`, corpo)
      atualizarLista()
      return data
    },
    [colecao, atualizarLista],
  )

  const excluir = useCallback(
    async (id: string) => {
      await api.delete(`/${colecao}/${id}`)
      atualizarLista()
    },
    [colecao, atualizarLista],
  )

  return { dados, carregando, recarregar, criar, substituir, atualizar, excluir }
}
