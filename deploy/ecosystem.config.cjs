module.exports = {
  apps: [
    {
      name: "innova-frontend",
      cwd: "/var/www/innova-next-laravel/frontend",
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
        HOSTNAME: "127.0.0.1",
      },
      out_file: "/var/log/pm2/innova-frontend.out.log",
      error_file: "/var/log/pm2/innova-frontend.error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
