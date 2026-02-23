const fs = require('fs');

const content = fs.readFileSync('.temp_content.tsx', 'utf8');

// Find start and end of Calendar (workshops)
const calStart = content.indexOf(`activeTab === 'workshops' && (`);
let calEnd = content.indexOf(`{/* Workshop Tracking List Tab */}`);

// Find start and end of List (workshopList)
const listStart = content.indexOf(`activeTab === 'workshopList' && (`);
let listEnd = content.indexOf(`{/* Modals */}`);

fs.writeFileSync('extracted_workshops.jsx', content.substring(calStart, calEnd) + '\n\n' + content.substring(listStart, listEnd));

// Extract Models (from Modals section onwards up to end)
const modalsStart = content.indexOf(`{/* Modals */}`);
const modalsEnd = content.indexOf(`export default function ContentPage`); // No, it's inside the function

fs.writeFileSync('extracted_modals.jsx', content.substring(modalsStart));

console.log("Extraction complete.");
