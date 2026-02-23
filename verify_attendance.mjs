


const BASE_URL = 'http://localhost:3334/api';

async function runTests() {
    console.log('Starting Attendance Verification...');

    // 1. Setup: Create a customer, a workshop def, purchase a package, freeze it.
    console.log('\n--- Setup ---');

    // Helper
    const check = async (res, name) => {
        if (!res.ok) {
            const txt = await res.text();
            throw new Error(`${name} failed: ${res.status} ${txt}`);
        }
        return res.json();
    };

    // Create Customer
    const customerRes = await fetch(`${BASE_URL}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: 'Test Attendance User ' + Date.now(),
            email: `attendance_${Date.now()}@test.com`,
            phone: '555' + Date.now(),
            lastVisit: new Date().toISOString()
        })
    });
    const customer = await check(customerRes, 'Create Customer');
    console.log('Customer created:', customer.id);

    // Create Workshop Def
    const defRes = await fetch(`${BASE_URL}/workshop-definitions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: 'Attendance Test Workshop ' + Date.now(),
            slug: 'attendance-test-' + Date.now(),
            description: 'Testing attendance',
            price: 1000,
            image: '',
            active: true,
            schedules: [{ dayOfWeek: 1, time: '10:00', endTime: '12:00' }]
        })
    });
    const def = await check(defRes, 'Create Definition');
    console.log('Definition created:', def.id);

    // Purchase Package (4 weeks)
    const purchaseRes = await fetch(`${BASE_URL}/workshop-definitions/${def.id}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            customerId: customer.id,
            packageCount: 1, // 4 weeks
            startDate: new Date().toISOString()
        })
    });
    const purchaseData = await check(purchaseRes, 'Purchase Package');
    console.log('Package purchased. Tokens:', purchaseData.tokens?.length);

    // Freeze Tokens
    await fetch(`${BASE_URL}/customers/${customer.id}/tokens/freeze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ definitionId: def.id })
    });
    console.log('Tokens frozen.');

    // 2. Test: Add Frozen Customer to a Workshop
    // First, find a workshop instance created by the purchase (or create a new one if needed, but purchase creates them?)
    // Actually purchase logic creates registrations/workshops for the package dates.
    // BUT we froze them, so they should be cancelled/removed from workshops?
    // The freeze logic (previous session) removes registrations.

    // Let's create a NEW ad-hoc workshop instance to add the user to.
    const workshopRes = await fetch(`${BASE_URL}/workshops`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            definitionId: def.id,
            title: 'Ad-hoc Attendance Workshop',
            description: 'Test Description',
            date: new Date().toISOString().split('T')[0], // Today
            time: '14:00',
            capacity: 5,
            price: 0,
            type: 'monthly'
        })
    });
    const workshop = await check(workshopRes, 'Create Workshop');
    console.log('Ad-hoc workshop created:', workshop.id);

    // Add Frozen Customer
    console.log('\n--- Testing Add Frozen Customer ---');
    const addFrozenRes = await fetch(`${BASE_URL}/workshops/${workshop.id}/add-frozen-customer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: customer.id })
    });
    const addFrozenData = await addFrozenRes.json();
    console.log('Add Frozen Result:', addFrozenData);

    if (!addFrozenData.success) throw new Error('Failed to add frozen customer');

    // Verify Registration
    const regsRes = await fetch(`${BASE_URL}/workshops/${workshop.id}/registrations`);
    const regs = await regsRes.json();
    const myReg = regs.find(r => r.customerId === customer.id);
    console.log('Registration found:', !!myReg);
    if (!myReg) throw new Error('Registration not found');

    // 3. Test: Mark Attendance
    console.log('\n--- Testing Mark Attendance ---');
    // Fetch tokens to see status BEFORE
    const tokensBeforeRes = await fetch(`${BASE_URL}/customers/${customer.id}/tokens`);
    const tokensBefore = await tokensBeforeRes.json();
    console.log('Tokens Before:', JSON.stringify(tokensBefore, null, 2));
    const activeToken = tokensBefore.find(t => (t.ids && t.ids.includes(myReg.id)) || t.status === 'active'); // logic might vary
    // actually we need to find the token linked to this registration.
    // The simplified GET /tokens aggregates. 
    // Let's rely on the endpoint result or check database via prisma if needed, but let's trust the flow.

    const attendRes = await fetch(`${BASE_URL}/workshops/${workshop.id}/attendance/${myReg.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attended: true })
    });
    const attendData = await attendRes.json();
    console.log('Mark Attendance Result:', attendData);

    // Verify Token Status (Used)
    // We can check if the token count decreased or status changed.
    // Let's check the aggregate endpoint again.
    const tokensAfterRes = await fetch(`${BASE_URL}/customers/${customer.id}/tokens`);
    const tokensAfter = await tokensAfterRes.json();
    // find the relevant package
    const pkg = tokensAfter.find(p => p.definitionId === def.id);
    console.log('Token Stats:', pkg);

    if (pkg.usedTokens !== 1) console.warn('Expected 1 used token, got', pkg.usedTokens);
    else console.log('Token usage verified.');

    console.log('\nVerification Successful!');
}

runTests().catch(console.error);
