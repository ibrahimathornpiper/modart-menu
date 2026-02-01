
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function listCustomers() {
    try {
        const customers = await prisma.customer.findMany({
            include: {
                _count: { select: { orders: true, registrations: true } }
            }
        });

        console.log(`Total Customers: ${customers.length}`);
        customers.forEach(c => {
            console.log(`[${c.id}] ${c.name} (${c.email}) - Spent: ${c.totalSpent} - Orders: ${c._count.orders} - Regs: ${c._count.registrations}`);
        });

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

listCustomers();
