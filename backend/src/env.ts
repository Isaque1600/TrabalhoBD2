// Lê variáveis de ambiente obrigatórias. Não há valor padrão embutido no código:
// toda configuração (e todo segredo) vem do .env ou do painel do provedor no deploy.
export function variavelObrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(
      `Variável de ambiente ${nome} não definida. Copie .env.example para .env e preencha.`,
    );
  }
  return valor;
}
