
import React, { useState, useEffect, useMemo } from 'react';
import { HiOutlineCheckCircle, HiOutlineFunnel, HiOutlineMagnifyingGlass, HiOutlineCalendarDays, HiOutlineExclamationCircle } from "react-icons/hi2";
import { Layout } from '../components/Layout';
import { WorkshopCard } from '../components/WorkshopCard';
import { LoginModal } from '../components/LoginModal';
import { ReservationModal } from '../components/ReservationModal';
import { WorkshopModal } from '../components/WorkshopModal';
import { useAuth } from '../context/AuthContext';
import { workshopsAPI, workshopDefinitionsAPI, type Workshop, type WorkshopDefinition } from '../services/api';

interface DisplayWorkshop extends Workshop {
    filled: number;
    isExpired: boolean;
    sessions?: Workshop[]; // Added for grouping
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
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'default' | 'monthly' | 'special' | 'past'>('default');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchDate, setSearchDate] = useState('');

    const filteredWorkshops = useMemo(() => {
        let result = workshops;

        // View Mode Filtering
        if (viewMode === 'monthly') {
            result = result.filter(w => (w.type === 'monthly' || w.type === 'workshop') && !w.isExpired);
        } else if (viewMode === 'special') {
            result = result.filter(w => w.type === 'special' && !w.isExpired);
        } else if (viewMode === 'past') {
            result = result.filter(w => w.isExpired);
        } else {
            // Default: Mix of Monthly and Upcoming Special (No past)
            result = result.filter(w => !w.isExpired);
        }

        // Search Filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            result = result.filter(w =>
                w.title.toLowerCase().includes(query) ||
                (w.description && w.description.toLowerCase().includes(query))
            );
        }

        // Date Filter
        if (searchDate) {
            result = result.filter(w => {
                const d = new Date(w.date);
                const workshopDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                return workshopDateStr === searchDate;
            });
        }

        result = result.sort((a, b) => {
            const dateA = new Date(a.date);
            const dateB = new Date(b.date);

            if (isNaN(dateA.getTime())) return 1;
            if (isNaN(dateB.getTime())) return -1;

            const timeA = dateA.getTime();
            const timeB = dateB.getTime();

            // Sort: Nearest Upcoming First (Ascending), Past (Descending)
            if (viewMode === 'past') {
                return timeB - timeA; // Descending for past
            }
            return timeA - timeB; // Ascending for upcoming
        });

        return result;
    }, [workshops, viewMode, searchQuery, searchDate]);

    useEffect(() => {
        loadWorkshops();
    }, []);

    const loadWorkshops = async () => {
        try {
            const [data, defsData] = await Promise.all([
                workshopsAPI.getAll(),
                workshopDefinitionsAPI.getAll().catch(() => [])
            ]);

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const rawProcessed = data
                .filter(w => w.status === 'active' || w.status === 'available' || !w.status)
                .map(w => ({
                    ...w,
                    filled: w.enrolled || 0,
                    isExpired: new Date(w.date) < today
                }));

            // Group by groupId for monthly workshops
            const grouped: DisplayWorkshop[] = [];
            const groupMap = new Map<string, DisplayWorkshop[]>();

            rawProcessed.forEach(w => {
                if (w.groupId && w.type === 'monthly') {
                    if (!groupMap.has(w.groupId)) groupMap.set(w.groupId, []);
                    groupMap.get(w.groupId)!.push(w);
                } else {
                    grouped.push(w);
                }
            });

            // Process groups into single entries
            groupMap.forEach((sessions, groupId) => {
                sessions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                const first = sessions[0];
                const packageEntry: DisplayWorkshop = {
                    ...first,
                    title: first.title, // "Package Name"
                    date: sessions.map(s => s.date).join('|'), // Special format to handle in cards
                    sessions: sessions,
                    // For a package, we check if the LAST session has passed to mark as expired
                    isExpired: new Date(sessions[sessions.length - 1].date) < today
                };
                grouped.push(packageEntry);
            });

            // Add Workshop Definitions that don't have instantiated sessions yet
            const activeDefinitions = defsData.filter(def => {
                if (def.active === false) return false;

                const related = data.filter(w => w.definitionId === def.id || w.title === def.name);
                const upcoming = related.filter(w => new Date(w.date) >= today);

                // If it HAS upcoming instantiated sessions, it's already displayed in `grouped` above
                if (upcoming.length > 0) return false;

                return true;
            });

            activeDefinitions.forEach(def => {
                const upcomingDate = def.schedules?.find((s: any) => s.date && new Date(s.date) >= today)?.date;

                let isDefExpired = false;
                let displayDate = new Date().toISOString().split('T')[0];

                if (upcomingDate) {
                    displayDate = upcomingDate;
                }

                if (def.schedules && def.schedules.length > 0) {
                    const hasDates = def.schedules.some((s: any) => !!s.date);
                    if (hasDates) {
                        const hasUpcomingDate = def.schedules.some((s: any) => s.date && new Date(s.date) >= today);
                        isDefExpired = !hasUpcomingDate;

                        if (!upcomingDate) {
                            // Find the most recent past date
                            const pastDates = def.schedules
                                .filter((s: any) => s.date && new Date(s.date) < today)
                                .map((s: any) => new Date(s.date).getTime())
                                .sort((a: number, b: number) => b - a);

                            if (pastDates.length > 0) {
                                displayDate = new Date(pastDates[0]).toISOString().split('T')[0];
                            }
                        }
                    }
                }

                grouped.push({
                    id: def.id,
                    title: def.name,
                    date: displayDate,
                    time: '--:--',
                    type: def.type,
                    capacity: def.capacity || 10,
                    enrolled: 0,
                    filled: 0,
                    price: def.price || 0,
                    status: 'available',
                    description: def.description || '',
                    image: def.image || '',
                    isExpired: isDefExpired
                });
            });

            setWorkshops(grouped);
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

        // Filter out empty names
        const validGuestNames = guestNames.filter(name => name.trim().length > 0);

        try {
            await workshopsAPI.register(selectedWorkshop.id, {
                userId: user.username,
                userName: user.name || user.username,
                email: user.email, // Added for CRM sync
                phone: user.phone, // Added for CRM sync
                guestCount,
                guestNames: validGuestNames
            });

            setIsReservationModalOpen(false);
            setSuccessMessage(`${selectedWorkshop.title} için ${guestCount} kişilik rezervasyon talebiniz alındı!`);
            setTimeout(() => setSuccessMessage(null), 3000);
            setSelectedWorkshop(null);

            // Reload workshops to update filled count
            await loadWorkshops();
        } catch (error) {
            setErrorMessage('Rezervasyon yapılamadı: ' + (error as Error).message);
            setTimeout(() => setErrorMessage(null), 5000);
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
            {/* Toast Notification - Success */}
            {successMessage && (
                <div className="fixed top-20 right-4 z-[80] bg-green-500 text-white px-6 py-3 rounded-xl shadow-lg shadow-green-500/20 animate-in slide-in-from-right duration-300 flex items-center gap-2">
                    <HiOutlineCheckCircle className="w-5 h-5" />
                    {successMessage}
                </div>
            )}

            {/* Toast Notification - Error */}
            {errorMessage && (
                <div className="fixed top-36 right-4 z-[80] bg-red-500 text-white px-6 py-3 rounded-xl shadow-lg shadow-red-500/20 animate-in slide-in-from-right duration-300 flex items-center gap-2">
                    <HiOutlineExclamationCircle className="w-5 h-5" />
                    {errorMessage}
                </div>
            )}

            <div className="max-w-2xl mx-auto text-center mb-8">
                <h1 className="text-3xl md:text-4xl font-bold mb-4 text-brand-primary">
                    Atölye Merkezi
                </h1>
                <p className="text-gray-600 leading-relaxed">
                    Yaratıcılığını ortaya çıkar, farklı atölyelerle yeni deneyimler keşfet ve sana ilham veren etkinliklere kolayca katıl.
                </p>
            </div>

            {/* Tab Navigation */}
            <div className="flex justify-center mb-6 overflow-x-auto">
                <div className="inline-flex bg-gray-100 rounded-xl p-1">
                    <button
                        onClick={() => setViewMode('default')}
                        className={`px-4 md:px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 whitespace-nowrap ${viewMode === 'default'
                            ? 'bg-brand-primary text-white shadow-md'
                            : 'text-gray-600 hover:text-brand-primary'
                            }`}
                    >
                        Tümü
                    </button>
                    <button
                        onClick={() => setViewMode('monthly')}
                        className={`px-4 md:px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 whitespace-nowrap ${viewMode === 'monthly'
                            ? 'bg-brand-primary text-white shadow-md'
                            : 'text-gray-600 hover:text-brand-primary'
                            }`}
                    >
                        Aylık Atölyeler
                    </button>
                    <button
                        onClick={() => setViewMode('special')}
                        className={`px-4 md:px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 whitespace-nowrap ${viewMode === 'special'
                            ? 'bg-brand-primary text-white shadow-md'
                            : 'text-gray-600 hover:text-brand-primary'
                            }`}
                    >
                        Özel Etkinlikler
                    </button>
                    <button
                        onClick={() => setViewMode('past')}
                        className={`px-4 md:px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 whitespace-nowrap ${viewMode === 'past'
                            ? 'bg-brand-primary text-white shadow-md'
                            : 'text-gray-600 hover:text-brand-primary'
                            }`}
                    >
                        Geçmiş Etkinlikler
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
                        {viewMode === 'monthly'
                            ? 'Bu ay için planlanmış atölye bulunamadı.'
                            : viewMode === 'special'
                                ? 'Özel etkinlik bulunamadı.'
                                : 'Etkinlik bulunamadı.'}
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
                            date={workshop.date.includes('|')
                                ? `${workshop.sessions?.length} Seans (${new Date(workshop.sessions![0].date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} - ${new Date(workshop.sessions![workshop.sessions!.length - 1].date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })})`
                                : new Date(workshop.date).toLocaleDateString('tr-TR', {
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
