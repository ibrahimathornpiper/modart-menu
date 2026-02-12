
import React, { useRef, useState } from 'react';
import { HiPrinter, HiCheck } from 'react-icons/hi2';

const QRCard = ({ number, label, isSelected, onToggle, selectedTablesSize }: {
    number: number,
    label: string,
    isSelected: boolean,
    onToggle: () => void,
    selectedTablesSize: number
}) => {
    const url = `https://menu.hornpiper.com/?tableId=${number}`;
    const displayNumber = number > 100 ? number - 100 : number;
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}&ecc=H`;

    // Hide in print if not selected (and there are selections)
    const shouldHideInPrint = selectedTablesSize > 0 && !isSelected;

    return (
        <div
            className={`relative flex flex-col items-center justify-center p-6 border-2 rounded-xl cursor-pointer transition-all
                ${isSelected ? 'border-brand-primary bg-brand-primary/5' : 'border-dashed border-gray-300'}
                ${shouldHideInPrint ? 'print:hidden' : 'print:border-black print:break-inside-avoid'}
            `}
            onClick={onToggle}
        >
            <div className="absolute top-3 right-3 print:hidden">
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all
                    ${isSelected ? 'bg-brand-primary border-brand-primary text-white' : 'border-gray-300 bg-white shadow-sm'}
                `}>
                    {isSelected && <HiCheck className="w-4 h-4" />}
                </div>
            </div>
            <h3 className="text-xl font-bold mb-4 text-gray-800 uppercase tracking-wider">{label} {displayNumber}</h3>
            <div className="bg-white p-4 rounded-lg shadow-sm">
                <img src={qrImageUrl} alt={`QR Code for ${label} ${displayNumber}`} width={200} height={200} />
            </div>
            <p className="mt-4 text-xs font-mono text-gray-500">{url}</p>
            <div className="mt-2 text-sm font-bold bg-gray-100 px-3 py-1 rounded-full print:bg-transparent print:border print:border-black">
                Masa No: {number}
            </div>
        </div>
    );
};

export default function QRPage() {
    const printRef = useRef<HTMLDivElement>(null);
    const [selectedTables, setSelectedTables] = useState<Set<number>>(new Set());

    const handlePrint = () => {
        window.print();
    };

    const toggleTable = (num: number) => {
        setSelectedTables(prev => {
            const newSet = new Set(prev);
            if (newSet.has(num)) {
                newSet.delete(num);
            } else {
                newSet.add(num);
            }
            return newSet;
        });
    };

    const selectAll = (tables: number[]) => {
        setSelectedTables(prev => {
            const newSet = new Set(prev);
            tables.forEach(t => newSet.add(t));
            return newSet;
        });
    };

    const deselectAll = () => {
        setSelectedTables(new Set());
    };

    const restaurantTables = Array.from({ length: 10 }, (_, i) => i + 1);
    const workshopTables = Array.from({ length: 10 }, (_, i) => i + 101);

    return (
        <div className="p-8 max-w-7xl mx-auto min-h-screen bg-white">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 print:hidden gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Masa QR Kodları</h1>
                    <p className="text-gray-500 mt-2">Yazdırmak istediğiniz masaları seçin.</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                    <button
                        onClick={() => selectAll([...restaurantTables, ...workshopTables])}
                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors text-sm"
                    >
                        Tümünü Seç
                    </button>
                    <button
                        onClick={deselectAll}
                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors text-sm"
                    >
                        Seçimi Temizle
                    </button>
                    <button
                        onClick={handlePrint}
                        disabled={selectedTables.size === 0}
                        className={`flex items-center gap-2 px-6 py-2 rounded-xl font-bold transition-colors shadow-lg text-sm
                            ${selectedTables.size > 0
                                ? 'bg-brand-primary text-white hover:bg-opacity-90'
                                : 'bg-gray-300 text-gray-500 cursor-not-allowed'}
                        `}
                    >
                        <HiPrinter className="w-5 h-5" />
                        Seçilenleri Yazdır ({selectedTables.size})
                    </button>
                </div>
            </div>

            <div ref={printRef} className="space-y-12">

                {/* Restaurant Tables */}
                <div>
                    <div className="flex justify-between items-center mb-6 border-b pb-2">
                        <h2 className="text-2xl font-bold text-gray-800 print:text-black">Restoran Masaları (1-10)</h2>
                        <button
                            onClick={() => selectAll(restaurantTables)}
                            className="text-sm text-brand-primary font-medium hover:underline print:hidden"
                        >
                            Tümünü Seç
                        </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 print:grid-cols-2 print:gap-8">
                        {restaurantTables.map(num => (
                            <QRCard
                                key={num}
                                number={num}
                                label="MASA"
                                isSelected={selectedTables.has(num)}
                                onToggle={() => toggleTable(num)}
                                selectedTablesSize={selectedTables.size}
                            />
                        ))}
                    </div>
                </div>

                {/* Workshop Tables */}
                <div className="page-break-before-always print:break-before-page">
                    <div className="flex justify-between items-center mb-6 border-b pb-2 pt-8 print:pt-4">
                        <h2 className="text-2xl font-bold text-gray-800 print:text-black">Workshop Masaları</h2>
                        <button
                            onClick={() => selectAll(workshopTables)}
                            className="text-sm text-brand-primary font-medium hover:underline print:hidden"
                        >
                            Tümünü Seç
                        </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 print:grid-cols-2 print:gap-8">
                        {workshopTables.map(num => (
                            <QRCard
                                key={num}
                                number={num}
                                label="WORKSHOP"
                                isSelected={selectedTables.has(num)}
                                onToggle={() => toggleTable(num)}
                                selectedTablesSize={selectedTables.size}
                            />
                        ))}
                    </div>
                </div>
            </div>

            <style>
                {`
                    @media print {
                        @page { margin: 1cm; }
                        body { background: white; }
                        nav, header, footer, .sidebar { display: none !important; }
                    }
                `}
            </style>
        </div>
    );
}
