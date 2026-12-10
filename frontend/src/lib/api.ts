import axios, { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { API_URL } from '@/lib/env'
import { limparUsuarioId, obterUsuarioId } from '@/lib/usuarioAtual'

// Erro de uma chamada à API, já com a mensagem em português do campo { erro }.
export class ErroApi extends Error {
  readonly status?: number

  constructor(mensagem: string, status?: number) {
    super(mensagem)
    this.name = 'ErroApi'
    this.status = status
  }
}

export const api = axios.create({ baseURL: API_URL })

// Identificação: o usuário escolhido vai no cabeçalho de toda requisição.
api.interceptors.request.use((config) => {
  const usuarioId = obterUsuarioId()
  if (usuarioId) config.headers.set('X-Usuario-Id', usuarioId)
  return config
})

// Erros: a API responde { "erro": "..." }; a mensagem vira um toast e a
// promessa é rejeitada com ErroApi, para a tela decidir o que fazer depois
// (por exemplo, manter o formulário aberto). Num 401 o usuário guardado não
// vale mais (foi excluído): ele é esquecido e o app volta para a seleção.
api.interceptors.response.use(
  (resposta) => resposta,
  (erro: unknown) => {
    const status = isAxiosError(erro) ? erro.response?.status : undefined
    const mensagem = mensagemDoErro(erro)
    toast.error(mensagem)
    if (status === 401) limparUsuarioId()
    return Promise.reject(new ErroApi(mensagem, status))
  },
)

function mensagemDoErro(erro: unknown): string {
  if (isAxiosError<{ erro?: string }>(erro)) {
    if (erro.response?.data?.erro) return erro.response.data.erro
    if (!erro.response) return 'Não foi possível conectar à API'
    return `Erro ${erro.response.status} na API`
  }
  return 'Erro inesperado'
}
