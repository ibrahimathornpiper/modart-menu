
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function debugCustomers() {
    try {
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

        console.log(`Found ${customers.length} customers.`);

        customers.forEach((c: any) => {
            const ordersCount = c.orders.length;
            const workshopsAttended = c.registrations.filter((r: any) => r.attended).length;

            const ordersTotal = c.orders.reduce((sum: number, o: any) => sum + (o.paidTotal || 0), 0);

            const workshopsTotal = c.registrations.reduce((sum: number, r: any) => {
                if (r.paid && r.workshop?.price) {
                    return sum + (r.workshop.price * (r.guestCount || 1));
                }
                return sum;
            }, 0);

            const totalSpent = ordersTotal + workshopsTotal;

            console.log(`Customer: ${c.name} (${c.id})`);
            console.log(`  Orders Total: ${ordersTotal}`);
            console.log(`  Workshops Total: ${workshopsTotal}`);
            console.log(`  Total Spent: ${totalSpent}`);
            console.log(`  Registrations: ${JSON.stringify(c.registrations.map(r => ({ paid: r.paid, price: r.workshop?.price, title: r.workshop?.title })))}`);
        });

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

debugCustomers();
