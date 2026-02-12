import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const allOrders = await prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10
    });

    console.log("--- LAST 10 ORDERS ---");
    allOrders.forEach(o => {
        console.log(`ID: ${o.id} | Total: ${o.total} | Paid: ${o.paidTotal} | Date: ${o.createdAt} | Status: ${o.status}`);
    });

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    console.log(`\nStart of Today (Local): ${startOfToday.toString()}`);
    console.log(`Start of Today (ISO): ${startOfToday.toISOString()}`);

    const todaysOrders = allOrders.filter(o => new Date(o.createdAt) >= startOfToday);
    console.log(`\nOrders counted as Today: ${todaysOrders.length}`);

    const revenue = todaysOrders.reduce((sum, o) => sum + (o.paidTotal || 0), 0);
    console.log(`Calculated Revenue: ${revenue}`);
}

main();
