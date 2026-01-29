
import { prisma } from '../../db'; // Adjust path if needed
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';

// Fix import path for db if needed. Usually it is in root or app/db.ts
// Based on file list: /home/hornpiper/menu.hornpiper.com/db.ts exists.
// So import should be from '../../db' if this file is in app/services.
// Let's check where db.ts is. Root.
// So plain import { prisma } from '../../db';

const execAsync = util.promisify(exec);

// Tables in dependency order
const TABLES = [
    'User',
    'Category',
    'Stock',
    'Product',
    'Customer',
    'Table',
    'Workshop',
    'Campaign',
    'Order',
    'Request',
    'Analytic',
    'IntegrationSettings'
];

const BOOLEAN_FIELDS: Record<string, string[]> = {
    Stock: ['autoDeduct'],
    Campaign: ['isActive'],
    IntegrationSettings: ['testMode']
};

const DATETIME_FIELDS: Record<string, string[]> = {
    Table: ['lastActive'],
    Request: ['createdAt', 'acknowledgedAt'],
    Order: ['deliveredAt', 'confirmedAt', 'createdAt'],
    Analytic: ['timestamp'],
    Campaign: ['validFrom', 'validUntil', 'createdAt'],
    IntegrationSettings: ['updatedAt']
};

export async function restoreSqliteBackup(filepath: string) {
    const tempDir = path.join(process.cwd(), 'temp_restore');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const tempSqlitePath = path.join(tempDir, `restore-${Date.now()}.sqlite`);

    try {
        console.log(`[RESTORE] Preparing SQLite file: ${filepath}`);

        // 1. Decompress if needed
        if (filepath.endsWith('.gz')) {
            await execAsync(`zcat "${filepath}" > "${tempSqlitePath}"`);
        } else {
            fs.copyFileSync(filepath, tempSqlitePath);
        }

        // 2. Validate SQLite file
        try {
            await execAsync(`sqlite3 "${tempSqlitePath}" "SELECT 1"`);
        } catch (e) {
            throw new Error('Invalid SQLite file');
        }

        console.log(`[RESTORE] Starting data migration...`);

        // 3. Process tables
        await prisma.$transaction(async (tx: any) => {
            // Clear existing data (Reverse order)
            for (const table of [...TABLES].reverse()) {
                try {
                    if (tx[table]) {
                        await tx[table].deleteMany({});
                    }
                } catch (e) {
                    console.warn(`[RESTORE] Warning clearing ${table}:`, e);
                }
            }

            // Insert Data
            for (const table of TABLES) {
                if (!tx[table]) {
                    console.warn(`[RESTORE] Skipping unknown table ${table}`);
                    continue;
                }

                // Dump JSON
                const { stdout } = await execAsync(`sqlite3 "${tempSqlitePath}" ".mode json" "SELECT * FROM \\"${table}\\""`);
                let data: any[] = [];
                try {
                    data = JSON.parse(stdout);
                } catch (e) {
                    if (stdout.trim() === '') {
                        data = [];
                    } else {
                        console.error(`[RESTORE] Failed to parse JSON for ${table}`);
                        continue;
                    }
                }

                if (data.length === 0) continue;

                // Transform Data
                const booleanCols = BOOLEAN_FIELDS[table] || [];
                const datetimeCols = DATETIME_FIELDS[table] || [];

                const formattedData = data.map(row => {
                    const newRow = { ...row };

                    // Convert Booleans (0/1 to boolean)
                    booleanCols.forEach(field => {
                        if (newRow[field] !== undefined && newRow[field] !== null) {
                            newRow[field] = Boolean(newRow[field]);
                        }
                    });

                    // Convert DateTimes (timestamp to Date object)
                    datetimeCols.forEach(field => {
                        if (newRow[field] !== undefined && newRow[field] !== null) {
                            // If it's a number (timestamp), convert to Date
                            if (typeof newRow[field] === 'number') {
                                newRow[field] = new Date(newRow[field]);
                            } else if (typeof newRow[field] === 'string' && !isNaN(Date.parse(newRow[field]))) {
                                // If it's a valid date string, convert to Date
                                newRow[field] = new Date(newRow[field]);
                            }
                        }
                    });

                    return newRow;
                });

                console.log(`[RESTORE] Inserting ${formattedData.length} rows into ${table}`);

                await tx[table].createMany({
                    data: formattedData,
                    skipDuplicates: true
                });
            }

            // 4. Reset Postgres Sequences (IMPORTANT for autoincrement fields)
            console.log(`[RESTORE] Resetting PostgreSQL sequences...`);
            const sequenceTables = ['User', 'Table', 'Category', 'Request', 'Order', 'Analytic'];
            for (const table of sequenceTables) {
                try {
                    // This SQL resets the sequence to the current max ID
                    await tx.$executeRawUnsafe(`
                        SELECT setval(
                            pg_get_serial_sequence('"${table}"', 'id'), 
                            coalesce(max(id), 0) + 1, 
                            false
                        ) FROM "${table}";
                    `);
                    console.log(`[RESTORE] Reset sequence for ${table}`);
                } catch (e) {
                    console.warn(`[RESTORE] Could not reset sequence for ${table}:`, e);
                }
            }

        }, {
            maxWait: 20000,
            timeout: 60000
        });

        console.log(`[RESTORE] Migration completed successfully.`);

    } catch (error) {
        console.error(`[RESTORE] Error:`, error);
        throw error;
    } finally {
        if (fs.existsSync(tempSqlitePath)) {
            fs.unlinkSync(tempSqlitePath);
        }
    }
}
