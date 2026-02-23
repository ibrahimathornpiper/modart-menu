// Verification Script for CRM Features
const BASE_URL = 'http://localhost:3105/api';

async function test() {
    console.log('--- Starting CRM Verification ---');

    // 1. Create Workshop Definition
    const defName = 'CRM Verification ' + Date.now();
    console.log(`Creating Definition: ${defName}`);
    const createRes = await fetch(`${BASE_URL}/workshop-definitions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: defName,
            description: 'Test CRM Description',
            price: 800,
            image: '',
            schedules: [{ dayOfWeek: 3, time: '14:00', endTime: '16:00' }] // 3 = Wednesday
        })
    });

    if (!createRes.ok) throw new Error('Failed to create definition: ' + await createRes.text());
    const definition = await createRes.json();
    console.log(`Definition Created: ${definition.id}`);

    // 2. Buy Package (2 months = 8 tokens)
    console.log('Purchasing 2 Packages (8 Tokens)...');
    const purchaseRes = await fetch(`${BASE_URL}/workshop-definitions/${definition.id}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            userId: 'crm_test_user_' + Date.now(),
            userName: 'CRM Verified User',
            email: `crm_test_${Date.now()}@example.com`,
            purchaseDate: new Date().toISOString(), // Start from now
            packageCount: 2
        })
    });

    if (!purchaseRes.ok) throw new Error('Purchase failed: ' + await purchaseRes.text());
    const purchaseData = await purchaseRes.json();
    console.log(`Tokens Created: ${purchaseData.tokens.length}`);
    if (purchaseData.tokens.length !== 8) throw new Error('Expected 8 tokens, got ' + purchaseData.tokens.length);

    const customerId = purchaseData.tokens[0].customerId;
    console.log(`Customer ID: ${customerId}`);

    // 3. Get Tokens
    console.log('Fetching Tokens...');
    const tokensRes = await fetch(`${BASE_URL}/customers/${customerId}/tokens`);
    const tokensData = await tokensRes.json();
    // console.log('Tokens Data:', JSON.stringify(tokensData, null, 2));

    // Check if we have the group
    const group = tokensData.find(g => g.definitionId === definition.id);
    if (!group) throw new Error('Definition group not found in tokens response');
    if (group.totalTokens !== 8) throw new Error(`Expected 8 total tokens, got ${group.totalTokens}`);
    if (group.remainingTokens !== 8) throw new Error(`Expected 8 remaining tokens, got ${group.remainingTokens}`);
    if (group.status !== 'active') throw new Error(`Expected active status, got ${group.status}`);

    // 4. Freeze Tokens
    console.log('Freezing Tokens...');
    const freezeRes = await fetch(`${BASE_URL}/customers/${customerId}/tokens/freeze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ definitionId: definition.id })
    });
    const freezeData = await freezeRes.json();
    console.log('Freeze Result:', freezeData);

    // Verify Frozen
    const tokensRes2 = await fetch(`${BASE_URL}/customers/${customerId}/tokens`);
    const tokensData2 = await tokensRes2.json();
    const group2 = tokensData2.find(g => g.definitionId === definition.id);
    if (group2.status !== 'frozen') throw new Error(`Expected frozen status, got ${group2.status}`);

    // 5. Unfreeze Tokens
    console.log('Unfreezing Tokens...');
    const unfreezeRes = await fetch(`${BASE_URL}/customers/${customerId}/tokens/unfreeze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ definitionId: definition.id })
    });
    const unfreezeData = await unfreezeRes.json();
    console.log('Unfreeze Result:', unfreezeData);

    // Verify Active
    const tokensRes3 = await fetch(`${BASE_URL}/customers/${customerId}/tokens`);
    const tokensData3 = await tokensRes3.json();
    const group3 = tokensData3.find(g => g.definitionId === definition.id);
    if (group3.status !== 'active') throw new Error(`Expected active status, got ${group3.status}`);

    console.log('--- CRM Verification Complete ---');
}

test().catch(e => {
    console.error(e);
    process.exit(1);
});
