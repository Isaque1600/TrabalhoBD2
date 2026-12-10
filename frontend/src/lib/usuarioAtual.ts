// Id do usuário escolhido na tela de seleção, guardado no localStorage para
// continuar escolhido depois de fechar o navegador. Vai no cabeçalho
// X-Usuario-Id de todas as requisições (identificação sem login: não é segurança real).
const CHAVE = 'restaurante.usuarioId'

export function obterUsuarioId(): string | null {
  return localStorage.getItem(CHAVE)
}

export function salvarUsuarioId(id: string): void {
  localStorage.setItem(CHAVE, id)
}

export function limparUsuarioId(): void {
  localStorage.removeItem(CHAVE)
}
