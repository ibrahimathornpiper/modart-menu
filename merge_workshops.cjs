const fs = require('fs');

const tempContent = fs.readFileSync('.temp_content.tsx', 'utf8');
const originalDefinitions = fs.readFileSync('app/routes/admin/workshop-definitions.tsx', 'utf8');

// 1. Extract states from workshop-definitions.tsx
const startStateDef = originalDefinitions.indexOf('const [definitions, setDefinitions] = useState<any[]>([]);');
const endStateDef = originalDefinitions.indexOf('useEffect(() => {', startStateDef);
const defStates = originalDefinitions.substring(startStateDef, endStateDef);

// 2. Extract handlers from workshop-definitions.tsx
const startHandlersDef = originalDefinitions.indexOf('const resetForm = () => {');
const endHandlersDef = originalDefinitions.indexOf('if (loading) {', startHandlersDef);
const defHandlers = originalDefinitions.substring(startHandlersDef, endHandlersDef).replace(/loadData\(\);/g, 'loadDefinitionsData();');

// 3. Extract UI block from workshop-definitions.tsx
const startUIDef = originalDefinitions.indexOf('<div className="space-y-6">', endHandlersDef);
const endUIDef = originalDefinitions.indexOf('            {/* Modals */}');
const defUI = originalDefinitions.substring(startUIDef, endUIDef);

// 4. Extract Modals from workshop-definitions.tsx
const startModalsDef = originalDefinitions.indexOf('{/* Add/Edit Package Modal */}');
const endModalsDef = originalDefinitions.lastIndexOf('</div>\n        </div>\n    );\n}');
const defModals = originalDefinitions.substring(startModalsDef, endModalsDef);

// 5. Now, we modify .temp_content.tsx to become our new master file.
let newMaster = tempContent.replace('export default function ContentPage() {', 'export default function WorkshopTrackingCenterPage() {\n    const [activeTab, setActiveTab] = useState<"workshops" | "workshopList" | "packages">("workshops");');

// We don't need ContentPage's activeTab ('menu' | 'workshops' | 'workshopList' | 'urunler') line.
newMaster = newMaster.replace("const [activeTab, setActiveTab] = useState<'menu' | 'workshops' | 'workshopList' | 'urunler'>('menu');", '');

// Strip menu/product UI blocks
const startTabs = newMaster.indexOf('{/* Tabs */}');
const endTabs = newMaster.indexOf('{(activeTab === \'menu\' || activeTab === \'urunler\') && (');
const newTabs = `
            {/* Tabs */}
            <div className="border-b border-gray-200">
                <div className="flex gap-6">
                    <button
                        onClick={() => setActiveTab('workshops')}
                        className={\`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 \${activeTab === 'workshops'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }\`}
                    >
                        <HiOutlineCalendarDays className="w-4 h-4" />
                        Atölye Takvimi
                    </button>
                    <button
                        onClick={() => setActiveTab('workshopList')}
                        className={\`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 \${activeTab === 'workshopList'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }\`}
                    >
                        <HiOutlineListBullet className="w-4 h-4" />
                        Atölye Takip Listesi
                    </button>
                    <button
                        onClick={() => setActiveTab('packages')}
                        className={\`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 \${activeTab === 'packages'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }\`}
                    >
                        <HiOutlineCube className="w-4 h-4" />
                        Atölye Paket Yönetimi
                    </button>
                </div>
            </div>
`;
newMaster = newMaster.substring(0, startTabs) + newTabs + newMaster.substring(endTabs);

// Remove the `{(activeTab === 'menu' || activeTab === 'urunler') && (` block entirely.
const startMenuBlock = newMaster.indexOf('{(activeTab === \'menu\' || activeTab === \'urunler\') && (');
// The menu block ends where `activeTab === 'workshops' && (` begins (without the `}` of previous block).
const expectedEndMenuBlock = newMaster.indexOf('activeTab === \'workshops\' && (');
// we just need to backtrack a little to encompass the closing brace of the JSX expression for menu
const sliceEnd = newMaster.lastIndexOf('}', expectedEndMenuBlock) + 1; // get the closing brace of `{(activeTab === 'menu' ...`

newMaster = newMaster.substring(0, startMenuBlock) + newMaster.substring(sliceEnd);

// Insert the Package Management (definitions) UI
const startWorkshopListEnd = newMaster.indexOf('{/* Workshop Tracking List Tab */}');
// find the end of that tab.
const startModals = newMaster.indexOf('{/* Modals */}');
const packageUIJSX = `
            {activeTab === 'packages' && (
                ${defUI}
            )}
`;
newMaster = newMaster.substring(0, startModals) + packageUIJSX + '\n' + newMaster.substring(startModals);

// Insert Definition States and Handlers
const startHandlers = newMaster.indexOf('const loadData = async () => {');
// Create a separate loadData for definitions to avoid interfering with old one
const newStatesAndHandlers = `
    // --- Package Management States ---
    ${defStates}
    
    // --- Package Management Handlers ---
    const loadDefinitionsData = async () => {
        try {
            const data = await workshopDefinitionsAPI.getAll();
            setDefinitions(data);
        } catch (error) {
            console.error('Failed to load definitions:', error);
            showToast('Veriler yüklenemedi', 'error');
        }
    };
    ${defHandlers}
    
    // --- Existing Calendar/List Handlers ---
`;
newMaster = newMaster.substring(0, startHandlers) + newStatesAndHandlers + newMaster.substring(startHandlers);

// Insert Definition Modals
const modalEndLocation = newMaster.lastIndexOf('</div>');
newMaster = newMaster.substring(0, modalEndLocation) + '\n' + defModals + '\n' + newMaster.substring(modalEndLocation);

fs.writeFileSync('app/routes/admin/workshop-definitions.tsx', newMaster);
console.log('Merge complete.');
