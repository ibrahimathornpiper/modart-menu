
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function forceUpdateTotal() {
    try {
        const email = 'ibrahimm1@hornpiper.com';
        const customer = await prisma.customer.findUnique({
            where: { email },
            include: { orders: true, registrations: { include: { workshop: true } } }
        });

        if (!customer) {
            console.log('Customer not found');
            return;
        }

        const ordersTotal = customer.orders.reduce((sum: number, o: any) => sum + (Number(o.paidTotal) || 0), 0);

        const workshopsTotal = customer.registrations.reduce((sum: number, r: any) => {
            if (r.paid && r.workshop?.price) {
                return sum + (Number(r.workshop.price) * (r.guestCount || 1));
            }
            return sum;
        }, 0);

        const newTotal = ordersTotal + workshopsTotal;
        console.log(`Calculating for ${customer.name}:`);
        console.log(`  Orders: ${ordersTotal}`);
        console.log(`  Workshops: ${workshopsTotal}`);
        console.log(`  New Total: ${newTotal}`);

        await prisma.customer.update({
            where: { id: customer.id },
            data: { totalSpent: newTotal }
        });

        console.log('Successfully updated totalSpent in database.');

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

forceUpdateTotal();
