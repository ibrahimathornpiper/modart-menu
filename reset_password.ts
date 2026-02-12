import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    const username = 'admin';
    const password = 'admin123';
    const hashedPassword = bcrypt.hashSync(password, 10);

    console.log(`Resetting password for user: ${username}`);

    try {
        const user = await prisma.user.upsert({
            where: { username },
            update: { password: hashedPassword },
            create: {
                username,
                password: hashedPassword,
                email: 'admin@modart.com',
                role: 'admin'
            }
        });
        console.log(`Password reset successfully for user: ${user.username}`);
        console.log(`New password: ${password}`);
    } catch (error) {
        console.error('Error resetting password:', error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
