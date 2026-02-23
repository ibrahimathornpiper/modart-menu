const fs = require('fs');

const tempContent = fs.readFileSync('.temp_content.tsx', 'utf8');
const originalDefinitions = fs.readFileSync('original_workshop_definitions.tsx.bak', 'utf8');

function extractBetween(str, startMarker, endMarker) {
    const start = str.indexOf(startMarker);
    if (start === -1) return '';
    const end = str.indexOf(endMarker, start + startMarker.length);
    if (end === -1) return str.substring(start);
    return str.substring(start, end);
}

// 1. Package Logic
const packageStates = extractBetween(originalDefinitions, 'const [definitions, setDefinitions]', 'useEffect(() => {');
let packageHandlers = extractBetween(originalDefinitions, 'const resetForm = () => {', 'if (loading) {');
packageHandlers = packageHandlers.replace(/WEEKDAYS/g, 'PACKAGE_WEEKDAYS');
packageHandlers = packageHandlers.replace(/loadData\(\)/g, 'loadDefinitionsData()');

let packageUI = extractBetween(originalDefinitions, '<div className="space-y-6">', '{/* Modals */}');
packageUI = packageUI.replace(/WEEKDAYS/g, 'PACKAGE_WEEKDAYS');
packageUI = packageUI.replace(/loadData\(\)/g, 'loadDefinitionsData()');

const packageModals = extractBetween(originalDefinitions, '{/* Add/Edit Package Modal */}', '                </div>\n            </div>\n        </div>\n    );\n}');

// 2. Calendar & List Logic (from tempContent)
// We need to be careful not to grab Menu/Product stuff.
// We'll extract only the workshop-related states and handlers.
// I'll look for markers I added or that are unique.
const calendarStates = extractBetween(tempContent, "const [currentDate, setCurrentDate]", "// Helper to check stock status");
const workshopListStates = extractBetween(tempContent, "const [workshopSearchQuery, setWorkshopSearchQuery]", "const [isAddModalOpen");

// The layout and tabs
const calendarUI = extractBetween(tempContent, "activeTab === 'workshops' && (", "{/* Workshop Tracking List Tab */}");
const workshopListUI = extractBetween(tempContent, "{/* Workshop Tracking List Tab */}", "{/* Modals */}");

const workshopModals = extractBetween(tempContent, "{/* Workshop Select/Attendance Modal */}", "{/* Add Item Modal */}");

// 3. Assemble
const finalCode = `
import React, { useState, useEffect, useMemo } from 'react';
import {
    HiOutlineMagnifyingGlass,
    HiOutlinePlus,
    HiOutlineArrowUpTray,
    HiOutlinePencilSquare,
    HiOutlineTrash,
    HiOutlineChevronLeft,
    HiOutlineChevronRight,
    HiOutlineXMark,
    HiOutlinePhoto,
    HiOutlineInformationCircle,
    HiOutlineUser,
    HiOutlineExclamationTriangle,
    HiOutlineCalendarDays,
    HiOutlineListBullet,
    HiOutlineFunnel,
    HiOutlineCheck,
    HiOutlineXCircle,
    HiOutlinePhone,
    HiOutlineEnvelope,
    HiOutlineStar,
    HiOutlineReceiptRefund,
    HiOutlineUserGroup,
    HiOutlinePresentationChartLine,
    HiOutlineBanknotes,
    HiOutlineClock,
    HiOutlineUserPlus,
    HiOutlinePause,
    HiOutlineChevronDown,
    HiOutlineChevronUp
} from "react-icons/hi2";
import { 
    productsAPI,
    workshopsAPI, 
    customersAPI, 
    stocksAPI, 
    categoriesAPI,
    workshopDefinitionsAPI,
    type Workshop,
    type Product,
    type Customer,
    type Category,
    type Stock
} from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const WEEKDAY_MAP: Record<string, number> = {
    'Pzt': 1, 'Sal': 2, 'Çar': 3, 'Per': 4, 'Cum': 5, 'Cmt': 6, 'Paz': 7
};

const PACKAGE_WEEKDAYS = [
    { id: 1, label: 'Pazartesi' },
    { id: 2, label: 'Salı' },
    { id: 3, label: 'Çarşamba' },
    { id: 4, label: 'Perşembe' },
    { id: 5, label: 'Cuma' },
    { id: 6, label: 'Cumartesi' },
    { id: 7, label: 'Pazar' }
];

export default function WorkshopTrackingCenterPage() {
    const [activeTab, setActiveTab] = useState<"workshops" | "workshopList" | "packages">("workshops");
    const { showToast } = useToast();
    const { showConfirm, showAlert } = useConfirm();

    // --- Package Management States ---
    ${packageStates}
    
    // --- Calendar & List States ---
    ${calendarStates}
    ${workshopListStates}

    // --- Package Handlers ---
    const loadDefinitionsData = async () => {
        try {
            const data = await workshopDefinitionsAPI.getAll();
            setDefinitions(data);
        } catch (error) {
            console.error('Failed to load definitions:', error);
            showToast('Veriler yüklenemedi', 'error');
        }
    };
    ${packageHandlers}

    // --- Calendar & List Handlers ---
    const loadData = async () => {
        try {
            const [wData, cData, sData, defData] = await Promise.all([
                workshopsAPI.getAll(),
                customersAPI.getAll(),
                stocksAPI.getAll(),
                workshopDefinitionsAPI.getAll()
            ]);
            setWorkshops(wData.map(w => ({ ...w, date: new Date(w.date) })));
            setCustomers(cData);
            setStocks(sData);
            setDefinitions(defData);
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        loadData();
        loadDefinitionsData();
    }, []);

    // Helper functions (extracted from tempContent)
    const getStockStatus = (item: any) => {
        if (!item.stockId) return 'active';
        const stock = stocks.find(s => s.id === item.stockId);
        if (!stock) return 'active';
        return stock.stock > 0 ? 'active' : 'out_of_stock';
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">ATÖLYE TAKİP MERKEZİ</h2>
                    <p className="text-gray-500 text-sm">Atölye takvimini, katılımları ve paketleri yönetin</p>
                </div>
            </div>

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
                        Takvim
                    </button>
                    <button
                        onClick={() => setActiveTab('workshopList')}
                        className={\`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 \${activeTab === 'workshopList'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }\`}
                    >
                        <HiOutlineListBullet className="w-4 h-4" />
                        Takip Listesi
                    </button>
                    <button
                        onClick={() => setActiveTab('packages')}
                        className={\`py-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 \${activeTab === 'packages'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }\`}
                    >
                        <HiOutlinePresentationChartLine className="w-4 h-4" />
                        Paket Yönetimi
                    </button>
                </div>
            </div>

            {activeTab === 'workshops' && (
                ${calendarUI}
            )}

            {activeTab === 'workshopList' && (
                ${workshopListUI}
            )}

            {activeTab === 'packages' && (
                ${packageUI}
            )}

            {/* Modals */}
            ${workshopModals}
            ${packageModals}

        </div>
    );
}
`;

fs.writeFileSync('app/routes/admin/workshop-definitions.tsx', finalCode);
console.log('Merge complete v5.');
