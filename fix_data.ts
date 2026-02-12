
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
    console.log('Starting database fix...');

    // 1. Fix Tables
    console.log('Fixing tables...');
    const table1 = await prisma.table.upsert({
        where: { number: 1 },
        update: { status: 'active' },
        create: { number: 1, status: 'active' }
    });
    console.log('Table 1 is active:', table1);

    // 2. Fix Workshops (Set dates to future)
    console.log('Fixing workshops...');
    const workshops = await prisma.workshop.findMany();
    for (const w of workshops) {
        const newDate = new Date();
        newDate.setMonth(newDate.getMonth() + 2); // 2 months from now
        await prisma.workshop.update({
            where: { id: w.id },
            data: { date: newDate.toISOString() }
        });
    }
    console.log(`Updated ${workshops.length} workshops to future dates.`);

    // If no workshops, create one
    if (workshops.length === 0) {
        await prisma.workshop.create({
            data: {
                title: 'Temel Barista Eğitimi',
                description: 'Kahve yapımının temellerini öğrenin.',
                date: new Date(Date.now() + 86400000 * 7).toISOString(), // 1 week later
                time: '14:00',
                capacity: 10,
                enrolled: 0,
                price: 500,
                status: 'active',
                type: 'education',
                image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800'
            }
        });
        console.log('Created default workshop.');
    }

    // 3. Fix Campaigns
    console.log('Fixing campaigns...');
    const campaigns = await prisma.campaign.findMany();
    if (campaigns.length === 0) {
        await prisma.campaign.create({
            data: {
                name: 'Hafta Sonu İndirimi',
                description: 'Tüm kahvelerde %20 indirim',
                discountType: 'percentage',
                discountValue: 20,
                targetCategory: 'kahve', // lowercase to match seed products
                minPurchase: 0,
                validFrom: new Date().toISOString(),
                isActive: true
            }
        });
        console.log('Created default campaign.');
    } else {
        // Ensure active
        await prisma.campaign.updateMany({
            data: { isActive: true }
        });
    }

    // 4. Ensure Admin User
    console.log('Fixing admin user...');
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await prisma.user.upsert({
        where: { username: 'admin' },
        update: {
            password: hashedPassword,
            role: 'ADMIN'
        },
        create: {
            username: 'admin',
            password: hashedPassword,
            role: 'ADMIN'
        }
    });

    console.log('Database fix completed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
