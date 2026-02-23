const fs = require('fs');

const tempContentArr = fs.readFileSync('.temp_content.tsx', 'utf8').split('\n');
const originalDefArr = fs.readFileSync('original_workshop_definitions.tsx.bak', 'utf8').split('\n');

function getRange(arr, startLine, endLine) {
    return arr.slice(startLine - 1, endLine).join('\n');
}

// 1. Package Logic (from originalDefArr)
// Adjusting lines based on my view_file output
const packageStates = getRange(originalDefArr, 29, 42);
const packageFunctions =
    getRange(originalDefArr, 49, 67) + '\n' + // resetForm
    getRange(originalDefArr, 85, 111) + '\n' + // handleOpenModal
    getRange(originalDefArr, 113, 124) + '\n' + // handleScheduleChange
    getRange(originalDefArr, 126, 179) + '\n' + // handleSubmit
    getRange(originalDefArr, 181, 191) + '\n' + // handleDelete
    getRange(originalDefArr, 194, 199); // formatSchedules

let packageUI = getRange(originalDefArr, 219, 266);
let packageModal = getRange(originalDefArr, 269, 391);

// Fix WEEKDAYS -> PACKAGE_WEEKDAYS in package logic
const fixPkg = (s) => s.replace(/WEEKDAYS/g, 'PACKAGE_WEEKDAYS').replace(/loadData\(\)/g, 'loadDefinitionsData()');

const fixedPackageFunctions = fixPkg(packageFunctions);
const fixedPackageUI = fixPkg(packageUI);
const fixedPackageModal = fixPkg(packageModal);

// 2. Calendar & List Logic (from tempContentArr)
// Using precise line numbers found earlier
const calendarStates = getRange(tempContentArr, 54, 144); // Simplified: grab all states from start of ContentPage
// Wait, line 54 is activeTab in tempContent. Let's be more precise.
// Let's grab states from 54 to 144 in tempContentArr.
// Handlers from 146 to 910 approx.

// Actually, I'll use grep-found lines for states/handlers in tempContent.
const workshopStates = getRange(tempContentArr, 70, 144); // workshops, customers, stocks, definitions
const calendarStatesSpecific = getRange(tempContentArr, 76, 88); // currentDate, etc.
const workshopListStatesSpecific = getRange(tempContentArr, 90, 144); // workshopSearchQuery, filters, etc.

const workshopHandlers = getRange(tempContentArr, 146, 910); // changeMonth, getDaysInMonth, handleDateClick, handleEditWorkshop, etc.

const calendarUI = getRange(tempContentArr, 1096, 1207);
const workshopListUI = getRange(tempContentArr, 1211, 1826);

const attendanceModal = getRange(tempContentArr, 2200, 2886);
const registerModal = getRange(tempContentArr, 2890, 2970);
const frozenModal = getRange(tempContentArr, 2973, 3048);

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

    // --- Workshop Tracking States ---
    ${workshopStates}
    ${calendarStatesSpecific}
    ${workshopListStatesSpecific}
    
    // --- Package Management States ---
    ${packageStates}
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        price: '',
        image: '',
        type: 'monthly',
        schedules: {} as Record<number, { selected: boolean, time: string, endTime: string }>
    });

    // --- Package Handlers ---
    const loadDefinitionsData = async () => {
        try {
            const data = await workshopDefinitionsAPI.getAll();
            setDefinitions(data);
        } catch (error) {
            console.error('Failed to load definitions:', error);
            showToast('Veriler yüklenemedi', 'error');
        } finally {
            setLoading(false);
        }
    };
    ${fixedPackageFunctions}

    // --- Workshop Tracking Handlers ---
    ${workshopHandlers}

    // Unified Load Data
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

    const getStockStatus = (item: any) => {
        if (!item.stockId) return 'active';
        const stock = stocks.find(s => s.id === item.stockId);
        if (!stock) return 'active';
        return stock.stock > 0 ? 'active' : 'out_of_stock';
    };

    if (loading) return <div className="p-8 text-center text-gray-400 animate-pulse font-bold">Yükleniyor...</div>;

    return (
        <div className="space-y-6 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-black text-gray-900 tracking-tight">ATÖLYE TAKİP MERKEZİ</h2>
                    <p className="text-gray-500 font-medium italic">Takvimi, katılımları ve paketleri tek noktadan yönetin</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-100 flex gap-8 overflow-x-auto no-scrollbar scroll-smooth">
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
                        <tab.icon className={\`w-5 h-5 \${activeTab === tab.id ? 'text-brand-primaryScale' : 'text-gray-300 group-hover:text-gray-400'}\`} />
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="transition-all duration-300">
                {activeTab === 'workshops' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        ${calendarUI}
                    </div>
                )}

                {activeTab === 'workshopList' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        ${workshopListUI}
                    </div>
                )}

                {activeTab === 'packages' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <div className="flex justify-end mb-4">
                             <button
                                onClick={() => handleOpenModal()}
                                className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-xl font-bold hover:bg-brand-primary/90 transition-all shadow-lg shadow-brand-primary/20 hover:scale-105 active:scale-95"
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
            </div>

            {/* Modals */}
            {isWorkshopModalOpen && (
                ${attendanceModal}
            )}
            
            {isRegisterDefinitionModalOpen && selectedDefinitionForRegistration && (
                ${registerModal}
            )}

            {isAddFrozenModalOpen && (
                ${frozenModal}
            )}
            
            ${fixedPackageModal}
        </div>
    );
}
`;

fs.writeFileSync('app/routes/admin/workshop-definitions.tsx', finalCode);
console.log('Merge complete v7.');
