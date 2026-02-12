
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { HiOutlineCalendar } from "react-icons/hi2";

interface WorkshopCardProps {
    id: string;
    title: string;
    description: string;
    date: string;
    time: string;
    price: number;
    image: string;
    capacity: number;
    filled: number;
    isExpired?: boolean;
    onReserve: () => void;
    onCardClick?: () => void;
}

export function WorkshopCard({
    id,
    title,
    description,
    date,
    time,
    price,
    image,
    capacity,
    filled,
    isExpired = false,
    onReserve,
    onCardClick
}: WorkshopCardProps) {
    const isFull = filled >= capacity;

    // Calculate progress for open workshops
    const progress = Math.min((filled / capacity) * 100, 100);

    return (
        <div
            onClick={onCardClick}
            className={`
            group bg-white rounded-2xl overflow-hidden border transition-all duration-300 flex flex-col h-full cursor-pointer
            ${isExpired
                    ? 'opacity-60 grayscale border-gray-200 shadow-none'
                    : 'border-brand-secondary shadow-sm hover:shadow-xl hover:shadow-brand-primary/10'
                }
        `}>
            {/* Image Section */}
            <div className="relative aspect-video overflow-hidden bg-brand-cream">
                <img
                    src={image}
                    alt={title}
                    className={`w-full h-full object-cover transition-transform duration-500 ${!isExpired && 'group-hover:scale-105'}`}
                />

                {/* Status Badges */}
                <div className="absolute top-3 left-3 flex gap-2">
                    {isExpired ? (
                        <span className="bg-gray-800 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide">
                            BİTTİ
                        </span>
                    ) : isFull ? (
                        <span className="bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide shadow-md">
                            Kontenjan Dolu
                        </span>
                    ) : (
                        <span className="bg-green-500 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide shadow-md">
                            Kayıt Açık
                        </span>
                    )}
                </div>

                {/* Finished Overlay */}
                {isExpired && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-10 pointer-events-none">
                        <div className="border-4 border-white/80 px-8 py-4 rotate-[-12deg] bg-black/20 backdrop-blur-[2px]">
                            <span className="text-white text-5xl font-black tracking-widest opacity-90 drop-shadow-2xl">BİTTİ</span>
                        </div>
                    </div>
                )}

                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-12">
                    <div className="flex items-center text-white/90 text-sm font-medium">
                        <HiOutlineCalendar className="w-4 h-4 mr-2" />
                        {date} • {time}
                    </div>
                </div>
            </div>

            {/* Content Section */}
            <div className="p-5 flex flex-col flex-1">
                <h3 className={`text-xl font-bold mb-2 line-clamp-1 ${isExpired ? 'text-gray-600' : 'text-gray-900 group-hover:text-brand-primary transition-colors'}`}>
                    {title}
                </h3>

                <p className="text-gray-500 text-sm mb-6 line-clamp-2 flex-1">
                    {description}
                </p>

                {/* Capacity Status for Active Workshops */}
                <div className="mb-4">
                    <div className="flex justify-between text-xs mb-1 font-medium">
                        <span className={isExpired ? 'text-gray-400' : isFull ? 'text-red-500' : 'text-brand-primary'}>
                            {isExpired ? 'Etkinlik Tamamlandı' : isFull ? 'Doldu' : `${capacity} Kişilik Atölye`}
                        </span>
                    </div>
                </div>

                {/* Footer / Action */}
                <div className="flex items-center justify-between mt-auto pt-4 border-t border-brand-secondary/30">
                    <div className={`text-lg font-bold ${isExpired ? 'text-gray-400' : 'text-brand-primary'}`}>
                        ₺{price}
                    </div>

                    <button
                        onClick={(e) => { e.stopPropagation(); onReserve(); }}
                        disabled={isExpired || isFull}
                        className={`
                            px-5 py-2.5 rounded-xl font-medium transition-all text-sm
                            ${isExpired
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                : isFull
                                    ? 'bg-red-50 text-red-500 cursor-not-allowed opacity-80'
                                    : 'bg-brand-primary text-white shadow-lg shadow-brand-primary/20 hover:bg-brand-primary/90 hover:shadow-brand-primary/40 active:scale-95'
                            }
                        `}
                    >
                        {isExpired ? 'BİTTİ' : isFull ? 'Tükendi' : 'Rezervasyon Yap'}
                    </button>
                </div>
            </div>
        </div>
    );
}
