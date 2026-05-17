// PM2 Ecosystem Config — AA Karaoke Production Process Manager
// Run: pm2 start ecosystem.config.js --env production
// Save: pm2 save
// Startup: pm2 startup

module.exports = {
    apps: [
        // ── [1] Next.js Web Server ─────────────────────────────────────────
        {
            name:       'aa-karaoke-web',
            script:     'node_modules/next/dist/bin/next',  // Windows-safe: bypass bash shebang
            args:       'start -H 0.0.0.0 -p 3000',
            cwd:        __dirname,
            interpreter: 'node',
            env_production: {
                NODE_ENV:     'production',
                LOG_LEVEL:    'warn',
            },
            instances:          1,
            exec_mode:          'fork',
            max_memory_restart: '1G',
            watch:              false,
            error_file:         './logs/next-error.log',
            out_file:           './logs/next-out.log',
            log_date_format:    'YYYY-MM-DD HH:mm:ss',
            restart_delay:      5000,
            max_restarts:       10,
            min_uptime:         '10s',
        },

        // ── [2] Socket.io + Streaming Server ──────────────────────────────
        {
            name:       'aa-karaoke-socket',
            script:     './socket-server.js',
            cwd:        __dirname,
            interpreter: 'node',
            env_production: {
                NODE_ENV:  'production',
                LOG_LEVEL: 'warn',
                PORT:      '3001',
            },
            instances:          1,
            exec_mode:          'fork',
            max_memory_restart: '768M',
            watch:              false,
            error_file:         './logs/socket-error.log',
            out_file:           './logs/socket-out.log',
            log_date_format:    'YYYY-MM-DD HH:mm:ss',
            restart_delay:      3000,
            max_restarts:       10,
            min_uptime:         '5s',
            autorestart:        true,
        },
    ],
};
