import { prisma } from './db.js';

async function main() {
    console.log("Categories:");
    const cats = await prisma.category.findMany();
    console.log(cats);

    console.log("\nProducts (sample):");
    const prods = await prisma.product.findMany({ take: 5 });
    console.log(prods);

    console.log("\nCounts:");
    console.log("Categories count:", await prisma.category.count());
    console.log("Products count:", await prisma.product.count());

    const isShortcutCount = await prisma.product.count({ where: { isShortcut: true } });
    console.log("isShortcut count:", isShortcutCount);
}

main().catch(console.error).finally(() => prisma.$disconnect());
