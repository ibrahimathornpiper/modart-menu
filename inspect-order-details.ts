
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function inspectOrderDetails() {
    try {
        const email = 'ibrahimm1@hornpiper.com';
        const customer = await prisma.customer.findUnique({
            where: { email },
            include: { orders: true, registrations: { include: { workshop: true } } }
        });

        if (!customer) {
            console.log("Customer not found");
            return;
        }

        console.log(`Customer: ${customer.name}`);

        // 1. Inspect Items
        customer.orders.forEach(o => {
            console.log(`Order #${o.id}:`);
            console.log(`  Total: ${o.total}`);
            console.log(`  PaidTotal: ${o.paidTotal}`);
            console.log(`  Items Type: ${typeof o.items}`);
            console.log(`  Items Content: ${o.items}`);
            try {
                const parsed = typeof o.items === 'string' ? JSON.parse(o.items) : o.items;
                console.log(`  Parsed Items Length: ${Array.isArray(parsed) ? parsed.length : 'Not Array'}`);
            } catch (e) {
                console.log(`  Items Parse Error: ${e.message}`);
            }
        });

        // 2. Simulate Calculation
        const ordersTotal = customer.orders.reduce((sum: number, o: any) => sum + (o.paidTotal || 0), 0);
        console.log(`Calculated Orders Total: ${ordersTotal}`);

        const workshopsTotal = customer.registrations.reduce((sum: number, r: any) => {
            if (r.paid && r.workshop?.price) {
                return sum + (r.workshop.price * (r.guestCount || 1));
            }
            return sum;
        }, 0);
        console.log(`Calculated Workshops Total: ${workshopsTotal}`);

        console.log(`Total Spent Should Be: ${ordersTotal + workshopsTotal}`);

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

inspectOrderDetails();
