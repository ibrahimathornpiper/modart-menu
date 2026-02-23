import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function generateZReport() {
    console.log('[CRON] Starting Z-Report generation...');
    try {
        const today = new Date();
        const startOfDay = new Date(today.setHours(0, 0, 0, 0));
        const endOfDay = new Date(today.setHours(23, 59, 59, 999));

        // 1. Fetch Today's Orders (Completed ones)
        const orders = await prisma.order.findMany({
            where: {
                createdAt: {
                    gte: startOfDay,
                    lte: endOfDay
                },
                status: 'tamamlandı'
            }
        });

        if (orders.length === 0) {
            console.log('[CRON] No orders today. Skipping Z-Report.');
            return;
        }

        // 2. Calculate Stats
        let totalRevenue = 0;
        let totalOrders = orders.length;
        let paymentMethods = { cash: 0, credit: 0, debit: 0 };
        const productStats: Record<string, { name: string, quantity: number }> = {};

        let takeawayRevenue = 0;
        let takeawayCount = 0;

        orders.forEach(order => {
            totalRevenue += order.paidTotal || 0;

            if (order.tableNumber === 1000 || Number(order.tableNumber) === 0) {
                takeawayRevenue += order.paidTotal || 0;
                takeawayCount += 1;
            }

            // Payment method breakdown
            try {
                const payments = JSON.parse(order.payments || '[]');
                payments.forEach((p: any) => {
                    const method = p.method?.toLowerCase();
                    if (method === 'nakit') paymentMethods.cash += p.amount;
                    else if (method === 'kredi kartı' || method === 'banka kartı') paymentMethods.credit += p.amount;
                    else paymentMethods.debit += p.amount;
                });
            } catch (e) { }

            // Product stats
            try {
                const items = JSON.parse(order.paidItems || '[]');
                items.forEach((item: any) => {
                    if (!productStats[item.id]) {
                        productStats[item.id] = { name: item.name, quantity: 0 };
                    }
                    productStats[item.id].quantity += item.quantity || 0;
                });
            } catch (e) { }
        });

        const topProducts = Object.values(productStats)
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 5);

        // 3. Save Z-Report
        await prisma.zReport.create({
            data: {
                totalRevenue,
                totalOrders,
                paymentMethods: JSON.stringify(paymentMethods),
                topProducts: JSON.stringify(topProducts),
                takeawayRevenue,
                takeawayCount,
                date: startOfDay
            }
        });

        console.log(`[CRON] Z-Report generated for ${startOfDay.toDateString()}`);

        // 4. Cleanup Old Reports (Older than 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const deleted = await prisma.zReport.deleteMany({
            where: {
                createdAt: { lt: sevenDaysAgo }
            }
        });

        console.log(`[CRON] Cleaned up ${deleted.count} old Z-Reports.`);

    } catch (error) {
        console.error('[CRON] Z-Report generation failed:', error);
    }
}

export async function finalizeAttendance() {
    console.log('[CRON] Starting Attendance Finalization...');
    try {
        const now = new Date();
        const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const yesterdayStr = twentyFourHoursAgo.toISOString().split('T')[0];

        // Find active tokens linked to unattended registrations for past workshops
        const tokensToFinalize = await prisma.token.findMany({
            where: {
                status: 'active',
                registration: {
                    is: {
                        attended: false,
                        workshop: {
                            is: {
                                date: { lte: yesterdayStr }
                            }
                        }
                    }
                }
            },
            include: {
                registration: {
                    include: { workshop: true }
                }
            }
        });

        if (tokensToFinalize.length === 0) {
            console.log('[CRON] No pending attendance to finalize.');
            return;
        }

        console.log(`[CRON] Found ${tokensToFinalize.length} tokens to finalize.`);

        for (const token of tokensToFinalize) {
            if (!token.registration || !token.registration.workshop) continue;

            // Precise 24h check using workshop date+time
            const workshopDateTimeStr = `${token.registration.workshop.date}T${token.registration.workshop.time}:00`;
            const workshopDate = new Date(workshopDateTimeStr);
            if (workshopDate > twentyFourHoursAgo) {
                continue; // Not yet 24h since workshop ended
            }

            // Mark Token as Used (No Show - auto-consumed)
            await prisma.token.update({
                where: { id: token.id },
                data: {
                    status: 'used',
                    usedAt: new Date()
                }
            });
            console.log(`[CRON] Token ${token.id} marked as USED (No Show)`);
        }
    } catch (error) {
        console.error('[CRON] Attendance finalization failed:', error);
    }
}

export async function expireUnusedTokens() {
    console.log('[CRON] Starting Token Expiration Check...');
    try {
        const now = new Date();
        const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

        // Find active tokens that have not been registered and whose validDate is past
        const expiredTokens = await prisma.token.findMany({
            where: {
                status: 'active',
                registrationId: null,
                validDate: { lt: yesterday }
            }
        });

        if (expiredTokens.length > 0) {
            console.log(`[CRON] Expiring ${expiredTokens.length} unused tokens.`);
            for (const token of expiredTokens) {
                await prisma.token.update({
                    where: { id: token.id },
                    data: { status: 'expired' }
                });
            }
        }
    } catch (error) {
        console.error('[CRON] Token expiration failed:', error);
    }
}

let lastRunDate: string | null = null;

export function initScheduler() {
    console.log('[CRON] Scheduler initialized.');

    // Run every minute to check time
    setInterval(async () => {
        // Get Turkey Time
        const trTime = new Date().toLocaleString("en-US", { timeZone: "Europe/Istanbul" });
        const dateObj = new Date(trTime);
        const hours = dateObj.getHours();
        const minutes = dateObj.getMinutes();
        const dateStr = dateObj.toDateString();

        // Trigger at 00:00 Turkey Time
        if (hours === 0 && minutes === 0 && lastRunDate !== dateStr) {
            lastRunDate = dateStr;
            await generateZReport();
            await finalizeAttendance();
            await expireUnusedTokens();
        }
    }, 60000);
}
