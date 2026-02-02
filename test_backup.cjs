
const { exec } = require('child_process');
require('dotenv').config();

// Docker Exec Strategy
const container = 'modart_postgres';
const user = 'admin';
const db = 'modart_test';
const password = 'test_password_123'; // Hardcoded for test script validation

const cmd = `docker exec -e PGPASSWORD="${password}" ${container} pg_dump -U ${user} ${db} > test_backup.sql`;
console.log('Testing Docker Backup:', cmd);

exec(cmd, (error, stdout, stderr) => {
    if (error) {
        console.error(`Error: ${error.message}`);
        console.error(`Stderr: ${stderr}`);
        return;
    }
    console.log('Backup successful');
    console.log(`Stdout: ${stdout}`);

    // Check file size
    const fs = require('fs');
    try {
        const stats = fs.statSync('test_backup.sql');
        console.log(`Backup size: ${stats.size} bytes`);
        fs.unlinkSync('test_backup.sql'); // cleanup
    } catch (e) {
        console.error('File check failed:', e);
    }
});
