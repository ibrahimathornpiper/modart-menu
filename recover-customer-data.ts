
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function recoverCustomerData() {
    try {
        console.log('Starting data recovery...');

        // 1. Recover Workshop Registrations
        // Check both 'email' field and 'userName' field (which sometimes holds the email)
        const orphanedRegistrations = await prisma.workshopRegistration.findMany({
            where: { customerId: null }
        });
        console.log(`Found ${orphanedRegistrations.length} orphaned registrations.`);

        for (const reg of orphanedRegistrations) {
            // Check email field OR userName field
            const targetEmail = reg.email || reg.userName;

            if (!targetEmail) continue;

            // Try to find matching customer
            // Note: simplistic check, assumes userName might be email
            let customer = await prisma.customer.findUnique({ where: { email: targetEmail } });

            // If not found by exact match, maybe userName is just name?
            // But in the dump we saw "ibrahimm1@hornpiper.com" in userName.

            if (customer) {
                console.log(`Linking registration ${reg.id} (found via ${targetEmail}) to customer ${customer.name}`);
                await prisma.workshopRegistration.update({
                    where: { id: reg.id },
                    data: { customerId: customer.id }
                });
            }
        }

        // 2. Recover Requests and Orders
        // Requests usually have customerId as string (email or UUID).
        // If it's an email (no UUID format), we try to link it.
        const requests = await prisma.request.findMany({
            where: {
                customerId: { not: null }
            }
        });

        for (const req of requests) {
            if (!req.customerId || req.customerId.length === 36) continue; // Skip valid UUIDs or nulls

            console.log(`Checking request ${req.id} with customerId "${req.customerId}"...`);

            // Try to find customer by email
            const customer = await prisma.customer.findUnique({ where: { email: req.customerId } });

            if (customer) {
                console.log(`  Found customer: ${customer.name}. Linking request...`);

                // Update Request with UUID
                await prisma.request.update({
                    where: { id: req.id },
                    data: { customerId: customer.id }
                });

                // Update Linked Order if exists
                // We don't have direct orderId in Request (schema says Int?), 
                // wait, schema.prisma showed: orderId Int?
                if (req.orderId) {
                    console.log(`  Linking Order ${req.orderId} to customer...`);
                    const orderExists = await prisma.order.findUnique({ where: { id: req.orderId } });
                    if (orderExists) {
                        await prisma.order.update({
                            where: { id: req.orderId },
                            data: { customerId: customer.id, customerName: customer.name }
                        });
                    }
                } else {
                    // Try to finding order by sessionId?
                    if (req.sessionId) {
                        // This is heuristic, but helpful
                        const orders = await prisma.order.findMany({ where: { sessionId: req.sessionId } });
                        for (const order of orders) {
                            if (!order.customerId) {
                                console.log(`  Linking Order ${order.id} (by session) to customer...`);
                                await prisma.order.update({
                                    where: { id: order.id },
                                    data: { customerId: customer.id, customerName: customer.name }
                                });
                            }
                        }
                    }
                }
            }
        }

        console.log('Recovery complete.');

    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

recoverCustomerData();
