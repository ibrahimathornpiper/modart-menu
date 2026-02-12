
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function reproduceIssue() {
    try {
        console.log("Simulating routes.ts GET /customers logic...");

        const customers = await prisma.customer.findMany({
            include: {
                orders: {
                    select: { id: true, total: true, paidTotal: true, status: true }
                },
                registrations: {
                    include: {
                        workshop: { select: { date: true, price: true, title: true } }
                    }
                }
            }
        });

        const target = customers.find(c => c.email === 'ibrahimm1@hornpiper.com');
        if (!target) {
            console.log("Target customer not found");
            return;
        }

        console.log(`DB Stored TotalSpent: ${target.totalSpent}`); // Should be 57728 now

        // Logic from routes.ts
        const c = target;

        // Total Spent: Paid Orders + Paid Workshops
        const ordersTotal = c.orders.reduce((sum: number, o: any) => sum + (Number(o.paidTotal) || 0), 0);

        const workshopsTotal = c.registrations.reduce((sum: number, r: any) => {
            if (r.paid && r.workshop?.price) {
                return sum + (Number(r.workshop.price) * (r.guestCount || 1));
            }
            return sum;
        }, 0);

        const totalSpent = ordersTotal + workshopsTotal;

        console.log('--- Calculation Result ---');
        console.log(`Orders Total (Calculated): ${ordersTotal}`);
        console.log(`Workshops Total (Calculated): ${workshopsTotal}`);
        console.log(`Final TotalSpent (Calculated): ${totalSpent}`);

        if (totalSpent === 0 && target.totalSpent > 0) {
            console.error("CRITICAL: Calculation is 0 but DB is > 0. This overwrites the correct value!");
        }

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

reproduceIssue();
