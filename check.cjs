const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const products = await prisma.product.findMany({});
    console.log('Total products:', products.length);
    const withStock = products.filter(p => !!p.stockId);
    console.log('Products with stockId:', withStock.length);
    if (withStock.length > 0) {
        console.log('Sample mapped product:', withStock[0].name, 'StockID:', withStock[0].stockId);
    }
}
main().catch(console.error).finally(() => prisma.$disconnect());
