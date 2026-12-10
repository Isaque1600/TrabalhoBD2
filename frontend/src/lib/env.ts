// Variáveis lidas do .env (import.meta.env), sem valor padrão embutido.
// O Vite troca cada import.meta.env.VITE_* pelo valor no build, então o acesso
// precisa ser estático (não dá para iterar sobre nomes).
const obrigatorias = {
  VITE_API_URL: import.meta.env.VITE_API_URL,
}

export const variaveisFaltando = Object.entries(obrigatorias)
  .filter(([, valor]) => !valor)
  .map(([nome]) => nome)

export const API_URL = obrigatorias.VITE_API_URL ?? ''
