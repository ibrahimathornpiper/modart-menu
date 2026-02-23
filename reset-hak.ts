import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function resetHak() {
    console.log("Starting Hak reset sequence...");
    try {
        // Find all tokens in the database and delete them
        const deletedTokens = await prisma.token.deleteMany({});
        console.log(`Successfully deleted ${deletedTokens.count} active Hak records.`);

        // Zero out totalTokens directly safely
        const updatedUsers = await prisma.customer.updateMany({
            data: {
                totalTokens: 0
            }
        });
        console.log(`Successfully reset totalTokens for ${updatedUsers.count} users.`);

    } catch (e) {
        console.error("Error resetting Hak:", e);
    } finally {
        await prisma.$disconnect();
    }
}

resetHak();
