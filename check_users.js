
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const users = await prisma.user.findMany();
    console.log('--- USERS ---');
    console.log(JSON.stringify(users, null, 2));

    const customers = await prisma.customer.findMany();
    console.log('--- CUSTOMERS ---');
    console.log(JSON.stringify(customers, null, 2));
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
