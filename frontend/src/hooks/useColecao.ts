import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import type { Colecao, DocumentoPorColecao } from '@/types'

// CRUD de uma collection, sem cache: a lista é buscada ao montar a tela e
// de novo após cada escrita. Erros já viram toast no interceptor do axios;
// as escritas rejeitam a promessa para a tela poder manter o formulário aberto.
export function useColecao<C extends Colecao>(colecao: C, filtros?: Record<string, string>) {
  type Documento = DocumentoPorColecao[C]

  const [dados, setDados] = useState<Documento[]>([])
  const [carregando, setCarregando] = useState(true)
  const [versao, setVersao] = useState(0) // incrementada para buscar a lista de novo

  // Filtros por valor, para um objeto novo com o mesmo conteúdo não refazer a busca.
  const chaveFiltros = JSON.stringify(filtros ?? {})

  useEffect(() => {
    let atual = true // ignora a resposta se outra busca começou depois desta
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

  // Depois de uma escrita: troca a lista sem voltar ao estado de carregamento.
  const atualizarLista = useCallback(() => setVersao((v) => v + 1), [])

  // Busca de novo mostrando o estado de carregamento (Skeleton).
  const recarregar = useCallback(() => {
    setCarregando(true)
    setVersao((v) => v + 1)
  }, [])

  // POST: cria e devolve o documento criado
  const criar = useCallback(
    async (corpo: object) => {
      const { data } = await api.post<Documento>(`/${colecao}`, corpo)
      atualizarLista()
      return data
    },
    [colecao, atualizarLista],
  )

  // PUT: substitui o documento inteiro
  const substituir = useCallback(
    async (id: string, corpo: object) => {
      const { data } = await api.put<Documento>(`/${colecao}/${id}`, corpo)
      atualizarLista()
      return data
    },
    [colecao, atualizarLista],
  )

  // PATCH: altera só os campos enviados
  const atualizar = useCallback(
    async (id: string, corpo: object) => {
      const { data } = await api.patch<Documento>(`/${colecao}/${id}`, corpo)
      atualizarLista()
      return data
    },
    [colecao, atualizarLista],
  )

  // DELETE
  const excluir = useCallback(
    async (id: string) => {
      await api.delete(`/${colecao}/${id}`)
      atualizarLista()
    },
    [colecao, atualizarLista],
  )

  return { dados, carregando, recarregar, criar, substituir, atualizar, excluir }
}
