import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function generateZReport() {
    console.log('[CRON] Starting Z-Report generation...');
    try {
        const now = new Date();
        const startOfDay = new Date(now);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(now);
        endOfDay.setHours(23, 59, 59, 999);

        // 1. Fetch Orders from last 30 days to catch payments on older orders
        const thirtyDaysAgo = new Date(now);
        thirtyDaysAgo.setDate(now.getDate() - 30);

        const orders = await prisma.order.findMany({
            where: {
                createdAt: { gte: thirtyDaysAgo }
            }
        });

        // 2. Calculate Stats based on payments made today
        let totalRevenue = 0;
        let paymentMethods = { cash: 0, credit: 0, debit: 0 };
        const productStats: Record<string, { name: string, quantity: number }> = {};
        const activeOrdersInReport = new Set<number>();

        let takeawayRevenue = 0;
        let takeawayCount = 0;

        orders.forEach(order => {
            let orderPaidToday = 0;
            const isTakeaway = order.tableNumber === 1000 || Number(order.tableNumber) === 0;

            try {
                const payments = JSON.parse(order.payments || '[]');
                if (Array.isArray(payments) && payments.length > 0) {
                    payments.forEach((p: any) => {
                        const pDate = new Date(p.timestamp || p.date);
                        if (pDate >= startOfDay && pDate <= endOfDay) {
                            const amount = p.amount || 0;
                            orderPaidToday += amount;
                            totalRevenue += amount;

                            if (isTakeaway) takeawayRevenue += amount;

                            const method = (p.method || 'Nakit').toLowerCase();
                            if (method === 'nakit' || method === 'cash') paymentMethods.cash += amount;
                            else if (method === 'kredi kartı' || method === 'banka kartı' || method === 'credit') paymentMethods.credit += amount;
                            else paymentMethods.debit += amount;
                        }
                    });
                } else if (new Date(order.createdAt) >= startOfDay && new Date(order.createdAt) <= endOfDay) {
                    // Fallback for orders created today without explicit payment records
                    const amount = order.paidTotal || 0;
                    if (amount > 0) {
                        orderPaidToday = amount;
                        totalRevenue += amount;
                        paymentMethods.cash += amount;
                        if (isTakeaway) takeawayRevenue += amount;
                    }
                }
            } catch (e) {
                if (new Date(order.createdAt) >= startOfDay && new Date(order.createdAt) <= endOfDay) {
                    const amount = order.paidTotal || 0;
                    if (amount > 0) {
                        orderPaidToday = amount;
                        totalRevenue += amount;
                        paymentMethods.cash += amount;
                        if (isTakeaway) takeawayRevenue += amount;
                    }
                }
            }

            if (orderPaidToday > 0) {
                activeOrdersInReport.add(order.id);
                if (isTakeaway) takeawayCount += 1;

                // Track product stats for items paid today
                try {
                    const paidItems = JSON.parse(order.paidItems || '[]');
                    // Count paidItems if the order was completed or created today
                    if (new Date(order.createdAt) >= startOfDay) {
                        paidItems.forEach((item: any) => {
                            if (!productStats[item.id]) {
                                productStats[item.id] = { name: item.name, quantity: 0 };
                            }
                            productStats[item.id].quantity += item.quantity || 0;
                        });
                    }
                } catch (e) { }
            }
        });

        if (activeOrdersInReport.size === 0) {
            console.log('[CRON] No payments today. Skipping Z-Report.');
            return;
        }

        let totalOrders = activeOrdersInReport.size;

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
