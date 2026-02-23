const fs = require('fs');

const tempContentArr = fs.readFileSync('.temp_content.tsx', 'utf8').split('\n');
const originalDefArr = fs.readFileSync('original_workshop_definitions.tsx.bak', 'utf8').split('\n');

function getRange(arr, startLine, endLine) {
    return arr.slice(startLine - 1, endLine).join('\n');
}

// 1. Package Logic (from originalDefArr)
const packageStates = getRange(originalDefArr, 30, 42); // definitions, isModalOpen, editingId, formData
const packageFunctions =
    getRange(originalDefArr, 49, 67) + '\n' + // resetForm
    getRange(originalDefArr, 85, 111) + '\n' + // handleOpenModal
    getRange(originalDefArr, 113, 124) + '\n' + // handleScheduleChange
    getRange(originalDefArr, 126, 179) + '\n' + // handleSubmit
    getRange(originalDefArr, 181, 191) + '\n' + // handleDelete
    getRange(originalDefArr, 194, 199); // formatSchedules

let packageUIContentRaw = getRange(originalDefArr, 220, 265);
let packageModalRaw = getRange(originalDefArr, 269, 391);

const packageModalBody = packageModalRaw.includes('isModalOpen && (')
    ? packageModalRaw.substring(packageModalRaw.indexOf('(') + 1, packageModalRaw.lastIndexOf(')'))
    : packageModalRaw;

// 2. Calendar & List Logic (from tempContentArr)
// Fixed start line to 144 to include the function head and try block
const workshopStates = "const [workshops, setWorkshops] = useState<any[]>([]);\nconst [customers, setCustomers] = useState<any[]>([]);\nconst [stocks, setStocks] = useState<any[]>([]);";
const calendarStatesSpecific = getRange(tempContentArr, 76, 88);
const workshopListStatesSpecific = getRange(tempContentArr, 90, 131);

let workshopHandlers = getRange(tempContentArr, 144, 869);
// Strip out product/category setters from workshopHandlers if they exist
workshopHandlers = workshopHandlers.replace(/setMenuItems\(.*?\);/g, '');
workshopHandlers = workshopHandlers.replace(/setCategories\(.*?\);/g, '');
workshopHandlers = workshopHandlers.replace(/setLowStockItems\(.*?\);/g, '');
workshopHandlers = workshopHandlers.replace(/setWorkshopDefinitions\(.*?\);/g, '');

const calendarUIBody = getRange(tempContentArr, 1097, 1206);
const workshopListUIBody = getRange(tempContentArr, 1212, 1823);

const attendanceModalBody = getRange(tempContentArr, 2201, 2884);
const registerModalBody = getRange(tempContentArr, 2891, 2968);
const frozenModalBody = getRange(tempContentArr, 2974, 3046);

// Fix WEEKDAYS -> PACKAGE_WEEKDAYS in package logic
const fixPkg = (s) => s.replace(/WEEKDAYS/g, 'PACKAGE_WEEKDAYS').replace(/loadData\(\)/g, 'loadDefinitionsData()');

const fixedPackageFunctions = fixPkg(packageFunctions);
const fixedPackageUI = fixPkg(packageUIContentRaw);
const fixedPackageModal = fixPkg(packageModalBody);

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
    HiOutlineChevronUp,
    HiOutlineCube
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
    const [loading, setLoading] = useState(true);
    const [definitions, setDefinitions] = useState<any[]>([]);

    // --- Workshop Tracking States ---
    ${workshopStates}
    ${calendarStatesSpecific}
    ${workshopListStatesSpecific}
    
    // --- Package Management States ---
    ${packageStates}
    // Rename/ensure Package-specific definitions state doesn't conflict
    // But we already have 'definitions' from workshops too. 
    // Usually 'definitions' in Definitions file is for the 'Aylık Paket Tanımları'.
    // In workshop tracking center, we also need available definitions to select from when creating a new workshop seans.
    // I'll keep one 'definitions' state for both.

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
    ${fixedPackageFunctions}

    // --- Workshop Tracking Handlers ---
    ${workshopHandlers}

    // Unified Data Loader (Custom addition to bridge the two parts)
    const loadAllWorkshopTrackingData = async () => {
        try {
            setLoading(true);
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
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAllWorkshopTrackingData();
    }, []);

    const getStockStatus = (item: any) => {
        if (!item.stockId) return 'active';
        const stock = stocks.find(s => s.id === item.stockId);
        if (!stock) return 'active';
        return stock.stock > 0 ? 'active' : 'out_of_stock';
    };

    if (loading) return <div className="p-12 text-center text-gray-400 animate-pulse font-black text-xl">VERİLER YÜKLENİYOR...</div>;

    const today = new Date();

    return (
        <div className="space-y-6 pb-20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-black text-gray-900 tracking-tight">ATÖLYE TAKİP MERKEZİ</h2>
                    <p className="text-gray-500 font-medium italic">Atölyeleri, katılımları ve paketleri yönetin</p>
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="border-b border-gray-100 flex gap-8 overflow-x-auto no-scrollbar">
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

            <div className="transition-all duration-300">
                {activeTab === 'workshops' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        ${calendarUIBody}
                    </div>
                )}

                {activeTab === 'workshopList' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        ${workshopListUIBody}
                    </div>
                )}

                {activeTab === 'packages' && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                        <div className="flex justify-end mb-4">
                             <button
                                onClick={() => handleOpenModal()}
                                className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-xl font-bold hover:bg-brand-primary/90 transition-all shadow-lg shadow-brand-primary/20"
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

            {/* Modals Section */}
            {isWorkshopModalOpen && (
                ${attendanceModalBody}
            )}
            
            {isRegisterDefinitionModalOpen && selectedDefinitionForRegistration && (
                ${registerModalBody}
            )}

            {isAddFrozenModalOpen && (
                ${frozenModalBody}
            )}
            
            {isModalOpen && (
                ${fixedPackageModal}
            )}
        </div>
    );
}
`;

fs.writeFileSync('app/routes/admin/workshop-definitions.tsx', finalCode);
console.log('Merge complete v10.');
