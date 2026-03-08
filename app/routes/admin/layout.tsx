import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router';
import {
    HiOutlineSquares2X2,
    HiOutlineChevronLeft,
    HiOutlineChevronRight,
    HiOutlineCalculator,
    HiOutlineUsers,
    HiOutlineTag,
    HiOutlineNewspaper,
    HiOutlineCube,
    HiOutlineChartBar,
    HiOutlineCog6Tooth,
    HiArrowRightOnRectangle,
    HiOutlineArrowTopRightOnSquare,
    HiBars3,
    HiXMark,
    HiOutlineBeaker
} from "react-icons/hi2";
import { useAuth } from '../../context/AuthContext';
import AdminChatbot from '../../components/AdminChatbot';

// Module ID to route path mapping
const MODULE_ROUTES: Record<string, string> = {
    'dashboard': '/admin',
    'orders': '/admin/pos',
    'crm': '/admin/customers',
    'campaigns': '/admin/campaigns',
    'content': '/admin/content',
    'inventory': '/admin/inventory',
    'analytics': '/admin/analytics',
    'settings': '/admin/settings',
    'test': '/admin/test'
};

// Reverse mapping: route to moduleId
const ROUTE_MODULES: Record<string, string> = {
    '/admin': 'dashboard',
    '/admin/pos': 'orders',
    '/admin/customers': 'crm',
    '/admin/campaigns': 'campaigns',
    '/admin/content': 'content',
    '/admin/inventory': 'inventory',
    '/admin/analytics': 'analytics',
    '/admin/settings': 'settings',
    '/admin/test': 'test'
};

export default function AdminLayout() {
    const navigate = useNavigate();
    const location = useLocation();
    const { adminUser: user, isAuthenticated, logoutAdmin: logout, isAdmin } = useAuth();
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // Helper function to check if user can access a module
    const canAccessModule = (moduleId: string): boolean => {
        if (user?.username === 'admin' || user?.role === 'superadmin') return true;
        return user?.permissions?.[moduleId]?.view === true;
    };

    // Get the first accessible route for the user
    const getFirstAccessibleRoute = (): string | null => {
        if (user?.username === 'admin' || user?.role === 'superadmin') return '/admin';
        const perms = user?.permissions;
        if (!perms) return null;

        const moduleOrder = ['dashboard', 'orders', 'crm', 'campaigns', 'content', 'inventory', 'analytics', 'settings'];
        for (const moduleId of moduleOrder) {
            if (moduleId === 'dashboard') return '/admin'; // Dashboard is always accessible for now or check perms if needed
            if (perms[moduleId]?.view === true) {
                return MODULE_ROUTES[moduleId];
            }
        }
        return '/admin';
    };

    // Check authentication on mount
    useEffect(() => {
        const token = localStorage.getItem('admin_token');
        if (!token) {
            navigate('/admin/login');
        } else {
            setIsLoading(false);
        }
    }, [navigate]);

    // Check route permissions and redirect if necessary
    useEffect(() => {
        if (isLoading || !user) return;

        const currentPath = location.pathname;
        const currentModuleId = ROUTE_MODULES[currentPath];

        // If we're at /admin or /admin/, redirect to first accessible section
        if (currentPath === '/admin' || currentPath === '/admin/') {
            const firstRoute = getFirstAccessibleRoute();
            if (firstRoute) {
                navigate(firstRoute);
            }
            return;
        }

        // Check if user can access current route
        if (currentModuleId && !canAccessModule(currentModuleId)) {
            // Redirect to first accessible route
            const firstRoute = getFirstAccessibleRoute();
            if (firstRoute) {
                navigate(firstRoute);
            }
        }
    }, [location.pathname, user, isLoading, navigate]);

    // Close mobile menu on route change
    useEffect(() => {
        setIsMobileMenuOpen(false);
    }, [location.pathname]);

    // Prevent body scroll when mobile menu is open
    useEffect(() => {
        if (isMobileMenuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isMobileMenuOpen]);

    const handleLogout = () => {
        logout();
        navigate('/admin/login');
    };

    // Menu items configuration
    const menuItems = [
        { to: "/admin", icon: <HiOutlineSquares2X2 className="w-5 h-5" />, label: "Genel Bakış", moduleId: "dashboard" },
        { to: "/admin/pos", icon: <HiOutlineCalculator className="w-5 h-5" />, label: "Sipariş Yönetimi", moduleId: "orders" },
        { to: "/admin/customers", icon: <HiOutlineUsers className="w-5 h-5" />, label: "Müşteri Yönetimi", moduleId: "crm" },
        { to: "/admin/campaigns", icon: <HiOutlineTag className="w-5 h-5" />, label: "Kampanya Yönetimi", moduleId: "campaigns" },
        { to: "/admin/content", icon: <HiOutlineNewspaper className="w-5 h-5" />, label: "İçerik Yönetimi", moduleId: "content" },
        { to: "/admin/workshop-definitions", icon: <HiOutlineCube className="w-5 h-5" />, label: "Atölye Merkezi", moduleId: "content" },
        { to: "/admin/inventory", icon: <HiOutlineCube className="w-5 h-5" />, label: "Kaynak Yönetimi", moduleId: "inventory" },
        { to: "/admin/analytics", icon: <HiOutlineChartBar className="w-5 h-5" />, label: "Analitik", moduleId: "analytics" },
        { to: "/admin/settings", icon: <HiOutlineCog6Tooth className="w-5 h-5" />, label: "Erişim Ayarları", moduleId: "settings" },
        { to: "/admin/test", icon: <HiOutlineBeaker className="w-5 h-5" />, label: "Test", moduleId: "test" }
    ].filter(item => {
        if (user?.username === 'admin' || user?.role === 'superadmin') return true;
        const perms = user?.permissions;
        if (!perms) return false;
        return perms[item.moduleId]?.view === true;
    });

    // Show loading while checking auth
    if (isLoading) {
        return (
            <div className="min-h-screen bg-gray-900 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-primary"></div>
            </div>
        );
    }

    // Sidebar content component (reused for both mobile and desktop)
    const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
        <>
            <div className={`
                p-4 md:p-6 flex items-center border-b border-gray-800 h-16 md:h-20 transition-all duration-300
                ${isCollapsed && !isMobile ? 'justify-center px-2' : 'justify-between'}
            `}>
                <img
                    src="/modart-black.png"
                    alt="Modart Admin"
                    className={`
                        h-auto brightness-0 invert transition-all duration-300 drop-shadow-[0_0_8px_rgba(255,255,255,0.3)] filter contrast-125
                        ${isCollapsed && !isMobile ? 'w-10' : 'w-32 md:w-40'}
                    `}
                />

                {/* Close button for mobile */}
                {isMobile && (
                    <button
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
                    >
                        <HiXMark className="w-6 h-6" />
                    </button>
                )}

                {/* Desktop Toggle Button */}
                {!isMobile && (
                    <button
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        className={`
                            hidden md:flex items-center justify-center transition-all duration-300
                            ${isCollapsed
                                ? 'absolute -right-3 top-8 bg-brand-primary text-white w-6 h-6 rounded-full shadow-lg hover:bg-brand-primary/90'
                                : 'text-gray-400 hover:text-white'
                            }
                        `}
                    >
                        {isCollapsed ? (
                            <HiOutlineChevronRight className="w-3.5 h-3.5" />
                        ) : (
                            <HiOutlineChevronLeft className="w-5 h-5" />
                        )}
                    </button>
                )}
            </div>

            <nav className="p-3 md:p-4 space-y-1.5 md:space-y-2 flex-1 overflow-y-auto overflow-x-hidden">
                {menuItems.map((item, index) => (
                    <NavLink
                        key={index}
                        to={item.to}
                        end={item.to === "/admin"}
                        onClick={() => isMobile && setIsMobileMenuOpen(false)}
                        className={({ isActive }) => `
                            flex items-center ${isCollapsed && !isMobile ? 'justify-center' : 'gap-3'} 
                            px-3 md:px-4 py-2.5 md:py-3 rounded-xl transition-all duration-200 group relative
                            ${isActive
                                ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/25'
                                : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                            }
                        `}
                        title={isCollapsed && !isMobile ? item.label : undefined}
                    >
                        <span className="flex-shrink-0">{item.icon}</span>
                        <span className={`
                            whitespace-nowrap overflow-hidden transition-all duration-300 origin-left text-sm md:text-base
                            ${isCollapsed && !isMobile ? 'w-0 opacity-0' : 'w-auto opacity-100'}
                        `}>
                            {item.label}
                        </span>

                        {/* Hover Tooltip for Collapsed State (desktop only) */}
                        {isCollapsed && !isMobile && (
                            <div className="absolute left-full ml-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-50 pointer-events-none transition-opacity">
                                {item.label}
                            </div>
                        )}
                    </NavLink>
                ))}

                {/* Show message if user has no permissions */}
                {user?.username !== 'admin' && menuItems.length === 0 && (
                    <div className="text-gray-500 text-sm text-center py-4 px-2">
                        Erişim izniniz bulunmamaktadır.
                    </div>
                )}
            </nav>

            <div className="mt-auto p-3 md:p-4 border-t border-gray-800 space-y-2">
                <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`
                        w-full flex items-center ${isCollapsed && !isMobile ? 'justify-center' : 'justify-center gap-2'} 
                        py-2 md:py-2.5 rounded-lg border border-gray-700 hover:border-brand-primary text-gray-300 hover:text-white hover:bg-gray-800
                        transition-colors text-xs md:text-sm font-medium
                    `}
                >
                    <HiOutlineArrowTopRightOnSquare className="w-4 h-4 md:w-5 md:h-5" />
                    <span className={`
                        whitespace-nowrap overflow-hidden transition-all duration-300
                        ${isCollapsed && !isMobile ? 'w-0 opacity-0' : 'w-auto opacity-100'}
                    `}>
                        Menüyü Gör
                    </span>
                </a>

                <button
                    onClick={handleLogout}
                    className={`
                        w-full flex items-center ${isCollapsed && !isMobile ? 'justify-center' : 'justify-center gap-2'} 
                        py-2 md:py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white 
                        transition-colors text-xs md:text-sm font-medium
                    `}
                >
                    <HiArrowRightOnRectangle className="w-4 h-4 md:w-5 md:h-5" />
                    <span className={`
                        whitespace-nowrap overflow-hidden transition-all duration-300
                        ${isCollapsed && !isMobile ? 'w-0 opacity-0' : 'w-auto opacity-100'}
                    `}>
                        Çıkış Yap
                    </span>
                </button>
            </div>
        </>
    );

    return (
        <div className="min-h-screen bg-gray-50 font-sans text-gray-800 flex flex-col md:flex-row transition-all duration-300">
            {/* Mobile Overlay Backdrop */}
            <div
                className={`
                    fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden
                    transition-opacity duration-300 ease-in-out
                    ${isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}
                `}
                onClick={() => setIsMobileMenuOpen(false)}
            />

            {/* Mobile Sidebar Drawer */}
            <aside
                className={`
                    fixed top-0 left-0 h-full w-72 bg-gray-900 text-white z-50 md:hidden
                    flex flex-col shadow-2xl
                    transform transition-transform duration-300 ease-out
                    ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
                `}
            >
                <SidebarContent isMobile={true} />
            </aside>

            {/* Desktop Sidebar */}
            <aside
                className={`
                    hidden md:flex md:flex-col
                    ${isCollapsed ? 'w-20' : 'w-64'} 
                    bg-gray-900 text-white flex-shrink-0 transition-all duration-300 ease-in-out relative z-20
                `}
            >
                <SidebarContent isMobile={false} />
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto h-screen flex flex-col">
                <header className="bg-white border-b border-gray-200 h-14 md:h-16 flex-shrink-0 flex items-center justify-between px-4 md:px-8 shadow-sm z-10">
                    {/* Mobile Hamburger Menu */}
                    <button
                        onClick={() => setIsMobileMenuOpen(true)}
                        className="md:hidden p-2 -ml-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                    >
                        <HiBars3 className="w-6 h-6" />
                    </button>

                    <h1 className="text-lg md:text-xl font-semibold text-gray-800">Yönetim Paneli</h1>

                    <div className="flex items-center gap-2 md:gap-4">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-primary to-brand-primary/80 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-brand-primary/20">
                            {user?.username?.charAt(0).toUpperCase() || 'A'}
                        </div>
                        <span className="text-sm font-medium text-gray-600 hidden sm:block">{user?.username || 'Admin'}</span>
                    </div>
                </header>
                <div className="flex-1 overflow-y-auto p-4 md:p-8">
                    <Outlet />
                </div>
            </main>

            <AdminChatbot />
        </div>
    );
}
