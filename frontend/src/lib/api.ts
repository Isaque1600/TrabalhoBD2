import axios, { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { API_URL } from '@/lib/env'
import { limparUsuarioId, obterUsuarioId } from '@/lib/usuarioAtual'

export class ErroApi extends Error {
  readonly status?: number

  constructor(mensagem: string, status?: number) {
    super(mensagem)
    this.name = 'ErroApi'
    this.status = status
  }
}

export const api = axios.create({ baseURL: API_URL })

api.interceptors.request.use((config) => {
  const usuarioId = obterUsuarioId()
  if (usuarioId) config.headers.set('X-Usuario-Id', usuarioId)
  return config
})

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
