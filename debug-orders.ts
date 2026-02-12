
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function debugCustomerOrders() {
    const customerId = 'ae874f4e-5bde-49ff-b963-54d42583fd78';
    try {
        console.log(`Checking orders for customer: ${customerId}`);

        // 1. Check Customer existence
        const customer = await prisma.customer.findUnique({ where: { id: customerId } });
        console.log('Customer found:', customer ? 'YES' : 'NO');
        if (customer) {
            console.log('Customer Name:', customer.name);
            console.log('Customer Email:', customer.email);
        }

        // 2. Check Orders linked to this customer
        const orders = await prisma.order.findMany({
            where: { customerId: customerId }
        });
        console.log(`Orders found count: ${orders.length}`);
        console.log('Orders:', orders);

        // 3. Check Requests linked to this customer (source of orders)
        const requests = await prisma.request.findMany({
            where: { customerId: customerId }
        });
        console.log(`Requests found count: ${requests.length}`);
        console.log('Requests:', requests);

        // 4. Check unlinked orders (maybe they missed the link?)
        // If customer has name, search orders by customerName string
        if (customer) {
            const looseOrders = await prisma.order.findMany({
                where: { customerName: customer.name, customerId: null }
            });
            console.log(`Unlinked orders with same name (${customer.name}): ${looseOrders.length}`);
        }

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

debugCustomerOrders();
