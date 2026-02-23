import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const CAFE_CATEGORIES = ['kahve', 'tatlı', 'çay', 'içecek', 'meşrubat', 'yiyecek', 'atıştırmalık', 'cafe', 'kahvaltı'];
    const categories = await prisma.category.findMany();
    
    for (const cat of categories) {
        if (CAFE_CATEGORIES.includes(cat.name.toLowerCase())) {
            await prisma.category.update({
                where: { id: cat.id },
                data: { type: 'menu' }
            });
            console.log(`Updated ${cat.name} to menu`);
        }
    }
}

main().catch(console.error).finally(() => prisma.$disconnect());
