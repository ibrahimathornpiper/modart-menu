
import React, { useState, useEffect, useMemo } from 'react';
import { HiOutlineCheckCircle, HiOutlineFunnel, HiOutlineMagnifyingGlass, HiOutlineCalendarDays } from "react-icons/hi2";
import { Layout } from '../components/Layout';
import { WorkshopCard } from '../components/WorkshopCard';
import { LoginModal } from '../components/LoginModal';
import { ReservationModal } from '../components/ReservationModal';
import { WorkshopModal } from '../components/WorkshopModal';
import { useAuth } from '../context/AuthContext';
import { workshopsAPI, type Workshop } from '../services/api';

interface DisplayWorkshop extends Workshop {
    filled: number;
    isExpired: boolean;
}

type FilterOption = 'all' | 'upcoming' | 'past' | 'full' | 'available';
type TabType = 'monthly' | 'special';

export default function Workshops() {
    const { user } = useAuth();
    const [workshops, setWorkshops] = useState<DisplayWorkshop[]>([]);
    const [loading, setLoading] = useState(true);
    const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
    const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
    const [isWorkshopModalOpen, setIsWorkshopModalOpen] = useState(false);
    const [selectedWorkshop, setSelectedWorkshop] = useState<DisplayWorkshop | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [filter, setFilter] = useState<FilterOption>('available');
    const [activeTab, setActiveTab] = useState<TabType>('monthly');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchDate, setSearchDate] = useState('');

    // Filter workshops based on tab, search, and filter
    const filteredWorkshops = useMemo(() => {
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        let result = workshops;

        // Date filter - DO THIS FIRST to override context if needed
        if (searchDate) {
            result = result.filter(w => {
                const d = new Date(w.date);
                const workshopDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                return workshopDateStr === searchDate;
            });
            // If date search is active, we skip the tab-based month filter
        } else {
            // Filter by type (tab)
            result = result.filter(w => {
                const workshopType = w.type || 'workshop';
                if (activeTab === 'monthly') {
                    return workshopType === 'monthly' || workshopType === 'workshop';
                } else {
                    return workshopType === 'special';
                }
            });

            // For monthly tab, filter by current month
            if (activeTab === 'monthly') {
                result = result.filter(w => {
                    const workshopDate = new Date(w.date);
                    return workshopDate.getMonth() === currentMonth && workshopDate.getFullYear() === currentYear;
                });
            }
        }

        // Search filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            result = result.filter(w =>
                w.title.toLowerCase().includes(query) ||
                (w.description && w.description.toLowerCase().includes(query))
            );
        }

        // Status filter
        // If searching by date, we show all statuses by default unless specifically requested otherwise
        const activeFilter = searchDate && filter === 'available' ? 'all' : filter;

        switch (activeFilter) {
            case 'upcoming':
                result = result.filter(w => !w.isExpired);
                break;
            case 'past':
                result = result.filter(w => w.isExpired);
                break;
            case 'full':
                result = result.filter(w => w.filled >= w.capacity);
                break;
            case 'available':
                result = result.filter(w => !w.isExpired && w.filled < w.capacity);
                break;
            case 'all':
            default:
                // No additional filtering
                break;
        }

        // Sort by date (nearest first)
        result = result.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        return result;
    }, [workshops, filter, activeTab, searchQuery, searchDate]);

    useEffect(() => {
        loadWorkshops();
    }, []);

    const loadWorkshops = async () => {
        try {
            const data = await workshopsAPI.getAll();
            const processed = data
                .filter(w => w.status === 'active' || w.status === 'available' || !w.status)
                .map(w => ({
                    ...w,
                    filled: w.enrolled || 0,
                    isExpired: new Date(w.date) < new Date()
                }));
            setWorkshops(processed);
        } catch (error) {
            console.error('Failed to load workshops:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCardClick = (workshop: DisplayWorkshop) => {
        setSelectedWorkshop(workshop);
        setIsWorkshopModalOpen(true);
    };

    const handleReserve = (workshop: DisplayWorkshop) => {
        if (!user) {
            setIsLoginModalOpen(true);
        } else {
            setSelectedWorkshop(workshop);
            setIsReservationModalOpen(true);
        }
    };

    const handleReservationConfirm = async (guestCount: number, guestNames: string[]) => {
        if (!selectedWorkshop || !user) return;

        try {
            await workshopsAPI.register(selectedWorkshop.id, {
                userId: user.username,
                userName: user.username,
                guestCount,
                guestNames
            });

            setIsReservationModalOpen(false);
            setSuccessMessage(`${selectedWorkshop.title} için ${guestCount} kişilik rezervasyon talebiniz alındı!`);
            setTimeout(() => setSuccessMessage(null), 3000);
            setSelectedWorkshop(null);

            // Reload workshops to update filled count
            await loadWorkshops();
        } catch (error) {
            alert('Rezervasyon yapılamadı: ' + (error as Error).message);
        }
    };

    const handleLoginSuccess = () => {
        setIsLoginModalOpen(false);
        setSuccessMessage('Giriş başarılı! Şimdi rezervasyon yapabilirsiniz.');
        setTimeout(() => setSuccessMessage(null), 3000);
    };

    if (loading) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[50vh]">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-primary"></div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            {/* Toast Notification */}
            {successMessage && (
                <div className="fixed top-20 right-4 z-[80] bg-green-500 text-white px-6 py-3 rounded-xl shadow-lg shadow-green-500/20 animate-in slide-in-from-right duration-300 flex items-center gap-2">
                    <HiOutlineCheckCircle className="w-5 h-5" />
                    {successMessage}
                </div>
            )}

            <div className="max-w-2xl mx-auto text-center mb-8">
                <h1 className="text-3xl md:text-4xl font-bold mb-4 text-brand-primary">
                    Atölye Merkezi
                </h1>
                <p className="text-gray-600 leading-relaxed">
                    Kahve kültürünü yakından tanıyın, uzman baristalarımızdan eğitim alın ve tutkunuzu bir üst seviyeye taşıyın.
                </p>
            </div>

            {/* Tab Navigation */}
            <div className="flex justify-center mb-6">
                <div className="inline-flex bg-gray-100 rounded-xl p-1">
                    <button
                        onClick={() => setActiveTab('monthly')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${activeTab === 'monthly'
                            ? 'bg-brand-primary text-white shadow-md'
                            : 'text-gray-600 hover:text-brand-primary'
                            }`}
                    >
                        Aylık Atölyelerimiz
                    </button>
                    <button
                        onClick={() => setActiveTab('special')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${activeTab === 'special'
                            ? 'bg-brand-primary text-white shadow-md'
                            : 'text-gray-600 hover:text-brand-primary'
                            }`}
                    >
                        Özel Etkinliklerimiz
                    </button>
                </div>
            </div>

            {/* Search and Filter Row */}
            <div className="flex flex-col md:flex-row justify-center gap-4 mb-8">
                {/* Search Bar */}
                <div className="relative">
                    <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Atölye ara..."
                        className="pl-10 pr-4 py-2.5 w-64 bg-white rounded-xl border border-gray-200 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all"
                    />
                </div>

                {/* Date Picker */}
                <div className="relative">
                    <HiOutlineCalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-primary" />
                    <input
                        type="date"
                        value={searchDate}
                        onChange={(e) => setSearchDate(e.target.value)}
                        className="pl-10 pr-4 py-2.5 bg-white rounded-xl border border-gray-200 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all text-gray-700 font-medium"
                    />
                    {searchDate && (
                        <button
                            onClick={() => setSearchDate('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 px-1"
                            title="Tarihi Temizle"
                        >
                            ✕
                        </button>
                    )}
                </div>

                {/* Filter Dropdown */}
                <div className="relative inline-flex items-center gap-2 bg-white rounded-xl shadow-sm border border-gray-200 px-4 py-2">
                    <HiOutlineFunnel className="w-5 h-5 text-brand-primary" />
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value as FilterOption)}
                        className="bg-transparent text-gray-700 font-medium focus:outline-none cursor-pointer pr-8 appearance-none"
                    >
                        <option value="all">Tümü</option>
                        <option value="available">Kontenjan Var</option>
                        <option value="upcoming">Gelecek</option>
                        <option value="past">Geçmiş</option>
                        <option value="full">Kontenjan Dolu</option>
                    </select>
                    <div className="pointer-events-none absolute right-3">
                        <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </div>
                </div>
            </div>

            {filteredWorkshops.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                    <p>
                        {activeTab === 'monthly'
                            ? 'Bu ay için planlanmış atölye bulunamadı.'
                            : 'Özel etkinlik bulunamadı.'}
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredWorkshops.map(workshop => (
                        <WorkshopCard
                            key={workshop.id}
                            id={workshop.id}
                            title={workshop.title}
                            description={workshop.description || ''}
                            date={new Date(workshop.date).toLocaleDateString('tr-TR', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric'
                            })}
                            time={workshop.time}
                            price={workshop.price}
                            image={workshop.image || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800'}
                            capacity={workshop.capacity}
                            filled={workshop.filled}
                            isExpired={workshop.isExpired}
                            onReserve={() => handleReserve(workshop)}
                            onCardClick={() => handleCardClick(workshop)}
                        />
                    ))}
                </div>
            )}

            <LoginModal
                isOpen={isLoginModalOpen}
                onClose={() => setIsLoginModalOpen(false)}
                onSuccess={handleLoginSuccess}
            />

            <ReservationModal
                isOpen={isReservationModalOpen}
                onClose={() => setIsReservationModalOpen(false)}
                onConfirm={handleReservationConfirm}
                workshop={selectedWorkshop}
            />

            <WorkshopModal
                isOpen={isWorkshopModalOpen}
                onClose={() => setIsWorkshopModalOpen(false)}
                onReserve={() => selectedWorkshop && handleReserve(selectedWorkshop)}
                workshop={selectedWorkshop ? {
                    ...selectedWorkshop,
                    date: new Date(selectedWorkshop.date).toLocaleDateString('tr-TR', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                    })
                } : null}
            />
        </Layout>
    );
}
