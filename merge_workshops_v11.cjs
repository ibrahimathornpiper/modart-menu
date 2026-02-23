const fs = require('fs');

const tempContentArr = fs.readFileSync('.temp_content.tsx', 'utf8').split('\n');
const originalDefArr = fs.readFileSync('original_workshop_definitions.tsx.bak', 'utf8').split('\n');

function getRange(arr, startLine, endLine) {
    return arr.slice(startLine - 1, endLine).join('\n');
}

// 1. Package Management
const packageStates = getRange(originalDefArr, 30, 42);
const packageHandlers =
    getRange(originalDefArr, 49, 67) + '\n' + // resetForm
    getRange(originalDefArr, 85, 111) + '\n' + // handleOpenModal
    getRange(originalDefArr, 113, 124) + '\n' + // handleScheduleChange
    getRange(originalDefArr, 126, 179) + '\n' + // handleSubmit
    getRange(originalDefArr, 181, 191) + '\n' + // handleDelete
    getRange(originalDefArr, 194, 199); // formatSchedules

let packageUIContent = getRange(originalDefArr, 220, 265);
let packageModalRaw = getRange(originalDefArr, 269, 391);
const packageModalContent = packageModalRaw.includes('isModalOpen && (')
    ? packageModalRaw.substring(packageModalRaw.indexOf('(') + 1, packageModalRaw.lastIndexOf(')'))
    : packageModalRaw;

// 2. Tracking & Calendar
const trackingStates =
    getRange(tempContentArr, 70, 72) + '\n' + // stocks, categories, lowStockItems
    getRange(tempContentArr, 75, 81) + '\n' + // currentDate to editingWorkshop
    getRange(tempContentArr, 84, 92) + '\n' + // isDefineWorkshopModalOpen to newDefinition
    getRange(tempContentArr, 94, 102) + '\n' + // scheduleSelection
    getRange(tempContentArr, 105, 122) + '\n' + // Registration, Lists, Participants
    getRange(tempContentArr, 125, 132); // Participant Management, Frozen

const trackingHandlers = getRange(tempContentArr, 135, 137) + '\n' + // useEffect for closeModal
    getRange(tempContentArr, 144, 869); // loadData to getStockStatus

const calendarUI = getRange(tempContentArr, 1097, 1206);
const listUI = getRange(tempContentArr, 1211, 1823);

const modalAttendance = getRange(tempContentArr, 2201, 2884);
const modalRegister = getRange(tempContentArr, 2891, 2968);
const modalFrozen = getRange(tempContentArr, 2974, 3046);

// 3. Cleanup & Fixes
const fixPackage = (s) => s.replace(/WEEKDAYS/g, 'PACKAGE_WEEKDAYS').replace(/loadData\(\)/g, 'loadDefinitionsData()');
const fixedPackageHandlers = fixPackage(packageHandlers);
const fixedPackageUI = fixPackage(packageUIContent);
const fixedPackageModal = fixPackage(packageModalContent);

// 4. Assemble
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
    HiOutlineChevronUp,
    HiOutlineCube
} from "react-icons/hi2";
import { 
    workshopsAPI, 
    customersAPI, 
    stocksAPI, 
    workshopDefinitionsAPI,
    productsAPI,
    categoriesAPI,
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
    const [loading, setLoading] = useState(true);

    // --- State: Generic & Products (Placeholder compatible with tracking) ---
    const [menuItems, setMenuItems] = useState<any[]>([]);
    const [lowStockItems, setLowStockItems] = useState<any[]>([]);
    const [definitions, setDefinitions] = useState<any[]>([]);

    // --- State: Workshop Tracking ---
    ${trackingStates}
    
    // --- State: Package Management ---
    ${packageStates}

    // --- Handlers: Packages ---
    const loadDefinitionsData = async () => {
        try {
            const data = await workshopDefinitionsAPI.getAll();
            setDefinitions(data);
        } catch (e) {
            console.error(e);
        }
    };
    ${fixedPackageHandlers}

    // --- Handlers: Tracking ---
    ${trackingHandlers}

    useEffect(() => {
        const init = async () => {
            await loadData(); // The tracking loadData
            await loadDefinitionsData();
            setLoading(false);
        };
        init();
    }, []);

    if (loading) return <div className="p-20 text-center font-black text-2xl text-brand-primary animate-pulse">YÜKLENİYOR...</div>;

    return (
        <div className="space-y-6 pb-20">
            <div>
                <h2 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
                    <HiOutlinePresentationChartLine className="w-8 h-8 text-brand-primary" />
                    ATÖLYE TAKİP MERKEZİ
                </h2>
                <p className="text-gray-500 font-medium italic">Atölyeleri, katılımları ve paketleri yönetin</p>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-100 flex gap-8 overflow-x-auto no-scrollbar bg-white/50 sticky top-0 z-10 backdrop-blur-sm -mx-6 px-6">
                {[
                    { id: 'workshops', label: 'Atölye Takvimi', icon: HiOutlineCalendarDays },
                    { id: 'workshopList', label: 'Takip Listesi', icon: HiOutlineListBullet },
                    { id: 'packages', label: 'Paket Yönetimi', icon: HiOutlinePresentationChartLine },
                ].map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={\`group py-4 text-sm font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap \${
                            activeTab === tab.id
                            ? 'border-brand-primary text-brand-primary'
                            : 'border-transparent text-gray-400 hover:text-gray-600'
                        }\`}
                    >
                        <tab.icon className={\`w-5 h-5 \${activeTab === tab.id ? 'text-brand-primary' : 'text-gray-300 group-hover:text-gray-400'}\`} />
                        {tab.label}
                    </button>
                ))}
            </div>

            <main>
                {activeTab === 'workshops' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        ${calendarUI}
                    </div>
                )}

                {activeTab === 'workshopList' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        ${listUI}
                    </div>
                )}

                {activeTab === 'packages' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <div className="flex justify-end mb-6">
                            <button
                                onClick={() => handleOpenModal()}
                                className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-xl font-bold hover:bg-brand-primary/90 transition-all shadow-lg hover:scale-[1.02] active:scale-[0.98]"
                            >
                                <HiOutlinePlus className="w-5 h-5" strokeWidth={3} />
                                Yeni Paket Tanımla
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            ${fixedPackageUI}
                        </div>
                    </div>
                )}
            </main>

            {/* Modals */}
            {isWorkshopModalOpen && (
                ${modalAttendance}
            )}
            
            {isRegisterDefinitionModalOpen && selectedDefinitionForRegistration && (
                ${modalRegister}
            )}

            {isAddFrozenModalOpen && (
                ${modalFrozen}
            )}
            
            {isModalOpen && (
                ${fixedPackageModal}
            )}
        </div>
    );
}
`;

fs.writeFileSync('app/routes/admin/workshop-definitions.tsx', finalCode);
console.log('Merge complete v11.');
