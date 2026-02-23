const fs = require('fs');

const tempContentArr = fs.readFileSync('.temp_content.tsx', 'utf8').split('\n');
const originalDefinitions = fs.readFileSync('original_workshop_definitions.tsx.bak', 'utf8');

function extractBetweenLines(arr, startMatch, endMatch) {
    let start = -1;
    for (let i = 0; i < arr.length; i++) {
        if (arr[i].includes(startMatch)) {
            start = i;
            break;
        }
    }
    if (start === -1) return '';
    let end = -1;
    for (let i = start + 1; i < arr.length; i++) {
        if (arr[i].includes(endMatch)) {
            end = i;
            break;
        }
    }
    return arr.slice(start, end).join('\n');
}

function extractBetweenStr(str, startMarker, endMarker) {
    const start = str.indexOf(startMarker);
    if (start === -1) return '';
    const end = str.indexOf(endMarker, start + startMarker.length);
    if (end === -1) return str.substring(start);
    return str.substring(start, end);
}

// 1. Package Logic (from originalDefinitions)
const packageStates = extractBetweenStr(originalDefinitions, 'const [definitions, setDefinitions]', 'useEffect(() => {');
let packageHandlers = extractBetweenStr(originalDefinitions, 'const resetForm = () => {', 'if (loading) {');
packageHandlers = packageHandlers.replace(/WEEKDAYS/g, 'PACKAGE_WEEKDAYS');
packageHandlers = packageHandlers.replace(/loadData\(\)/g, 'loadDefinitionsData()');

let packageUIContent = extractBetweenStr(originalDefinitions, '<div className="space-y-6">', '{/* Modals */}');
packageUIContent = packageUIContent.replace(/WEEKDAYS/g, 'PACKAGE_WEEKDAYS');
packageUIContent = packageUIContent.replace(/loadData\(\)/g, 'loadDefinitionsData()');

const packageModals = extractBetweenStr(originalDefinitions, '{/* Add/Edit Package Modal */}', '                </div>\n            </div>\n        </div>\n    );\n}');

// 2. Calendar & List Logic (from tempContent)
const calendarStates = extractBetweenLines(tempContentArr, "const [currentDate, setCurrentDate]", "const [newItem, setNewItem]");
const calendarHandlers = extractBetweenLines(tempContentArr, "const { showToast } = useToast();", "const handleAddItem");

const calendarUI = extractBetweenLines(tempContentArr, "activeTab === 'workshops' && (", "{/* Workshop Tracking List Tab */}");
const workshopListUI = extractBetweenLines(tempContentArr, "{/* Workshop Tracking List Tab */}", "{/* Add Item Modal */}");

const attendanceModal = extractBetweenLines(tempContentArr, "isWorkshopModalOpen && (", "{/* Register Definition Modal */}");
const registerModal = extractBetweenLines(tempContentArr, "isRegisterDefinitionModalOpen", "{/* Add Frozen Modal */}");
const frozenModal = extractBetweenLines(tempContentArr, "isAddFrozenModalOpen", "{/* Add Item Modal */}");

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
    workshopsAPI, 
    customersAPI, 
    stocksAPI, 
    workshopDefinitionsAPI,
    type Workshop,
    type Customer,
    type Stock,
    type Category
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
    ${calendarHandlers}

    // Additional Handlers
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

    if (loading) return <div className="p-8 text-center text-gray-400 animate-pulse">Veriler yükleniyor...</div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 tracking-tight">ATÖLYE TAKİP MERKEZİ</h2>
                    <p className="text-gray-500 text-sm">Takvimi, katılımları ve paketleri tek noktadan yönetin</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-100">
                <div className="flex gap-6 overflow-x-auto no-scrollbar">
                    <button
                        onClick={() => setActiveTab('workshops')}
                        className={\`py-4 text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap \${activeTab === 'workshops'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-400 hover:text-gray-600'
                            }\`}
                    >
                        <HiOutlineCalendarDays className="w-5 h-5" />
                        Atölye Takvimi
                    </button>
                    <button
                        onClick={() => setActiveTab('workshopList')}
                        className={\`py-4 text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap \${activeTab === 'workshopList'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-400 hover:text-gray-600'
                            }\`}
                    >
                        <HiOutlineListBullet className="w-5 h-5" />
                        Takip Listesi
                    </button>
                    <button
                        onClick={() => setActiveTab('packages')}
                        className={\`py-4 text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap \${activeTab === 'packages'
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-400 hover:text-gray-600'
                            }\`}
                    >
                        <HiOutlinePresentationChartLine className="w-5 h-5" />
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
                ${packageUIContent}
            )}

            {/* Modals */}
            {${attendanceModal}}
            {${registerModal}}
            {${frozenModal}}
            
            ${packageModals}

        </div>
    );
}
`;

fs.writeFileSync('app/routes/admin/workshop-definitions.tsx', finalCode);
console.log('Merge complete v6.');
