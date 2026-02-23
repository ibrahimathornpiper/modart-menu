
import React from 'react';
import { HiXMark, HiOutlineCalendar, HiOutlineClock, HiOutlineUserGroup, HiOutlineCurrencyDollar } from "react-icons/hi2";

interface WorkshopModalProps {
    workshop: {
        id: string;
        title: string;
        description: string;
        date: string;
        time: string;
        price: number;
        image?: string;
        capacity: number;
        filled: number;
        isExpired?: boolean;
        type?: string;
        sessions?: any[]; // Added for grouped packages
    } | null;
    isOpen: boolean;
    onClose: () => void;
    onReserve: () => void;
}

export function WorkshopModal({ workshop, isOpen, onClose, onReserve }: WorkshopModalProps) {
    if (!isOpen || !workshop) return null;

    const isFull = workshop.filled >= workshop.capacity;
    const progress = Math.min((workshop.filled / workshop.capacity) * 100, 100);
    const spotsLeft = workshop.capacity - workshop.filled;
    const isMonthly = workshop.type === 'monthly';

    const handleReserve = () => {
        onClose();
        onReserve();
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div
                className="absolute inset-0 bg-brand-primary/20 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            ></div>

            <div className="relative bg-white rounded-3xl overflow-hidden max-w-2xl w-full shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col md:flex-row max-h-[90vh] border border-brand-secondary">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 z-10 p-2 bg-white/50 hover:bg-white text-gray-800 rounded-full backdrop-blur-md transition-colors"
                >
                    <HiXMark className="w-6 h-6" />
                </button>

                {/* Image Section */}
                <div className="md:w-1/2 h-64 md:h-auto bg-brand-cream relative">
                    <img
                        src={workshop.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800'}
                        alt={workshop.title}
                        className="w-full h-full object-cover"
                    />

                    {/* Status Badge */}
                    <div className="absolute top-4 left-4">
                        {workshop.isExpired ? (
                            <span className="bg-gray-800 text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wide">
                                BİTTİ
                            </span>
                        ) : isFull ? (
                            <span className="bg-red-500 text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wide shadow-md">
                                Kontenjan Dolu
                            </span>
                        ) : (
                            <span className="bg-green-500 text-white text-xs font-bold px-3 py-1.5 rounded-full uppercase tracking-wide shadow-md">
                                Kayıt Açık
                            </span>
                        )}
                    </div>
                </div>

                {/* Content Section */}
                <div className="md:w-1/2 p-6 md:p-8 flex flex-col overflow-y-auto">
                    <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-4">
                        {workshop.title}
                    </h2>

                    {/* Date & Time Info */}
                    <div className="flex flex-wrap gap-4 mb-5">
                        <div className="flex items-center gap-2 text-gray-600">
                            <HiOutlineCalendar className="w-5 h-5 text-brand-primary" />
                            <span className="text-sm font-medium">{workshop.date}</span>
                        </div>
                        <div className="flex items-center gap-2 text-gray-600">
                            <HiOutlineClock className="w-5 h-5 text-brand-primary" />
                            <span className="text-sm font-medium">{workshop.time}</span>
                        </div>
                    </div>

                    {/* Description */}
                    <div className="flex-1 space-y-6 overflow-y-auto pr-2">
                        <p className="text-gray-600 leading-relaxed text-sm">
                            {workshop.description}
                        </p>

                        {isMonthly && workshop.sessions && workshop.sessions.length > 0 && (
                            <div className="bg-gray-50 rounded-2xl p-4 border border-brand-secondary/30">
                                <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                                    <HiOutlineCalendar className="w-4 h-4 text-brand-primary" />
                                    Paket Seansları ({workshop.sessions.length} Ders)
                                </h4>
                                <div className="space-y-2">
                                    {workshop.sessions.map((session, idx) => (
                                        <div key={session.id} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-gray-100 text-xs shadow-sm">
                                            <div className="flex items-center gap-2">
                                                <span className="w-5 h-5 flex items-center justify-center bg-brand-primary/10 text-brand-primary rounded-full font-bold">
                                                    {idx + 1}
                                                </span>
                                                <span className="font-semibold text-gray-700">
                                                    {new Date(session.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}
                                                </span>
                                            </div>
                                            <span className="text-gray-500 font-medium">{session.time}</span>
                                        </div>
                                    ))}
                                </div>
                                <p className="text-[10px] text-gray-400 mt-3 italic">
                                    * Aylık paket kaydı tüm seansları kapsamaktadır.
                                </p>
                            </div>
                        )}
                    </div>



                    {/* Footer / Action */}
                    <div className="mt-auto pt-4 border-t border-brand-secondary">
                        <div className="flex items-center justify-between mb-4">
                            {!isMonthly && (
                                <div className="flex items-center gap-2">
                                    <HiOutlineCurrencyDollar className="w-6 h-6 text-brand-primary" />
                                    <span className="text-2xl font-bold text-brand-primary">₺{workshop.price}</span>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={handleReserve}
                            disabled={workshop.isExpired || isFull}
                            className={`
                                w-full px-6 py-3.5 rounded-xl font-medium transition-all flex items-center justify-center gap-2
                                ${workshop.isExpired
                                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                    : isFull
                                        ? 'bg-red-50 text-red-500 cursor-not-allowed opacity-80'
                                        : 'bg-brand-primary text-white shadow-lg shadow-brand-primary/20 hover:bg-brand-primary/90 hover:shadow-brand-primary/40 active:scale-95'
                                }
                            `}
                        >
                            {workshop.isExpired ? 'Geçmiş Etkinlik' : isFull ? 'Kontenjan Dolu' : 'Rezervasyon Yap'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
