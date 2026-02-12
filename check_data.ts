import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('--- Checking Database Content ---');

    // Check Products
    const productCount = await prisma.product.count();
    console.log(`\nProducts found: ${productCount}`);
    if (productCount > 0) {
        const products = await prisma.product.findMany({ take: 3 });
        console.log('Sample Products:', JSON.stringify(products, null, 2));
    }

    // Check Workshops
    const workshopCount = await prisma.workshop.count();
    console.log(`\nWorkshops found: ${workshopCount}`);
    if (workshopCount > 0) {
        const workshops = await prisma.workshop.findMany({ take: 3 });
        console.log('Sample Workshops:', JSON.stringify(workshops, null, 2));
    }
}

main()
    .catch((e) => console.error(e))
    .finally(async () => await prisma.$disconnect());
