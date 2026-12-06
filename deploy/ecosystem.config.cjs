module.exports = {
  apps: [
    {
      name: 'pharmaseven-api',
      cwd: './backend',
      script: 'dist/src/main.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '900M',
      env: {
        NODE_ENV: 'production',
        PORT: 5000
      }
    }
  ]
};
