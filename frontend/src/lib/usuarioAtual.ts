// Id do usuário escolhido na tela de seleção, guardado no localStorage para
// continuar escolhido depois de fechar o navegador. Vai no cabeçalho
// X-Usuario-Id de todas as requisições (identificação sem login: não é segurança real).
//
// Funciona como uma pequena store observável (para o useSyncExternalStore):
// quem chama limparUsuarioId() — por exemplo, o interceptor num 401 — faz a
// tela voltar para a seleção sem precisar conhecer o React.
const CHAVE = 'restaurante.usuarioId'
const ouvintes = new Set<() => void>()

function avisar(): void {
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function obterUsuarioId(): string | null {
  return localStorage.getItem(CHAVE)
}

export function salvarUsuarioId(id: string): void {
  localStorage.setItem(CHAVE, id)
  avisar()
}

export function limparUsuarioId(): void {
  localStorage.removeItem(CHAVE)
  avisar()
}

// Também acompanha trocas feitas em outra aba (evento "storage").
export function assinarUsuarioId(ouvinte: () => void): () => void {
  const aoMudarEmOutraAba = (evento: StorageEvent) => {
    if (evento.key === CHAVE) ouvinte()
  }
  ouvintes.add(ouvinte)
  window.addEventListener('storage', aoMudarEmOutraAba)
  return () => {
    ouvintes.delete(ouvinte)
    window.removeEventListener('storage', aoMudarEmOutraAba)
  }
}
