const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const order = await prisma.order.findUnique({ where: { id: 57 } });
    if (!order) {
        console.log('Order 57 not found');
        return;
    }
    console.log('Order 57 items raw:', order.items);
    console.log('Order 57 paidItems raw:', order.paidItems);

    // We deduct from 'items' BEFORE they are cleared in the code
    // Let's see what was in paidItems
    const paidItems = JSON.parse(order.paidItems || '[]');
    for (const item of paidItems) {
        const product = await prisma.product.findUnique({ where: { id: item.id } });
        console.log(`Product: ${item.name} (ID: ${item.id}) | stockId in DB: ${product ? product.stockId : 'product not found'}`);

        const stockByName = await prisma.stock.findFirst({
            where: { name: { equals: item.name, mode: 'insensitive' } }
        });
        console.log(`Stock matching by NAME ("${item.name}"): ${stockByName ? stockByName.id + ' (qty: ' + stockByName.stock + ')' : 'NONE'}`);
    }
}

main()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
