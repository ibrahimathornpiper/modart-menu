
process.env.DATABASE_URL = "postgresql://admin:test_password_123@localhost:5434/modart_test?schema=public";
import { prisma } from './db';

async function verify() {
    console.log("Starting verification...");

    // 1. Create a Test Customer
    const customer = await prisma.customer.create({
        data: {
            name: "Test Customer Debt",
            email: `test-debt-${Date.now()}@example.com`,
            source: "Manual",
            totalSpent: 0,
            ordersCount: 0,
            lastVisit: new Date().toISOString()
        }
    });
    console.log("Created Customer:", customer.id);

    // 2. Create a Workshop
    const workshop = await prisma.workshop.create({
        data: {
            title: "Debt Verification Workshop",
            date: new Date().toISOString(),
            time: "10:00",
            capacity: 10,
            price: 500,
            description: "Test"
        }
    });
    console.log("Created Workshop:", workshop.id);

    // 3. Register Customer (Unpaid)
    const registration = await prisma.workshopRegistration.create({
        data: {
            workshopId: workshop.id,
            customerId: customer.id,
            userName: customer.name,
            paid: false,
            attended: false,
            email: customer.email
        }
    });
    console.log("Created Registration (Unpaid):", registration.id);

    // 4. Simulate API Call: Mark as PAID (This mimics the frontend call to PATCH)
    // We can't easily call the API route directly in this script without running the server, 
    // but we can call the function if we exported it, or easier: 
    // We just use `fetch` against the running server! 
    // Assuming server is running on localhost:2804 (or we can use the internal logic if we import it, but route logic is in `routes.ts`)

    // Since `routes.ts` is an express router, it's hard to import just that handler.
    // Let's use `fetch` to hit the actual endpoint.
    // We need to know the port. Env var or default 2804.
    const PORT = process.env.PORT || 3101;
    const API_URL = `http://localhost:${PORT}/api/workshops/${workshop.id}/registrations/${registration.id}`;

    console.log(`Sending PATCH request to ${API_URL}...`);
    try {
        const response = await fetch(API_URL, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paid: true, paymentMethod: 'Credit Card' })
        });

        if (!response.ok) {
            console.error("API Error:", await response.text());
        } else {
            console.log("API Response:", await response.json());
        }
    } catch (e) {
        console.error("Fetch failed (Server might not be running?):", e);
        console.log("Skipping API verification, please run server.");
        return;
    }

    // 5. Verify Database State
    const updatedCustomer = await prisma.customer.findUnique({ where: { id: customer.id } });
    const orders = await prisma.order.findMany({ where: { customerId: customer.id } });

    console.log("\n--- Verification Results ---");
    console.log("Customer Total Spent (Expected 500):", updatedCustomer?.totalSpent);
    console.log("Customer Orders Count (Expected 1):", updatedCustomer?.ordersCount);
    console.log("Orders Found:", orders.length);
    if (orders.length > 0) {
        console.log("Order Total:", orders[0].total);
        console.log("Order Status:", orders[0].status);
        console.log("Order Items:", orders[0].items);
    }

    // Cleanup
    // await prisma.workshopRegistration.delete({ where: { id: registration.id } });
    // await prisma.workshop.delete({ where: { id: workshop.id } });
    // await prisma.order.deleteMany({ where: { customerId: customer.id } });
    // await prisma.customer.delete({ where: { id: customer.id } });
}

verify()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
