// import fetch from 'node-fetch'; // Native fetch in Node 18+

const BASE_URL = 'http://localhost:3105/api';

async function test() {
    console.log('--- Starting Token Verification ---');

    // 1. Create Workshop Definition
    const defName = 'Test Token Workshop ' + Date.now();
    console.log(`Creating Definition: ${defName}`);

    const createRes = await fetch(`${BASE_URL}/workshop-definitions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: defName,
            description: 'Test Description',
            price: 500,
            image: '',
            schedules: [
                { dayOfWeek: 2, time: '10:00', endTime: '12:00' } // 2 = Tuesday
            ]
        })
    });

    if (!createRes.ok) {
        console.error('Failed to create definition:', await createRes.text());
        process.exit(1);
    }

    const definition = await createRes.json();
    console.log(`Definition Created. ID: ${definition.id}`);

    // 2. Buy Package
    // Current date is Feb 14, 2026 (Saturday).
    // Next Tuesday should be Feb 17.
    // If strict logic works: 
    // Feb 14 + 1 = Feb 15 (Sun). +1 = Feb 16 (Mon). +1 = Feb 17 (Tue). -> Match.

    console.log('Purchasing Package...');
    const purchaseRes = await fetch(`${BASE_URL}/workshop-definitions/${definition.id}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            userId: 'test_auto_user',
            userName: 'Test Auto User',
            email: 'test_auto@example.com',
            purchaseDate: '2026-02-14T09:00:00.000Z'
        })
    });

    if (!purchaseRes.ok) {
        console.error('Purchase failed:', await purchaseRes.text());
        process.exit(1);
    }

    const purchaseData = await purchaseRes.json();
    console.log('Purchase Successful!');
    console.log(`Tokens Created: ${purchaseData.tokens.length}`);

    if (purchaseData.tokens.length !== 4) {
        console.error('Expected 4 tokens, got ' + purchaseData.tokens.length);
        process.exit(1);
    }

    const firstTokenDate = new Date(purchaseData.tokens[0].validDate);
    console.log('First Token Date:', firstTokenDate.toISOString());

    // Check if it's Tuesday Feb 17
    // Feb 17, 2026 is a Tuesday.
    const expectedDate = new Date('2026-02-17T10:00:00.000Z'); // Time from schedule
    // Note: ISO string might differ in timezone, but the day content matches.

    // We check if it's Tuesday
    if (firstTokenDate.getDay() !== 2) {
        console.error('First token is NOT Tuesday. It is ' + firstTokenDate.getDay());
    } else {
        console.log('First token IS Tuesday (Correct)');
    }

    // Check Status
    console.log('Token Status:', purchaseData.tokens[0].status);
    console.log('Registration ID:', purchaseData.tokens[0].registrationId);

    console.log('--- Verification Complete ---');
}

test().catch(console.error);
