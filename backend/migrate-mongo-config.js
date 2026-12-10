// Configuração do migrate-mongo (ESM). A URI vem do .env, carregado pelo
// --env-file do script "migrate"; o banco é o que está no caminho da URI.
const config = {
  mongodb: {
    url: process.env.MONGODB_URI,
  },
  migrationsDir: "migrations",
  migrationFileExtension: ".ts",
  changelogCollectionName: "changelog",
  lockCollectionName: "changelog_lock",
  lockTtl: 0,
  useFileHash: false,
  moduleSystem: "esm",
};

export default config;
