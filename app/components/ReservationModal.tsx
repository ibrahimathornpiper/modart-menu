import React, { useState, useEffect } from 'react';
import { HiOutlineXMark, HiOutlineUsers, HiOutlineUser } from "react-icons/hi2";
import { useAuth } from '../context/AuthContext';

interface ReservationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (guestCount: number, guestNames: string[]) => void;
    workshop: {
        title: string;
        price: number;
        capacity: number;
        filled: number;
    } | null;
}

export function ReservationModal({ isOpen, onClose, onConfirm, workshop }: ReservationModalProps) {
    const { user } = useAuth();
    const [guestCount, setGuestCount] = useState(1);
    const [guestNames, setGuestNames] = useState<string[]>(['']);

    useEffect(() => {
        if (isOpen) {
            setGuestCount(1);
            const initialName = user ? (user.name || user.username).split('@')[0] : '';
            setGuestNames([initialName]);
        }
    }, [isOpen, user]);

    if (!isOpen || !workshop) return null;

    const remainingCapacity = workshop.capacity - workshop.filled;
    const maxGuests = Math.min(remainingCapacity, 5); // Limit max guests to 5 or remaining capacity

    const handleGuestCountChange = (count: number) => {
        const newCount = Math.max(1, Math.min(count, maxGuests));
        setGuestCount(newCount);

        // Adjust guest names array
        const newNames = [...guestNames];
        if (newCount > guestNames.length) {
            // Add empty strings
            for (let i = guestNames.length; i < newCount; i++) {
                newNames.push('');
            }
        } else {
            // Trim array
            newNames.length = newCount;
        }
        setGuestNames(newNames);
    };

    const handleNameChange = (index: number, name: string) => {
        const newNames = [...guestNames];
        newNames[index] = name;
        setGuestNames(newNames);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onConfirm(guestCount, guestNames);
    };

    const isValid = guestNames.every(name => name.trim().length > 0);

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <div>
                        {user && (
                            <div className="text-xs font-semibold text-brand-primary mb-1">
                                Hoşgeldiniz, {(user.name || user.username).split('@')[0]}
                            </div>
                        )}
                        <h3 className="text-xl font-bold text-gray-900">Rezervasyon Yap</h3>
                        <p className="text-sm text-gray-500 line-clamp-1">{workshop.title}</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
                    >
                        <HiOutlineXMark className="w-6 h-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto">
                    {/* Guest Count */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Kişi Sayısı
                            <span className="text-gray-400 font-normal ml-2 text-xs">(En fazla {maxGuests} kişi ekleyebilirsiniz)</span>
                        </label>
                        <div className="flex items-center gap-4">
                            <button
                                type="button"
                                onClick={() => handleGuestCountChange(guestCount - 1)}
                                disabled={guestCount <= 1}
                                className="w-10 h-10 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                -
                            </button>
                            <div className="flex-1 h-10 flex items-center justify-center font-bold text-lg bg-gray-50 rounded-lg border border-gray-100 text-gray-900">
                                {guestCount}
                            </div>
                            <button
                                type="button"
                                onClick={() => handleGuestCountChange(guestCount + 1)}
                                disabled={guestCount >= maxGuests}
                                className="w-10 h-10 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                +
                            </button>
                        </div>
                    </div>

                    {/* Guest Names */}
                    <div className="space-y-3">
                        <label className="block text-sm font-medium text-gray-700">
                            Katılımcı İsimleri <span className="text-gray-400 font-normal text-xs">(Opsiyonel)</span>
                        </label>
                        {guestNames.map((name, index) => (
                            <div key={index} className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <HiOutlineUser className="h-5 w-5 text-gray-400 group-focus-within:text-brand-primary transition-colors" />
                                </div>
                                <input
                                    type="text"
                                    placeholder={`${index + 1}. Katılımcı Adı Soyadı`}
                                    value={name}
                                    onChange={(e) => handleNameChange(index, e.target.value)}
                                    className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all placeholder:text-gray-400"
                                />
                            </div>
                        ))}
                    </div>

                    {/* Summary */}
                    <div className="bg-brand-primary/5 rounded-xl p-4 border border-brand-primary/10 space-y-2">
                        <div className="flex justify-between text-sm text-gray-600">
                            <span>Birim Fiyat</span>
                            <span>₺{workshop.price}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-brand-primary/10">
                            <span className="font-bold text-gray-900">Toplam Tutar</span>
                            <span className="font-bold text-brand-primary text-xl">₺{workshop.price * guestCount}</span>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="w-full py-3.5 bg-brand-primary text-white rounded-xl font-bold shadow-lg shadow-brand-primary/20 hover:bg-brand-primary/90 hover:shadow-brand-primary/30 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none transition-all"
                    >
                        Rezervasyonu Onayla
                    </button>
                </form>
            </div>
        </div>
    );
}
