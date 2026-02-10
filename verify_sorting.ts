
const now = new Date('2026-02-08T19:48:29+03:00').getTime(); // Fixed current time based on prompt

const workshops = [
    { id: 1, title: 'Future 1 (Tomorrow)', date: '2026-02-09T10:00:00' },
    { id: 2, title: 'Future 2 (Next Week)', date: '2026-02-15T10:00:00' },
    { id: 3, title: 'Past 1 (Yesterday)', date: '2026-02-07T10:00:00' },
    { id: 4, title: 'Past 2 (Last Week)', date: '2026-02-01T10:00:00' },
    { id: 5, title: 'Future 3 (Today Later)', date: '2026-02-08T20:00:00' },
    { id: 6, title: 'Past 3 (Today Earlier)', date: '2026-02-08T10:00:00' },
];

const sorted = workshops.sort((a, b) => {
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();

    const isAFuture = dateA >= now;
    const isBFuture = dateB >= now;

    if (isAFuture && !isBFuture) return -1;
    if (!isAFuture && isBFuture) return 1;

    if (isAFuture && isBFuture) {
        return dateA - dateB; // Ascending for future
    } else {
        return dateB - dateA; // Descending for past
    }
});

console.log('Current Time:', new Date(now).toISOString());
sorted.forEach(w => {
    console.log(`${w.title}: ${w.date} (${new Date(w.date).getTime() >= now ? 'Future' : 'Past'})`);
});
