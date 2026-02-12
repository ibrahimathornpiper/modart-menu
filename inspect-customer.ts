
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function inspectCustomerData() {
    try {
        const email = 'ibrahimm1@hornpiper.com';
        console.log(`Inspecting data for email: ${email}`);

        const customer = await prisma.customer.findUnique({
            where: { email },
            include: {
                orders: true,
                registrations: { include: { workshop: true } }
            }
        });

        if (!customer) {
            console.log('Customer not found!');
            return;
        }

        console.log(`Customer: ${customer.name} (${customer.id})`);
        console.log('--- ORDERS ---');
        console.log(`Total Orders: ${customer.orders.length}`);
        customer.orders.forEach(o => {
            console.log(`Order #${o.id}: Total=${o.total}, PaidTotal=${o.paidTotal}, Status=${o.status}`);
        });

        console.log('--- WORKSHOP REGISTRATIONS ---');
        console.log(`Total Registrations: ${customer.registrations.length}`);
        customer.registrations.forEach(r => {
            console.log(`Reg #${r.id}: Workshop=${r.workshop?.title}, Paid=${r.paid}, Price=${r.workshop?.price}`);
        });

        // Check for ANY registrations with this email, even if unlinked
        const orphanedRegs = await prisma.workshopRegistration.findMany({
            where: { email: email, customerId: null }
        });
        console.log(`Orphaned Registrations with email ${email}: ${orphanedRegs.length}`);

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

inspectCustomerData();
