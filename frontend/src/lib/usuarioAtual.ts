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
