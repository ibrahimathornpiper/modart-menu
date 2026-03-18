import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function fixStocks() {
    console.log('Checking stocks for missing section field...');
    const stocks = await prisma.stock.findMany();
    let updatedCount = 0;

    for (const item of stocks) {
        if (!item.section || !['Kafe', 'Workshop', 'Urunler'].includes(item.section)) {
            // Determine section based on group
            const rawGroup = (item.group || '').toLowerCase();
            let section = 'Kafe';
            if (rawGroup.includes('atölye') || rawGroup.includes('workshop')) {
                section = 'Workshop';
            } else if (rawGroup.includes('ürün') || rawGroup.includes('ekipman')) {
                section = 'Urunler';
            }

            console.log(`Updating ${item.name}: ${item.section} -> ${section}`);
            await prisma.stock.update({
                where: { id: item.id },
                data: { section }
            });
            updatedCount++;
        }
    }

    console.log(`Finished! Updated ${updatedCount} items.`);
    process.exit(0);
}

fixStocks().catch(err => {
    console.error(err);
    process.exit(1);
});
