import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
    // Create Admin User
    const hashedPassword = await bcrypt.hash('admin123', 10)
    const adminPermissions = {
        dashboard: { read: true, write: true },
        analytics: { read: true, write: true },
        pos: { read: true, write: true },
        inventory: { read: true, write: true },
        customers: { read: true, write: true },
        campaigns: { read: true, write: true },
        settings: { read: true, write: true },
        content: { read: true, write: true },
        backup: { read: true, write: true },
    };
    await prisma.user.upsert({
        where: { username: 'admin' },
        update: {
            permissions: JSON.stringify(adminPermissions),
        },
        create: {
            username: 'admin',
            password: hashedPassword,
            role: 'admin',
            permissions: JSON.stringify(adminPermissions),
        }
    })

    // Create Products
    const products = [
        { name: 'EL YAPIMI KUPA', price: 285, category: 'seramik', image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400' },
        { name: 'SERAMİK KASE SETİ', price: 420, category: 'seramik', image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=400' },
        { name: 'ARTİZAN VAZO', price: 350, category: 'seramik', image: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=400' },
        { name: 'ESPRESSO', price: 45, category: 'kahve', image: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=400' },
        { name: 'FLAT WHITE', price: 55, category: 'kahve', image: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=400' },
        { name: 'COLD BREW', price: 60, category: 'kahve', image: 'https://images.unsplash.com/photo-1517487881594-2787fef5ebf7?w=400' },
        { name: 'KRUVASAN', price: 35, category: 'unlu mamul', image: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400' },
        { name: 'EKŞİ MAYALI TOST', price: 40, category: 'unlu mamul', image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400' },
    ]

    for (const product of products) {
        await prisma.product.create({ data: product })
    }

    // Create Workshops
    const workshops = [
        {
            title: 'ÇÖMLEKÇİ ÇARKINA GİRİŞ',
            date: '2025-01-15',
            time: '14:00',
            capacity: 8,
            enrolled: 8,
            price: 450,
            status: 'soldout',
            description: 'Çömlekçi çarkı kullanımının temellerini öğrenin'
        },
        {
            title: 'EL İLE ŞEKİLLENDİRME TEKNİKLERİ',
            date: '2025-01-22',
            time: '10:00',
            capacity: 10,
            enrolled: 6,
            price: 380,
            status: 'available',
            description: 'Cimdik, fitil ve plaka yöntemleriyle seramik oluşturun'
        },
        {
            title: 'SIRLAMA USTALIK SINIFI',
            date: '2025-01-28',
            time: '13:00',
            capacity: 6,
            enrolled: 5,
            price: 320,
            status: 'available',
            description: 'Seramik sırlamada ileri düzey teknikler'
        },
        {
            title: 'SERAMİK HEYKEL',
            date: '2024-12-15',
            time: '15:00',
            capacity: 8,
            enrolled: 4,
            price: 500,
            status: 'expired',
            description: 'Heykel formları ve sanatsal ifade'
        },
    ]

    for (const workshop of workshops) {
        await prisma.workshop.create({ data: workshop })
    }

    console.log('Seed data created!')
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
