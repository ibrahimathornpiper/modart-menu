
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function dumpRegistrations() {
    try {
        const regs = await prisma.workshopRegistration.findMany({
            take: 20,
            include: { customer: true }
        });
        console.log(`Total Registrations in DB: ${await prisma.workshopRegistration.count()}`);
        console.log(JSON.stringify(regs, null, 2));

        const workshops = await prisma.workshop.findMany();
        console.log(`Total Workshops: ${workshops.length}`);
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

dumpRegistrations();
