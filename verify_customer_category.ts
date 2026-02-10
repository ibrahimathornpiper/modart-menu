import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('--- Verification Script: Customer Categories ---');

    // 1. Create a Category
    const categoryName = 'Test Category ' + Date.now();
    const category = await prisma.customerCategory.create({
        data: { name: categoryName }
    });
    console.log('✅ Created Category:', category);

    // 2. Create a Customer and link to Category
    const customerName = 'Test Customer ' + Date.now();
    const customer = await prisma.customer.create({
        data: {
            name: customerName,
            email: `test-${Date.now()}@example.com`,
            source: 'Instagram',
            categoryId: category.id,
            lastVisit: new Date().toISOString()
        }
    });
    console.log('✅ Created Customer linked to Category:', customer);

    // 3. Verify link
    const fetchedCustomer = await prisma.customer.findUnique({
        where: { id: customer.id },
        include: { category: true }
    });
    console.log('✅ Fetched Customer with Category:', fetchedCustomer);

    if (fetchedCustomer?.category?.name === categoryName) {
        console.log('🚀 Verification SUCCESS: Relationship correctly established.');
    } else {
        console.error('❌ Verification FAILED: Relationship not established.');
        process.exit(1);
    }

    // 4. Cleanup
    await prisma.customer.delete({ where: { id: customer.id } });
    await prisma.customerCategory.delete({ where: { id: category.id } });
    console.log('✅ Cleanup complete.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
