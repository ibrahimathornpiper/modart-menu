
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('Starting login test...');
    const username = 'admin';
    const password = 'wrongpassword';

    try {
        console.log('Querying user...');
        const user = await prisma.user.findUnique({ where: { username } });
        console.log('User found:', user ? user.username : 'null');

        if (!user) {
            console.log('User not found');
            return;
        }

        console.log('Comparing password...');
        const match = bcrypt.compareSync(password, user.password);
        console.log('Password match:', match);

    } catch (error) {
        console.error('CRASH ERROR:', error);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch(e => console.error('FATAL:', e));
