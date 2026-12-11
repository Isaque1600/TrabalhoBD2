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
