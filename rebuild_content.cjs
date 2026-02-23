const fs = require('fs');

const path = './app/routes/admin/content.tsx';
let code = fs.readFileSync(path, 'utf8');

// 1. Inject Prioritized Products state
if (!code.includes('const [prioritizedProducts, setPrioritizedProducts]')) {
    code = code.replace(
        'const [menuItems, setMenuItems] = useState<any[]>([]);',
        `const [menuItems, setMenuItems] = useState<any[]>([]);\n    const [prioritizedProducts, setPrioritizedProducts] = useState<any[]>([]);`
    );
}

// 2. Inject API call in loadData
if (!code.includes('const sortedResp = await productsAPI.getPosSorted()')) {
    code = code.replace(
        'setWorkshopDefinitions(results[3]);',
        `setWorkshopDefinitions(results[3]);\n            try {\n                const sortedResp = await productsAPI.getPosSorted();\n                setPrioritizedProducts(sortedResp.prioritized || []);\n            } catch(e) { console.error(e) }`
    );
}

// 3. Remove old tabs state and logic
const renderStartRegex = /return\s*\(\s*<div className="space-y-6">/;
const renderMatch = code.match(renderStartRegex);
const modalIndex = code.indexOf('{/* Add Item Modal */}');

if (!renderMatch || modalIndex === -1) {
    console.error("Markers not found! renderMatch:", !!renderMatch, "modalIndex:", modalIndex);
    process.exit(1);
}

const startIndex = renderMatch.index;

const newLayout = fs.readFileSync('new_layout.jsx', 'utf8');

// replace from startIndex to modalIndex with the newLayout
const finalCode = code.substring(0, startIndex) + '\\n' + newLayout + '\\n            ' + code.substring(modalIndex);

fs.writeFileSync(path, finalCode, 'utf8');
console.log("Successfully rebuilt content.tsx");
