module.exports = {
    apps: [
        {
            name: 'modart-new-enes-backend',
            script: 'npx',
            args: 'tsx server.ts',
            cwd: '/home/hornpiper/menu.hornpiper.site',
            env: {
                NODE_ENV: 'production',
                PORT: 2804
            },
            watch: false,
            instances: 1,
            autorestart: true,
            max_memory_restart: '500M'
        },
        {
            name: 'modart-new-enes-frontend',
            script: 'npm',
            args: 'run start',
            cwd: '/home/hornpiper/menu.hornpiper.site',
            env: {
                NODE_ENV: 'production',
                PORT: 3001
            },
            watch: false,
            instances: 1,
            autorestart: true,
            max_memory_restart: '500M'
        }
    ]
};
