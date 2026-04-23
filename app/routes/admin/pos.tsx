import React, { useState, useEffect, useRef } from 'react';
import {
    HiOutlineSquares2X2,
    HiOutlinePlus,
    HiOutlineMinus,
    HiOutlineTrash,
    HiXMark,
    HiOutlineCheckCircle,
    HiOutlineBell,
    HiOutlineCurrencyDollar,
    HiCheck,
    HiOutlineListBullet,
    HiOutlineShoppingBag,
    HiOutlineDocumentText,
    HiOutlineArrowDownTray,
    HiOutlineBanknotes,
    HiCreditCard,
    HiPrinter,
    HiGift,
    HiOutlineArrowRightOnRectangle,
    HiChevronDown,
    HiOutlineMagnifyingGlass
} from "react-icons/hi2";
import {
    tablesAPI,
    productsAPI,
    ordersAPI,
    requestsAPI,
    analyticsAPI,
    workshopsAPI,
    workshopDefinitionsAPI,
    categoriesAPI,
    type Table as APITable,
    type Product,
    type Order,
    type Request as OrderRequest,
    type Workshop,
    type WorkshopDefinition,
    type Category
} from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';

// --- Types ---
interface OrderItem {
    id: string; // Product ID
    uniqueId?: string; // Unique instance ID
    name: string;
    price: number;
    originalPrice?: number; // Store original price for discount calculation
    quantity: number;
    category: string;
    isIkram?: boolean;
    addedBy?: string;
}

interface PaidItem {
    id: string;
    name: string;
    price: number;
    quantity: number;
    paidAt: string;
}

interface LocalTable {
    id: number;
    status: 'occupied' | 'empty';
    items: OrderItem[];
    paidItems: PaidItem[]; // Paid items for this order
    paidTotal: number; // Total already paid
    startTime?: Date;
    alert?: boolean;
    pendingRequests?: OrderRequest[]; // Store pending requests for this table
    activeOrderId?: number; // ID of the active order if exists
}

export default function POSPage() {
    const { showToast } = useToast();
    const { showConfirm } = useConfirm();
    const [tables, setTables] = useState<LocalTable[]>([]);
    const [tableToClose, setTableToClose] = useState<number | null>(null);
    const [showCloseTableModal, setShowCloseTableModal] = useState(false);
    const [closeTableModalMode, setCloseTableModalMode] = useState<'confirm_close' | 'payment_success'>('confirm_close');
    const [prioritizedProducts, setPrioritizedProducts] = useState<Product[]>([]);
    const [alphabeticalProducts, setAlphabeticalProducts] = useState<Product[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [posCategory, setPosCategory] = useState("Sık Kullanılanlar");
    const [posMainTab, setPosMainTab] = useState<'Menu' | 'Atölyeler' | 'Ürünler'>('Menu');
    const [workshops, setWorkshops] = useState<Workshop[]>([]);
    const [workshopDefinitions, setWorkshopDefinitions] = useState<any[]>([]);
    const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
    const [showProductSelector, setShowProductSelector] = useState(false);
    const [loading, setLoading] = useState(true);


    const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false);
    const [showCheckoutConfirmModal, setShowCheckoutConfirmModal] = useState(false);
    const [pendingPaymentContext, setPendingPaymentContext] = useState<{
        type: 'selected' | 'all';
        tableId: number;
        totalAmount?: number;
        paymentData?: any[];
        willCloseTable?: boolean;
    } | null>(null);

    const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set()); // For checkbox selection
    const [paymentQuantities, setPaymentQuantities] = useState<{ [itemId: string]: number }>({}); // Track quantity to pay per item
    const [payingSelected, setPayingSelected] = useState(false); // Loading state for pay selected
    const [payingAll, setPayingAll] = useState(false); // Loading state for pay all
    const [isReportModalOpen, setIsReportModalOpen] = useState(false); // Report modal state
    const [dailyStats, setDailyStats] = useState({
        totalRevenue: 0,
        totalOrders: 0,
        averageOrder: 0,
        paymentMethods: { cash: 0, credit: 0, debit: 0 }
    });



    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'Nakit' | 'Banka Kartı'>('Nakit');
    // Discount State
    const [showDiscountModal, setShowDiscountModal] = useState(false);
    const [discountRate, setDiscountRate] = useState<string>('');
    const [discountType, setDiscountType] = useState<'rate' | 'amount'>('rate');


    // Takeaway State
    const [allDailyOrders, setAllDailyOrders] = useState<Order[]>([]); // All orders for Z-Report
    const [manualPaymentQty, setManualPaymentQty] = useState<string>(''); // Default empty = full pay

    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

    // Polling interval ref to clear on unmount
    const pollingRef = useRef<NodeJS.Timeout | null>(null);

    // Helper: Calculate remaining unpaid quantity for an item
    const getRemainingQty = (item: OrderItem, paidItems: PaidItem[]) => {
        // Since backend already decrements 'items' when paid items are created,
        // item.quantity IS the remaining quantity.
        return item.quantity;
    };

    // Helper: Generate ID
    const generateId = () => typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);

    // Helper: Set payment quantity (Still useful for partial payment of a single line item, though now items are 1-1 mostly)
    const setPaymentQty = (uniqueId: string, qty: number) => {
        setPaymentQuantities(prev => ({ ...prev, [uniqueId]: qty }));
    };

    useEffect(() => {
        loadData();

        // Start polling every 10 seconds
        pollingRef.current = setInterval(() => {
            refreshOrdersAndRequests();
        }, 10000); // 10 seconds

        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
        };
    }, []);

    const [debugLogs, setDebugLogs] = useState<string[]>([]);
    const addLog = (msg: string) => setDebugLogs(prev => [...prev.slice(-20), `${new Date().toLocaleTimeString()} - ${msg}`]);

    const loadData = async () => {
        addLog("loadData initiated");
        let tablesData: APITable[] = [];
        let productsData: Product[] = [];
        let ordersData: Order[] = [];
        let requestsData: OrderRequest[] = [];
        let categoriesData: Category[] = [];

        try {
            // calculated successfully
            addLog("Fetching APIs...");
            const results = await Promise.all([
                tablesAPI.getAll().catch(e => { addLog(`TableErr: ${e.message}`); return [] as APITable[]; }),
                productsAPI.getAll().catch(e => { addLog(`ProdErr: ${e.message}`); return [] as Product[]; }),
                ordersAPI.getAll().catch(e => { addLog(`OrderErr: ${e.message}`); return [] as Order[]; }),
                requestsAPI.getAll().catch(e => { addLog(`ReqErr: ${e.message}`); return [] as OrderRequest[]; }),
                workshopsAPI.getAll().catch(e => { addLog(`WorkshopsErr: ${e.message}`); return [] as Workshop[]; }),
                workshopDefinitionsAPI.getAll().catch(e => { addLog(`DefsErr: ${e.message}`); return [] as any[]; }),
                categoriesAPI.getAll().catch(e => { addLog(`CatErr: ${e.message}`); return [] as Category[]; })
            ]);

            tablesData = results[0];
            productsData = results[1];
            ordersData = results[2];
            requestsData = results[3];
            setWorkshops(results[4]);
            setWorkshopDefinitions(results[5]);
            categoriesData = results[6];
            setCategories(categoriesData);

            addLog(`Fetched: T=${tablesData.length}, P=${productsData.length}, O=${ordersData.length}`);
            addLog(`Fetched: T=${tablesData.length}, P_Total=${productsData.length}, O=${ordersData.length}`);

            // NEW: Fetch POS Sorted Products
            const sortedResp = await productsAPI.getPosSorted().catch(e => { addLog(`SortedErr: ${e.message}`); return { prioritized: [], alphabetical: [] }; });
            setPrioritizedProducts(sortedResp.prioritized);
            setAlphabeticalProducts(sortedResp.alphabetical);
            const allPosProds = (sortedResp.prioritized.length > 0 || sortedResp.alphabetical.length > 0)
                ? [...sortedResp.prioritized, ...sortedResp.alphabetical]
                : productsData;

            setProducts(allPosProds); // Keep 'products' for search/compatibility
            addLog(`Products state set: ${allPosProds.length} items`);
            addLog(`Categories state set: ${categoriesData.length} items`);
            if (allPosProds.length === 0) {
                addLog("CRITICAL: ALL PRODUCTS LIST IS EMPTY!");
            }

            // Calculate Daily Stats via Backend API (Single Source of Truth)
            try {
                const analyticsData = await analyticsAPI.getSummary();
                setDailyStats({
                    totalRevenue: analyticsData.totalRevenue, // Today's revenue
                    totalOrders: analyticsData.totalOrders,   // Today's orders
                    averageOrder: analyticsData.averageOrder,
                    paymentMethods: analyticsData.paymentMethods || { cash: 0, credit: 0, debit: 0 }
                });
                addLog("Analytics loaded");
            } catch (err) {
                addLog(`AnalyticsErr: ${(err as Error).message}`);
                // console.error("Failed to fetch analytics summary:", err);
            }
        } catch (error) {
            console.error('Critical failure loading initial data', error);
        } finally {
            try {
                // Remove loading regardless of success
                // Always generate tables, even if API failed completely
                // Convert API tables to local format
                // Filter for active orders (not completed or cancelled)
                const activeOrders = ordersData ? ordersData.filter(o => o.status !== 'tamamlandı' && o.status !== 'iptal') : [];

                // Filter for pending requests
                const pendingRequests = requestsData ? requestsData.filter(r => r.status === 'pending') : [];

                // Generate Restaurant Tables (1-20)
                const restaurantTablesSource = Array.from({ length: 20 }, (_, i) => i + 1);
                // Generate Workshop Tables (101-110)
                const workshopTablesSource = Array.from({ length: 10 }, (_, i) => i + 101);

                const allTableIds = [...restaurantTablesSource, ...workshopTablesSource, 1000];

                const localTables: LocalTable[] = allTableIds.map(tableNum => {
                    const apiTable = tablesData ? tablesData.find(t => t.number === tableNum) : undefined;

                    // Find active order for this table
                    const tableOrder = activeOrders.find(o => o.tableNumber === tableNum || (tableNum === 1000 && Number(o.tableNumber) === 0));

                    // Find pending requests for this table
                    const tableRequests = pendingRequests.filter(r => r.tableNumber === tableNum);

                    let items: OrderItem[] = [];
                    let paidItems: PaidItem[] = [];
                    let paidTotal: number = 0;
                    let startTime: Date | undefined = undefined;
                    let activeOrderId: number | undefined = undefined;

                    if (tableOrder) {
                        try {
                            const parsedItems = JSON.parse(tableOrder.items);
                            // Ensure items have category (might be missing in older orders)
                            items = parsedItems.map((pi: any) => ({
                                ...pi,
                                uniqueId: pi.uniqueId || generateId(),
                                category: pi.category || 'Genel'
                            }));
                            // Parse paid items
                            try {
                                paidItems = JSON.parse(tableOrder.paidItems || '[]');
                            } catch (e) {
                                paidItems = [];
                            }
                            paidTotal = tableOrder.paidTotal || 0;
                            startTime = new Date(tableOrder.createdAt);
                            activeOrderId = tableOrder.id;
                        } catch (e) {
                            console.error('Error parsing order items:', e);
                        }
                    } else if (apiTable?.status === 'active') {
                        // Fallback to table status if no order found but table is active in DB
                        startTime = new Date(apiTable.lastActive);
                    }

                    return {
                        id: tableNum,
                        status: (activeOrderId || apiTable?.status === 'active' || tableRequests.length > 0) ? 'occupied' : 'empty',
                        items: items,
                        paidItems: paidItems,
                        paidTotal: paidTotal,
                        startTime: startTime,
                        activeOrderId: activeOrderId,
                        pendingRequests: tableRequests,
                        alert: tableRequests.length > 0 // Alert if pending requests
                    };
                });

                setTables(localTables);
                addLog(`Tables set: ${localTables.length}`);

                // Store ALL today's orders for Z-Report (including closed/completed ones)
                // Filter by either creation date OR having a payment today
                const todayStr = new Date().toDateString();
                const todaysOrders = ordersData.filter(o => {
                    if (new Date(o.createdAt).toDateString() === todayStr) return true;
                    try {
                        const payments = JSON.parse(o.payments || '[]');
                        return Array.isArray(payments) && payments.some((p: any) => new Date(p.timestamp || p.date).toDateString() === todayStr);
                    } catch (e) {
                        return false;
                    }
                });
                setAllDailyOrders(todaysOrders);
            } catch (finalError) {
                console.error("Critical error in loadData finally block", finalError);
                addLog(`Finally block crash: ${(finalError as Error).message}`);
                showToast("Veri işleme hatası: " + (finalError as Error).message, 'error');
            }
            addLog("Finished loading.");
            setLoading(false);
        }
    };

    // Lighter refresh function for polling
    const refreshOrdersAndRequests = async () => {
        try {
            const [ordersData, requestsData, analyticsData] = await Promise.all([
                ordersAPI.getAll(),
                requestsAPI.getAll(),
                analyticsAPI.getSummary().catch(() => null)
            ]);

            if (analyticsData) {
                setDailyStats({
                    totalRevenue: analyticsData.totalRevenue || 0,
                    totalOrders: analyticsData.totalOrders || 0,
                    averageOrder: analyticsData.averageOrder || 0,
                    paymentMethods: analyticsData.paymentMethods || { cash: 0, credit: 0, debit: 0 }
                });
            }

            // Refresh allDailyOrders for Z-Report
            const todayStr = new Date().toDateString();
            const todaysOrders = ordersData.filter(o => {
                if (new Date(o.createdAt).toDateString() === todayStr) return true;
                try {
                    const payments = JSON.parse(o.payments || '[]');
                    return Array.isArray(payments) && payments.some((p: any) => new Date(p.timestamp || p.date).toDateString() === todayStr);
                } catch (e) {
                    return false;
                }
            });
            setAllDailyOrders(todaysOrders);

            const activeOrders = ordersData.filter(o => o.status !== 'tamamlandı' && o.status !== 'iptal');
            const pendingRequests = requestsData.filter(r => r.status === 'pending');

            // --- Update Tables ---
            setTables(prevTables => prevTables.map(table => {
                const tableNum = table.id;
                const tableOrder = activeOrders.find(o => o.tableNumber === tableNum || (tableNum === 1000 && Number(o.tableNumber) === 0));
                const tableRequests = pendingRequests.filter(r => r.tableNumber === tableNum);

                let items = table.items;
                let paidItems = table.paidItems;
                let paidTotal = table.paidTotal;
                let startTime = table.startTime;
                let activeOrderId = table.activeOrderId;

                if (tableOrder) {
                    try {
                        const parsedItems = JSON.parse(tableOrder.items);
                        if (JSON.stringify(parsedItems) !== JSON.stringify(table.items) && table.id !== selectedTableId) {
                            items = parsedItems.map((pi: any) => ({
                                ...pi,
                                category: pi.category || 'Genel'
                            }));
                        }
                        try {
                            paidItems = JSON.parse(tableOrder.paidItems || '[]');
                        } catch (e) {
                            paidItems = [];
                        }
                        paidTotal = tableOrder.paidTotal || 0;
                        startTime = new Date(tableOrder.createdAt);
                        activeOrderId = tableOrder.id;
                    } catch (e) { }
                }

                const isOccupied = (activeOrderId || tableRequests.length > 0 || table.status === 'occupied');

                return {
                    ...table,
                    status: isOccupied ? 'occupied' : 'empty',
                    items: items,
                    paidItems: paidItems,
                    paidTotal: paidTotal,
                    startTime: startTime,
                    activeOrderId: activeOrderId,
                    pendingRequests: tableRequests,
                    alert: tableRequests.length > 0
                };
            }));



        } catch (error) {
            console.error('Polling error:', error);
        }
    };

    const selectedTable = tables.find(t => t.id === selectedTableId);

    // --- Actions ---
    const handleTableClick = async (id: number) => {
        const table = tables.find(t => t.id === id);

        // If empty, activate it
        if (table?.status === 'empty') {
            try {
                await tablesAPI.activate(id);
                // We create a fresh local state. 
                // Ideally backend would create an empty "session" or we just track it locally until first order.
                setTables(prev => prev.map(t =>
                    t.id === id ? { ...t, status: 'occupied', startTime: new Date(), items: [], paidItems: [], paidTotal: 0 } : t
                ));
                showToast('Masa açıldı', 'success');
            } catch (error) {
                showToast('Masa açılamadı', 'error');
            }
        }
        // Whether empty (now occupied) or already occupied, open detail view
        // (Previously empty tables did nothing, now they open)
    };

    const closeTable = async (id: number) => {
        const table = tables.find(t => t.id === id);
        if (!table) return;

        // Logic moved to Modal
        setTableToClose(id);
        setShowCloseTableModal(true);
        return;
    };

    // Toggle item checkbox selection


    // Toggle item checkbox selection
    const toggleItemSelection = (uniqueId: string, defaultQty: number = 0) => {
        setSelectedItemIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(uniqueId)) {
                newSet.delete(uniqueId);
            } else {
                newSet.add(uniqueId);
                // Initialize default full quantity for payment
                if (!paymentQuantities[uniqueId]) {
                    setPaymentQty(uniqueId, defaultQty);
                }
            }
            return newSet;
        });
    };

    // Select/Deselect all items
    const toggleSelectAll = () => {
        if (!selectedTable) return;
        // Check filtering logic? Assuming all items in table.items are visible
        if (selectedItemIds.size === selectedTable.items.length) {
            setSelectedItemIds(new Set());
            setPaymentQuantities({});
        } else {
            const allIds = new Set<string>();
            selectedTable.items.forEach(i => {
                if (i.uniqueId) {
                    allIds.add(i.uniqueId);
                    if (!paymentQuantities[i.uniqueId]) {
                        setPaymentQty(i.uniqueId, getRemainingQty(i, selectedTable.paidItems));
                    }
                }
            });
            setSelectedItemIds(allIds);
        }
    };

    const initiatePaySelectedItems = () => {
        if (!selectedTable || !selectedTable.activeOrderId) return;

        // Validation check before opening modal
        const manualQty = parseInt(manualPaymentQty);
        const paymentData = selectedTable.items
            .filter(item => item.uniqueId && selectedItemIds.has(item.uniqueId))
            .map(item => {
                const uid = item.uniqueId!;
                let qty = item.quantity;
                if (!isNaN(manualQty) && manualQty > 0) {
                    qty = manualQty;
                } else if (paymentQuantities[uid] !== undefined) {
                    qty = paymentQuantities[uid];
                }
                return {
                    id: item.id,
                    quantity: Math.min(qty, item.quantity),
                    uniqueId: uid
                };
            });

        if (paymentData.length === 0) {
            showToast('Lütfen ödenecek ürünleri seçin.', 'info');
            return;
        }

        const totalAmount = paymentData.reduce((acc, pd) => {
            const item = selectedTable.items.find(i => i.id === pd.id && i.uniqueId === pd.uniqueId);
            return acc + (item ? item.price * pd.quantity : 0);
        }, 0);

        setPendingPaymentContext({ type: 'selected', tableId: selectedTable.id, totalAmount, paymentData });
        setShowCheckoutConfirmModal(true);
    };

    const initiatePayAllItems = () => {
        if (!selectedTable) return;
        const totalAmount = calculateTotal(selectedTable.items);
        setPendingPaymentContext({ type: 'all', tableId: selectedTable.id, totalAmount });
        setShowCheckoutConfirmModal(true);
    };

    const initiateDiscountForSelectedItems = () => {
        if (!selectedTable || selectedItemIds.size === 0) {
            showToast('Lütfen indirim uygulanacak ürünleri seçin.', 'info');
            return;
        }
        setDiscountRate('');
        setDiscountType('rate');
        setShowDiscountModal(true);
    };

    const applyDiscount = async () => {
        if (!selectedTable || !discountRate) return;
        const discountValue = parseFloat(discountRate);
        if (isNaN(discountValue) || discountValue < 0) {
            showToast('Geçerli bir indirim değeri giriniz.', 'info');
            return;
        }
        if (discountType === 'rate' && discountValue > 100) {
            showToast('Geçerli bir indirim oranı giriniz (0-100).', 'info');
            return;
        }

        const table = tables.find(t => t.id === selectedTable.id);
        if (!table) return;

        const selectedItemsList = table.items.filter(item => item.uniqueId && selectedItemIds.has(item.uniqueId));
        const totalSelectedPrice = selectedItemsList.reduce((sum, item) => {
            const originalPrice = item.originalPrice !== undefined ? item.originalPrice : item.price;
            return sum + (originalPrice * item.quantity);
        }, 0);

        const newItems = table.items.map(item => {
            if (item.uniqueId && selectedItemIds.has(item.uniqueId)) {
                // Use originalPrice if it exists, otherwise use current price as original
                const basePrice = item.originalPrice !== undefined ? item.originalPrice : item.price;

                // If originalPrice is not set, we should set it now to preserve the base price
                const originalPrice = item.originalPrice !== undefined ? item.originalPrice : item.price;

                let newPrice;
                if (discountType === 'rate') {
                    const discountMultiplier = (100 - discountValue) / 100;
                    newPrice = Math.round(originalPrice * discountMultiplier * 100) / 100;
                } else {
                    if (totalSelectedPrice === 0) {
                        newPrice = originalPrice;
                    } else {
                        const proportionRatio = originalPrice / totalSelectedPrice;
                        const itemDiscount = discountValue * proportionRatio;
                        newPrice = Math.round(Math.max(0, originalPrice - itemDiscount) * 100) / 100;
                    }
                }

                return {
                    ...item,
                    price: newPrice,
                    originalPrice: originalPrice
                };
            }
            return item;
        });

        // Optimistic update
        setTables(prev => prev.map(t => t.id === selectedTable.id ? { ...t, items: newItems } : t));
        setShowDiscountModal(false);

        // Sync to backend
        await syncTableItemsToBackend(table.id, table.activeOrderId, newItems);
        showToast('İndirim uygulandı', 'success');
    };

    const removeDiscountFromSelectedItems = async () => {
        if (!selectedTable || selectedItemIds.size === 0) {
            showToast('Lütfen indirimi kaldırılacak ürünleri seçin.', 'info');
            return;
        }

        const table = tables.find(t => t.id === selectedTable.id);
        if (!table) return;

        const newItems = table.items.map(item => {
            if (item.uniqueId && selectedItemIds.has(item.uniqueId)) {
                // Determine the price to revert to
                const revertedPrice = item.originalPrice !== undefined ? item.originalPrice : item.price;

                return {
                    ...item,
                    price: revertedPrice,
                    originalPrice: undefined
                };
            }
            return item;
        });

        // Optimistic update
        setTables(prev => prev.map(t => t.id === selectedTable.id ? { ...t, items: newItems } : t));

        // Sync to backend
        await syncTableItemsToBackend(table.id, table.activeOrderId, newItems);
        showToast('İndirim kaldırıldı', 'success');
    };

    const handleCloseTableAction = async (id: number) => {
        const table = tables.find(t => t.id === id);
        try {
            if (table?.activeOrderId) {
                await ordersAPI.update(table.activeOrderId, {
                    status: 'tamamlandı',
                    deliveryStatus: 'completed'
                });
            } else if (table && table.items.length > 0 && !table.activeOrderId) {
                await ordersAPI.create({
                    tableNumber: id,
                    items: JSON.stringify(table.items),
                    total: calculateTotal(table.items),
                    status: 'tamamlandı',
                    deliveryStatus: 'completed',
                });
            }
            await tablesAPI.deactivate(id);
            if (table?.pendingRequests) {
                await Promise.all(table.pendingRequests.map(r => requestsAPI.decline(r.id)));
            }
            setTables(prev => prev.map(t =>
                t.id === id ? { ...t, status: 'empty', items: [], paidItems: [], paidTotal: 0, startTime: undefined, alert: undefined, activeOrderId: undefined, pendingRequests: [] } : t
            ));
            setSelectedTableId(null);
            showToast('Masa kapatıldı', 'success');
        } catch (e) {
            showToast('Masa kapatılamadı', 'error');
        }
    };

    const processPayment = async (method: 'Nakit' | 'Banka Kartı') => {
        const table = tables.find(t => t.id === pendingPaymentContext?.tableId);
        if (!table || !pendingPaymentContext) return;

        setShowPaymentMethodModal(false);

        if (pendingPaymentContext.type === 'selected') {
            const manualQty = parseInt(manualPaymentQty);
            const paymentData = table.items
                .filter(item => item.uniqueId && selectedItemIds.has(item.uniqueId))
                .map(item => {
                    const uid = item.uniqueId!;
                    let qty = item.quantity;
                    if (!isNaN(manualQty) && manualQty > 0) {
                        qty = manualQty;
                    } else if (paymentQuantities[uid] !== undefined) {
                        qty = paymentQuantities[uid];
                    }
                    return {
                        id: item.id,
                        quantity: Math.min(qty, item.quantity),
                        uniqueId: uid
                    };
                });

            setPayingSelected(true);
            try {
                // Use the selected method
                await ordersAPI.paySelected(table.activeOrderId!, paymentData, method);
                setPayingSelected(false);
                setPaymentQuantities({});
                setSelectedItemIds(new Set());
                setManualPaymentQty('');

                if (pendingPaymentContext.willCloseTable) {
                    await handleCloseTableAction(table.id);
                } else {
                    showToast('Ödeme alındı', 'success');
                    await loadData();
                }
            } catch (error) {
                setPayingSelected(false);
                showToast('Ödeme başarısız: ' + (error as Error).message, 'error');
            }
        } else {
            // Pay All
            setPayingAll(true);
            try {
                if (table.activeOrderId) {
                    await ordersAPI.payAll(table.activeOrderId, method);
                }

                if (pendingPaymentContext.willCloseTable) {
                    await handleCloseTableAction(table.id);
                } else {
                    showToast('Ödeme alındı', 'success');
                }

                await loadData();
            } catch (error) {
                showToast('Toplu ödeme işlemi başarısız: ' + (error as Error).message, 'error');
            } finally {
                setPayingAll(false);
                setSelectedItemIds(new Set());
                setPaymentQuantities({});
            }
        }
        setPendingPaymentContext(null);
    };

    // Merge pending request into the table's items
    const acceptRequest = async (tableId: number, req: OrderRequest) => {
        try {
            await requestsAPI.acknowledge(req.id);

            // Backend `acknowledge` creates a new Order if none exists, or arguably it *should* merge into existing.
            // But looking at server.ts: `acknowledge` creates a NEW Order every time. 
            // This means one table might have MULTIPLE active orders in the backend if we aren't careful.
            // For this UI, let's treat the "Active Order" as the aggregation of all active orders for the table 
            // OR simply re-fetch everything to let the `loadData` logic handle the aggregation (if we supported multiple orders per table).
            // Currently `loadData` finds ONE active order (`activeOrders.find`).
            // Server-side logic for "One Table Analysis" is a bit weak, it creates a new Order for every request.
            // We should probably rely on `loadData` to re-sync.

            await refreshOrdersAndRequests();
            // Force full reload to catch the new order created by acknowledgement
            await loadData();
            showToast('Sipariş onayladı', 'success');
            // UI note: The user will see the items appear in the list.
        } catch (error) {
            showToast('Talep onaylanamadı', 'error');
        }
    };
    const addItemToTable = async (product: Product) => {
        if (!selectedTableId) return;

        const table = tables.find(t => t.id === selectedTableId);
        if (!table) return;

        const newItem: OrderItem = {
            id: product.id,
            uniqueId: generateId(),
            name: product.name,
            price: product.price,
            quantity: 1,
            category: product.category
        };

        let newItems = [...table.items, newItem];

        // Update local state immediately
        setTables(prev => prev.map(t => t.id === selectedTableId ? { ...t, items: newItems } : t));
        setShowProductSelector(false);

        // Sync to backend
        await syncTableItemsToBackend(table.id, table.activeOrderId, newItems);
        showToast('Ürün eklendi', 'success');
    };

    const updateItemQuantity = async (tableId: number, itemId: string, delta: number) => {
        const table = tables.find(t => t.id === tableId);
        if (!table) return;

        const newItems = table.items.map(item => {
            if (item.id === itemId) {
                return { ...item, quantity: Math.max(0, item.quantity + delta) };
            }
            return item;
        }).filter(item => item.quantity > 0);

        setTables(prev => prev.map(t => t.id === tableId ? { ...t, items: newItems } : t));

        await syncTableItemsToBackend(tableId, table.activeOrderId, newItems);
        showToast('Miktar güncellendi', 'success');
    };

    // Helper to sync changes to backend
    const syncTableItemsToBackend = async (tableId: number, activeOrderId: number | undefined, newItems: OrderItem[]) => {
        try {
            if (activeOrderId) {
                // Update existing order
                await ordersAPI.update(activeOrderId, {
                    items: JSON.stringify(newItems),
                    total: calculateTotal(newItems)
                });
            } else {
                // Create new order if we have items
                if (newItems.length > 0) {
                    const newOrder = await ordersAPI.create({
                        tableNumber: tableId,
                        items: JSON.stringify(newItems),
                        total: calculateTotal(newItems),
                        status: 'hazırlanıyor', // Auto-set to preparing if admin adds it?
                        deliveryStatus: 'pending'
                    });

                    // Update local state with the new Order ID so subsequent edits match this order
                    setTables(prev => prev.map(t => t.id === tableId ? { ...t, activeOrderId: newOrder.id } : t));
                }
            }
        } catch (error) {
            console.error('Failed to sync items:', error);
            // Ideally revert optimistic update here on error
        }
    };

    const initiateTransfer = () => {
        if (!selectedTableId || selectedItemIds.size === 0) {
            showToast('Lütfen aktarılacak ürünleri seçin.', 'info');
            return;
        }
        setIsTransferModalOpen(true);
    };

    const executeTransfer = async (targetTableId: number) => {
        if (!selectedTableId || selectedItemIds.size === 0) return;

        const sourceTable = tables.find(t => t.id === selectedTableId);
        let targetTable = tables.find(t => t.id === targetTableId);

        if (!sourceTable || !targetTable) return;

        const itemsToTransferObj = sourceTable.items.filter(i => i.uniqueId && selectedItemIds.has(i.uniqueId));
        if (itemsToTransferObj.length === 0) return;

        if (targetTable.status === 'empty') {
            try {
                await tablesAPI.activate(targetTableId);
                targetTable = { ...targetTable, status: 'occupied', startTime: new Date() };
            } catch (e) {
                showToast('Hedef masa açılamadı', 'error');
                return;
            }
        }

        const updatedSourceItems = sourceTable.items.filter(i => !(i.uniqueId && selectedItemIds.has(i.uniqueId)));
        const updatedTargetItems = [...targetTable.items, ...itemsToTransferObj];

        setIsTransferModalOpen(false);
        setSelectedItemIds(new Set()); // clear selection
        setPaymentQuantities({});

        setTables(prev => prev.map(t => {
            if (t.id === selectedTableId) return { ...t, items: updatedSourceItems };
            if (t.id === targetTableId) return { ...t, items: updatedTargetItems, status: targetTable.status, startTime: targetTable.startTime };
            return t;
        }));

        try {
            await Promise.all([
                syncTableItemsToBackend(sourceTable.id, sourceTable.activeOrderId, updatedSourceItems),
                syncTableItemsToBackend(targetTable.id, targetTable.activeOrderId, updatedTargetItems)
            ]);
            showToast('Ürünler başarıyla aktarıldı', 'success');
        } catch (e) {
            showToast('Aktarım sırasında hata oluştu', 'error');
        }
    };

    const handleToggleIkram = (uniqueId: string) => {
        if (!selectedTable) return;

        const newItems = selectedTable.items.map(item => {
            if (item.uniqueId === uniqueId) {
                const isIkram = !item.isIkram;
                return {
                    ...item,
                    isIkram,
                    price: isIkram ? 0 : (item.originalPrice || item.price),
                    originalPrice: isIkram ? (item.originalPrice || item.price) : item.originalPrice
                };
            }
            return item;
        });

        // Optimistically update
        setTables(prev => prev.map(t => t.id === selectedTable.id ? { ...t, items: newItems } : t));
        syncTableItemsToBackend(selectedTable.id, selectedTable.activeOrderId, newItems);
        showToast('İkram durumu güncellendi', 'success');
    };

    const handleRemoveItem = (uniqueId: string) => {
        if (!selectedTable) return;

        showConfirm(
            'Bu ürünü silmek istediğinize emin misiniz?',
            () => {
                const newItems = selectedTable.items.filter(item => item.uniqueId !== uniqueId);

                setTables(prev => prev.map(t => t.id === selectedTable.id ? { ...t, items: newItems } : t));
                syncTableItemsToBackend(selectedTable.id, selectedTable.activeOrderId, newItems);
                showToast('Ürün silindi', 'success');
            }
        );
    };

    const calculateTotal = (items: OrderItem[]) => {
        return items.reduce((sum, item) => sum + ((item.isIkram ? 0 : item.price) * item.quantity), 0);
    };

    const getFormattedTime = (date?: Date) => {
        if (!date) return '';
        const diff = Math.floor((Date.now() - date.getTime()) / 60000);
        return `${diff} dk`;
    };

    // --- Stats ---
    const activeTables = tables.filter(t => t.status === 'occupied').length;
    // FIXED: Use actual collected revenue from dailyStats instead of open table totals
    const totalRevenue = dailyStats.totalRevenue;
    const totalOrders = tables.reduce((sum, t) => sum + t.items.reduce((acc, i) => acc + i.quantity, 0), 0);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* DEBUG CONSOLE */}
            <div className="bg-black text-green-400 p-2 text-xs font-mono max-h-32 overflow-y-auto mb-2 rounded border border-green-600">
                <div className="font-bold border-b border-green-800 mb-1 flex justify-between">
                    <span>DEBUG MONITOR ({debugLogs.length})</span>
                    <span className="text-white bg-red-600 px-1">PRODS: {products.length} | CATS: {categories.length}</span>
                </div>
                {debugLogs.length === 0 && <div>Waiting for logs...</div>}
                {debugLogs.map((log, i) => (
                    <div key={i}>{log}</div>
                ))}
            </div>

            {/* Header & Stats */}
            <div className="flex-none space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-800">Sipariş & POS Takibi</h2>
                        <p className="text-gray-500 text-sm">Gerçek zamanlı masa yönetimi ve satış noktası</p>
                    </div>
                    <div className="flex gap-2">
                        <a
                            href="/admin/qr"
                            target="_blank"
                            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-500 transition-colors flex items-center gap-2 shadow-sm"
                        >
                            <HiPrinter className="w-5 h-5" />
                            QR Kodları
                        </a>
                        <button
                            onClick={() => setIsReportModalOpen(true)}
                            className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-bold hover:bg-gray-800 transition-colors flex items-center gap-2 shadow-sm"
                        >
                            <HiOutlineListBullet className="w-5 h-5" />
                            Gün Sonu Raporu
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                        <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Aktif Masalar</div>
                        <div className="text-2xl font-bold text-gray-900">{activeTables}/20</div>
                        <div className="text-xs text-green-600 font-medium mt-1">%{(activeTables / 20 * 100).toFixed(0)} Doluluk</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                        <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Anlık Ciro</div>
                        <div className="text-2xl font-bold text-gray-900">₺{totalRevenue}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                        <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Ürün Satışı</div>
                        <div className="text-2xl font-bold text-gray-900">{totalOrders}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                        <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-1">Toplam Ürün</div>
                        <div className="text-2xl font-bold text-gray-900">{products.length}</div>
                    </div>
                </div>
            </div>

            {/* Tables Grid */}
            <div className="flex-1 overflow-y-auto min-h-[400px]">
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <HiOutlineSquares2X2 className="w-5 h-5" />
                    Masalar
                </h3>
                {/* Restaurant Tables Area */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pb-8">
                    {/* Takeaway (Table 1000) - First in Grid */}
                    {tables.filter(t => t.id === 1000).map(table => (
                        <div
                            key={table.id}
                            onClick={() => (table.status === 'occupied' || table.alert) ? setSelectedTableId(table.id) : handleTableClick(table.id)}
                            className={`
                                relative p-4 rounded-xl border-2 transition-all hover:shadow-md select-none aspect-square flex flex-col justify-between group cursor-pointer
                                ${table.status === 'occupied'
                                    ? table.alert
                                        ? 'bg-amber-50 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)] animate-pulse'
                                        : 'bg-white border-brand-primary'
                                    : 'bg-gray-50 border-dashed border-gray-300 hover:border-gray-400 hover:bg-gray-100'
                                }
                            `}
                        >
                            <div className="flex justify-between items-start">
                                <span className={`
                                    w-auto px-2 h-8 flex items-center justify-center rounded-lg font-bold text-sm
                                    ${table.status === 'occupied'
                                        ? 'bg-brand-primary text-white'
                                        : 'bg-gray-200 text-gray-500'}`}>
                                    TAKEAWAY
                                </span>
                                {table.status === 'occupied' && (
                                    <span className="text-xs font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                        {getFormattedTime(table.startTime)}
                                    </span>
                                )}
                            </div>

                            {table.alert && (
                                <div className="absolute top-2 right-2 animate-bounce">
                                    <HiOutlineBell className="w-6 h-6 text-amber-600" />
                                </div>
                            )}

                            {table.status === 'occupied' ? (
                                <>
                                    <div className="flex-1 overflow-hidden flex flex-col min-h-0 mb-8">
                                        <div className="flex justify-between items-baseline mb-2 border-b border-gray-100 pb-2">
                                            <span className="text-xs text-gray-500 font-bold uppercase">Toplam</span>
                                            <span className="text-xl font-bold text-gray-900">
                                                ₺{calculateTotal(table.items)}
                                            </span>
                                        </div>

                                        {/* Order Items Table */}
                                        <div className="flex-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
                                            {table.items.length > 0 ? (
                                                <table className="w-full text-xs">
                                                    <thead className="sticky top-0 bg-white z-10 text-gray-400 font-medium">
                                                        <tr className="border-b border-gray-100">
                                                            <th className="pb-2 text-left w-1/2">Ürün</th>
                                                            <th className="pb-2 text-center">Adet</th>
                                                            <th className="pb-2 text-right">Tutar</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-50 text-gray-600">
                                                        {table.items.flatMap((item, originalIndex) =>
                                                            Array.from({ length: item.quantity }).map((_, splitIndex) => ({
                                                                ...item,
                                                                renderKey: `${item.uniqueId}-${originalIndex}-${splitIndex}`,
                                                                displayQuantity: 1
                                                            }))
                                                        )
                                                            .sort((a, b) => {
                                                                const aName = a.addedBy || 'Misafir';
                                                                const bName = b.addedBy || 'Misafir';
                                                                const aIsAnon = aName === 'Misafir';
                                                                const bIsAnon = bName === 'Misafir';
                                                                if (aIsAnon && !bIsAnon) return -1;
                                                                if (!aIsAnon && bIsAnon) return 1;
                                                                if (!aIsAnon && !bIsAnon) return aName.localeCompare(bName);
                                                                return 0;
                                                            })
                                                            .map((item, idx) => (
                                                                <tr key={item.renderKey || idx} className="group/item">
                                                                    <td className="py-1.5 pr-2 truncate max-w-[80px]" title={item.name}>
                                                                        {item.name}
                                                                    </td>
                                                                    <td className="py-1.5 text-center bg-gray-50/50 rounded text-xs">
                                                                        {item.displayQuantity}
                                                                        {item.addedBy && item.addedBy !== 'Misafir' && (
                                                                            <div className="text-[10px] text-brand-primary font-bold leading-tight mt-0.5 truncate max-w-[50px] mx-auto">
                                                                                {item.addedBy.split(' ')[0]}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-1.5 text-right font-medium text-gray-900">
                                                                        ₺{item.price * item.displayQuantity}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                    </tbody>
                                                </table>
                                            ) : (
                                                <div className="text-xs text-gray-400 italic text-center py-4">Sipariş yok</div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Actions Overlay */}
                                    <div className="absolute inset-x-0 bottom-0 p-2 bg-white/95 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 rounded-b-xl pb-3 pt-3 z-10 border-t border-gray-100">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setSelectedTableId(table.id); }}
                                            className="w-full py-1.5 bg-brand-primary text-white text-xs font-bold rounded hover:bg-brand-primary/90 shadow-sm"
                                        >
                                            Detay Gör
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); closeTable(table.id); }}
                                            className="w-full py-1.5 bg-red-100 text-red-700 text-xs font-bold rounded hover:bg-red-200"
                                        >
                                            Masa Kapat
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="h-full flex items-center justify-center">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleTableClick(table.id); }}
                                        className="px-4 py-2 bg-gray-200 text-gray-600 cursor-pointer text-xs font-bold rounded-lg hover:bg-brand-primary hover:text-white transition-colors"
                                    >
                                        Masa Aç
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}

                    {/* Restaurant Tables (1-99) */}
                    {tables.filter(t => t.id < 100).map(table => (
                        <div
                            key={table.id}
                            onClick={() => (table.status === 'occupied' || table.alert) ? setSelectedTableId(table.id) : handleTableClick(table.id)}
                            className={`
                                relative p-4 rounded-xl border-2 transition-all hover:shadow-md select-none aspect-square flex flex-col justify-between group cursor-pointer
                                ${table.status === 'occupied'
                                    ? table.alert
                                        ? 'bg-amber-50 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)] animate-pulse'
                                        : 'bg-white border-brand-primary'
                                    : 'bg-gray-50 border-dashed border-gray-300 hover:border-gray-400 hover:bg-gray-100'
                                }
                            `}
                        >
                            <div className="flex justify-between items-start">
                                <span className={`
                                    w-8 h-8 flex items-center justify-center rounded-lg font-bold text-sm
                                    ${table.status === 'occupied'
                                        ? 'bg-brand-primary text-white'
                                        : 'bg-gray-200 text-gray-500'}`}>
                                    {table.id}
                                </span>
                                {table.status === 'occupied' && (
                                    <span className="text-xs font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                        {getFormattedTime(table.startTime)}
                                    </span>
                                )}
                            </div>

                            {table.alert && (
                                <div className="absolute top-2 right-2 animate-bounce">
                                    <HiOutlineBell className="w-6 h-6 text-amber-600" />
                                </div>
                            )}

                            {table.status === 'occupied' ? (
                                <>
                                    <div className="flex-1 overflow-hidden flex flex-col min-h-0 mb-8">
                                        <div className="flex justify-between items-baseline mb-2 border-b border-gray-100 pb-2">
                                            <span className="text-xs text-gray-500 font-bold uppercase">Toplam</span>
                                            <span className="text-xl font-bold text-gray-900">
                                                ₺{calculateTotal(table.items)}
                                            </span>
                                        </div>

                                        {/* Order Items Table */}
                                        <div className="flex-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
                                            {table.items.length > 0 ? (
                                                <table className="w-full text-xs">
                                                    <thead className="sticky top-0 bg-white z-10 text-gray-400 font-medium">
                                                        <tr className="border-b border-gray-100">
                                                            <th className="pb-2 text-left w-1/2">Ürün</th>
                                                            <th className="pb-2 text-center">Adet</th>
                                                            <th className="pb-2 text-right">Tutar</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-50 text-gray-600">
                                                        {/* Visual Explosion: Show each unit separately */
                                                            table.items.flatMap((item, originalIndex) =>
                                                                Array.from({ length: item.quantity }).map((_, splitIndex) => ({
                                                                    ...item,
                                                                    renderKey: `${item.uniqueId}-${originalIndex}-${splitIndex}`,
                                                                    displayQuantity: 1
                                                                }))
                                                            )
                                                                // Sort Logic: Anonymous items first, then by User Name A-Z
                                                                .sort((a, b) => {
                                                                    const aName = a.addedBy || 'Misafir';
                                                                    const bName = b.addedBy || 'Misafir';
                                                                    const aIsAnon = aName === 'Misafir';
                                                                    const bIsAnon = bName === 'Misafir';
                                                                    if (aIsAnon && !bIsAnon) return -1;
                                                                    if (!aIsAnon && bIsAnon) return 1;
                                                                    if (!aIsAnon && !bIsAnon) return aName.localeCompare(bName);
                                                                    return 0;
                                                                })
                                                                .map((item, idx) => (
                                                                    <tr key={item.renderKey || idx} className="group/item">
                                                                        <td className="py-1.5 pr-2 truncate max-w-[80px]" title={item.name}>
                                                                            {item.name}
                                                                        </td>
                                                                        <td className="py-1.5 text-center bg-gray-50/50 rounded text-xs">
                                                                            {item.displayQuantity}
                                                                            {item.addedBy && item.addedBy !== 'Misafir' && (
                                                                                <div className="text-[10px] text-brand-primary font-bold leading-tight mt-0.5 truncate max-w-[50px] mx-auto">
                                                                                    {item.addedBy.split(' ')[0]}
                                                                                </div>
                                                                            )}
                                                                        </td>
                                                                        <td className="py-1.5 text-right font-medium text-gray-900">
                                                                            ₺{item.price * item.displayQuantity}
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                    </tbody>
                                                </table>
                                            ) : (
                                                <div className="text-xs text-gray-400 italic text-center py-4">Sipariş yok</div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Actions Overlay */}
                                    <div className="absolute inset-x-0 bottom-0 p-2 bg-white/95 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 rounded-b-xl pb-3 pt-3 z-10 border-t border-gray-100">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setSelectedTableId(table.id); }}
                                            className="w-full py-1.5 bg-brand-primary text-white text-xs font-bold rounded hover:bg-brand-primary/90 shadow-sm"
                                        >
                                            Detay Gör
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); closeTable(table.id); }}
                                            className="w-full py-1.5 bg-red-100 text-red-700 text-xs font-bold rounded hover:bg-red-200"
                                        >
                                            Masa Kapat
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="h-full flex items-center justify-center">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleTableClick(table.id); }}
                                        className="px-4 py-2 bg-gray-200 text-gray-600 cursor-pointer text-xs font-bold rounded-lg hover:bg-brand-primary hover:text-white transition-colors"
                                    >
                                        Masa Aç
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                {/* Workshop Tables Section */}
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2 border-t border-gray-200 pt-8">
                    <HiOutlineSquares2X2 className="w-5 h-5 text-indigo-600" />
                    Workshop Masaları
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pb-20">
                    {tables.filter(t => t.id >= 100 && t.id < 1000).map(table => (
                        <div
                            key={table.id}
                            onClick={() => (table.status === 'occupied' || table.alert) ? setSelectedTableId(table.id) : handleTableClick(table.id)}
                            className={`
                                relative p-4 rounded-xl border-2 transition-all hover:shadow-md select-none aspect-square flex flex-col justify-between group cursor-pointer
                                ${table.status === 'occupied'
                                    ? table.alert
                                        ? 'bg-amber-50 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)] animate-pulse'
                                        : 'bg-white border-indigo-500' // Different border color for Workshop
                                    : 'bg-indigo-50/30 border-dashed border-indigo-200 hover:border-indigo-300 hover:bg-indigo-50'
                                }
                            `}
                        >
                            <div className="flex justify-between items-start">
                                <span className={`
                                    w-auto px-2 h-8 flex items-center justify-center rounded-lg font-bold text-xs
                                    ${table.status === 'occupied'
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-white text-indigo-400 border border-indigo-100'}`}>
                                    WS {table.id % 100}
                                </span>
                                {table.status === 'occupied' && (
                                    <span className="text-xs font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                        {getFormattedTime(table.startTime)}
                                    </span>
                                )}
                            </div>

                            {table.alert && (
                                <div className="absolute top-2 right-2 animate-bounce">
                                    <HiOutlineBell className="w-6 h-6 text-amber-600" />
                                </div>
                            )}

                            {/* Content - Same structure but styled for workshop if needed */}
                            {table.status === 'occupied' ? (
                                <>
                                    <div className="flex-1 overflow-hidden flex flex-col min-h-0 mb-8">
                                        <div className="flex justify-between items-baseline mb-2 border-b border-indigo-100 pb-2">
                                            <span className="text-xs text-indigo-400 font-bold uppercase">Toplam</span>
                                            <span className="text-xl font-bold text-indigo-900">
                                                ₺{calculateTotal(table.items)}
                                            </span>
                                        </div>

                                        <div className="flex-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
                                            {table.items.length > 0 ? (
                                                <table className="w-full text-xs">
                                                    <thead className="sticky top-0 bg-white z-10 text-indigo-300 font-medium">
                                                        <tr className="border-b border-indigo-50">
                                                            <th className="pb-2 text-left w-1/2">Ürün</th>
                                                            <th className="pb-2 text-center">Adet</th>
                                                            <th className="pb-2 text-right">Tutar</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-50 text-gray-600">
                                                        {table.items.flatMap((item, originalIndex) =>
                                                            Array.from({ length: item.quantity }).map((_, splitIndex) => ({
                                                                ...item,
                                                                renderKey: `${item.uniqueId}-${originalIndex}-${splitIndex}`,
                                                                displayQuantity: 1
                                                            }))
                                                        ).sort((a, b) => {
                                                            const aName = a.addedBy || 'Misafir';
                                                            const bName = b.addedBy || 'Misafir';
                                                            const aIsAnon = aName === 'Misafir';
                                                            const bIsAnon = bName === 'Misafir';
                                                            if (aIsAnon && !bIsAnon) return -1;
                                                            if (!aIsAnon && bIsAnon) return 1;
                                                            if (!aIsAnon && !bIsAnon) return aName.localeCompare(bName);
                                                            return 0;
                                                        }).map((item, idx) => (
                                                            <tr key={item.renderKey || idx} className="group/item">
                                                                <td className="py-1.5 pr-2 truncate max-w-[80px]" title={item.name}>
                                                                    {item.name}
                                                                </td>
                                                                <td className="py-1.5 text-center bg-gray-50/50 rounded text-xs">
                                                                    {item.displayQuantity}
                                                                    {item.addedBy && item.addedBy !== 'Misafir' && (
                                                                        <div className="text-[10px] text-brand-primary font-bold leading-tight mt-0.5 truncate max-w-[50px] mx-auto">
                                                                            {item.addedBy.split(' ')[0]}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="py-1.5 text-right font-medium text-gray-900">
                                                                    ₺{item.price * item.displayQuantity}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            ) : (
                                                <div className="text-xs text-indigo-300 italic text-center py-4">Sipariş yok</div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Actions Overlay */}
                                    <div className="absolute inset-x-0 bottom-0 p-2 bg-white/95 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 rounded-b-xl pb-3 pt-3 z-10 border-t border-gray-100">
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setSelectedTableId(table.id); }}
                                            className="w-full py-1.5 bg-indigo-600 text-white text-xs font-bold rounded hover:bg-indigo-700 shadow-sm"
                                        >
                                            Detay Gör
                                        </button>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); closeTable(table.id); }}
                                            className="w-full py-1.5 bg-red-100 text-red-700 text-xs font-bold rounded hover:bg-red-200"
                                        >
                                            Masa Kapat
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="h-full flex items-center justify-center">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleTableClick(table.id); }}
                                        className="px-4 py-2 bg-gray-200 text-gray-600 cursor-pointer text-xs font-bold rounded-lg hover:bg-indigo-600 hover:text-white transition-colors"
                                    >
                                        Masa Aç
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                {!loading && tables.length === 0 && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mt-4" role="alert">
                        <strong className="font-bold">Hata!</strong>
                        <span className="block sm:inline"> Tables array is empty. Init logic failed.</span>
                    </div>
                )}
            </div>

            {/* Table Detail Modal */}
            {
                selectedTable && (
                    <div className="fixed inset-0 z-50 flex justify-end">
                        {/* Backdrop */}
                        <div
                            className="absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity"
                            onClick={() => setSelectedTableId(null)}
                        />

                        {/* Drawer Panel */}
                        <div className="relative w-full max-w-md bg-white shadow-2xl h-full flex flex-col animate-in slide-in-from-right duration-300">
                            {/* Header */}
                            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900">{selectedTable.id === 1000 ? 'Takeaway' : `Masa ${selectedTable.id}`}</h2>
                                    <p className="text-sm text-gray-500">
                                        Adisyon Detayı • {getFormattedTime(selectedTable.startTime)}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setSelectedTableId(null)}
                                    className="p-2 hover:bg-gray-200 rounded-full transition-colors"
                                >
                                    <HiXMark className="w-6 h-6 text-gray-500" />
                                </button>
                            </div>

                            {/* Pending Requests Alert */}
                            {selectedTable.pendingRequests && selectedTable.pendingRequests.length > 0 && (
                                <div className="p-4 bg-amber-50 border-b border-amber-100 space-y-3">
                                    <h3 className="text-sm font-bold text-amber-800 flex items-center gap-2">
                                        <HiOutlineBell className="w-4 h-4" />
                                        Yeni Sipariş Talepleri
                                    </h3>
                                    {selectedTable.pendingRequests.map(req => {
                                        let reqItems: any[] = [];
                                        try { reqItems = JSON.parse(req.items); } catch (e) { }

                                        return (
                                            <div key={req.id} className="bg-white p-3 rounded-lg border border-amber-200 shadow-sm text-sm">
                                                <div className="flex justify-between mb-2 text-gray-500 text-xs">
                                                    <span>{new Date(req.createdAt).toLocaleTimeString()}</span>
                                                    <span className="font-medium text-amber-600">Onay Bekliyor</span>
                                                </div>
                                                <div className="space-y-1 mb-3">
                                                    {reqItems.map((item, idx) => (
                                                        <div key={idx} className="flex justify-between">
                                                            <span>{item.name} <span className="text-gray-400">x{item.quantity}</span></span>
                                                            <span className="font-medium">₺{item.price * item.quantity}</span>
                                                        </div>
                                                    ))}
                                                    <div className="border-t pt-1 flex justify-between font-bold">
                                                        <span>Toplam</span>
                                                        <span>₺{req.total}</span>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => acceptRequest(selectedTable.id, req)}
                                                        className="flex-1 bg-green-500 text-white py-1.5 rounded-lg font-bold text-xs hover:bg-green-600"
                                                    >
                                                        Onayla
                                                    </button>
                                                    <button
                                                        onClick={async () => {
                                                            await requestsAPI.decline(req.id);
                                                            await refreshOrdersAndRequests();
                                                        }}
                                                        className="flex-1 bg-red-100 text-red-600 py-1.5 rounded-lg font-bold text-xs hover:bg-red-200"
                                                    >
                                                        Reddet
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Order Items */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                {/* Paid Items Section */}
                                {selectedTable.paidItems.length > 0 && (
                                    <div className="mb-4">
                                        <h4 className="text-xs font-bold text-green-600 uppercase tracking-wider mb-2 flex items-center gap-1">
                                            <HiOutlineCheckCircle className="w-4 h-4" />
                                            Ödenen Siparişler
                                        </h4>
                                        <div className="space-y-2">
                                            {selectedTable.paidItems.map(item => (
                                                <div key={item.id} className="flex items-center justify-between p-3 bg-green-50 border border-green-100 rounded-xl opacity-60">
                                                    <div className="flex items-center gap-3">
                                                        <HiCheck className="w-5 h-5 text-green-500" />
                                                        <div>
                                                            <div className="font-medium text-gray-500 line-through">{item.name}</div>
                                                            <div className="text-xs text-green-600 font-medium">₺{item.price} x {item.quantity}</div>
                                                        </div>
                                                    </div>
                                                    <span className="font-bold text-green-600">₺{item.price * item.quantity}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Unpaid Items Section */}
                                {selectedTable.items.length === 0 && selectedTable.paidItems.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-2 opacity-60">
                                        <HiOutlineSquares2X2 className="w-12 h-12" />
                                        <p>Henüz onaylanmış sipariş yok</p>
                                    </div>
                                ) : selectedTable.items.length === 0 ? (
                                    <div className="h-32 flex flex-col items-center justify-center text-green-500 space-y-2">
                                        <HiOutlineCheckCircle className="w-12 h-12" />
                                        <p className="font-medium">Tüm siparişler ödendi!</p>
                                    </div>
                                ) : (
                                    <>
                                        {/* Select All Header */}
                                        <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                                            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                                                Ödenecek Siparişler ({selectedTable.items.length})
                                            </h4>
                                            <button
                                                onClick={toggleSelectAll}
                                                className="text-xs text-brand-primary font-medium hover:underline"
                                            >
                                                {selectedItemIds.size === selectedTable.items.length ? 'Seçimi Kaldır' : 'Tümünü Seç'}
                                            </button>
                                        </div>

                                        {/* Visual Explosion for Drawer: Show each unit separately */
                                            selectedTable.items.flatMap((item, originalIndex) => {
                                                const remaining = getRemainingQty(item, selectedTable.paidItems);
                                                if (remaining <= 0) return [];

                                                // Explode based on REMAINING quantity
                                                return Array.from({ length: remaining }).map((_, splitIndex) => ({
                                                    ...item,
                                                    quantity: 1, // Visual split: Treat as 1 unit
                                                    originalQuantity: item.quantity, // Keep track of real quantity if needed
                                                    renderKey: `${item.uniqueId || item.id}-${originalIndex}-${splitIndex}`
                                                }));
                                            }).sort((a, b) => {
                                                const aName = (a as any).addedBy || 'Misafir';
                                                const bName = (b as any).addedBy || 'Misafir';
                                                const aIsAnon = aName === 'Misafir';
                                                const bIsAnon = bName === 'Misafir';
                                                if (aIsAnon && !bIsAnon) return -1;
                                                if (!aIsAnon && bIsAnon) return 1;
                                                if (!aIsAnon && !bIsAnon) return aName.localeCompare(bName);
                                                return 0;
                                            }).map(item => {
                                                // Since we exploded by remaining, remaining effectively is 1 for this row/unit
                                                // const remaining = 1; 

                                                const currentPayQty = (item.uniqueId && paymentQuantities[item.uniqueId] !== undefined)
                                                    ? paymentQuantities[item.uniqueId]
                                                    : 1; // Default to 1 for this visual unit

                                                return (
                                                    <div
                                                        key={item.renderKey}
                                                        className={`flex items-center justify-between p-2 bg-white border rounded-lg shadow-sm transition-all cursor-pointer ${item.uniqueId && selectedItemIds.has(item.uniqueId)
                                                            ? 'border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary/20'
                                                            : 'border-gray-100 hover:border-gray-200'
                                                            }`}
                                                        onClick={() => item.uniqueId && toggleItemSelection(item.uniqueId, item.quantity)}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            {/* Checkbox */}
                                                            <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${item.uniqueId && selectedItemIds.has(item.uniqueId)
                                                                ? 'bg-brand-primary border-brand-primary'
                                                                : 'border-gray-300 hover:border-gray-400'
                                                                }`}>
                                                                {item.uniqueId && selectedItemIds.has(item.uniqueId) && (
                                                                    <HiCheck className="w-3 h-3 text-white" />
                                                                )}
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-1.5">
                                                                    <div className="font-bold text-sm text-gray-900">{item.name}</div>
                                                                    {(item as any).addedBy && (item as any).addedBy !== 'Misafir' && (
                                                                        <span className="text-[9px] bg-brand-primary/10 text-brand-primary px-1 py-0.5 rounded font-bold uppercase">
                                                                            {(item as any).addedBy.split(' ')[0]}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-[11px] text-brand-primary font-medium flex items-center gap-1">
                                                                    {item.originalPrice && item.originalPrice !== item.price && (
                                                                        <span className="text-[9px] text-gray-400 line-through">₺{item.originalPrice}</span>
                                                                    )}
                                                                    <span>₺{item.price}</span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-1">
                                                            <div className="flex items-center gap-0.5 mr-1">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        item.uniqueId && handleToggleIkram(item.uniqueId);
                                                                    }}
                                                                    className={`p-1.5 rounded-md transition-colors ${item.isIkram
                                                                        ? 'bg-orange-100 text-orange-600 hover:bg-orange-200'
                                                                        : 'text-gray-400 hover:bg-gray-100 hover:text-gray-600'
                                                                        }`}
                                                                    title="İkram"
                                                                >
                                                                    <HiGift className="w-4 h-4" />
                                                                </button>
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        item.uniqueId && handleRemoveItem(item.uniqueId);
                                                                    }}
                                                                    className="p-1.5 rounded-md text-gray-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                                                                    title="Sil"
                                                                >
                                                                    <HiOutlineTrash className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                            <span className="font-bold text-sm text-gray-900 min-w-[50px] text-right">
                                                                {item.isIkram ? (
                                                                    <span className="text-orange-600 text-xs">İKRAM</span>
                                                                ) : (
                                                                    `₺${item.price * currentPayQty}`
                                                                )}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                    </>
                                )}
                            </div>

                            {/* Actions Area */}
                            <div className="p-3 border-t border-gray-100 space-y-2 bg-gray-50 flex-none">
                                <div className="flex gap-2">
                                    {/* Ürün Ekle - Ana Aksiyon */}
                                    <button
                                        onClick={() => setShowProductSelector(true)}
                                        className="flex-[2] py-2 bg-gray-900 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-gray-800 transition-colors shadow-sm"
                                    >
                                        <HiOutlinePlus className="w-4 h-4" />
                                        Ürün Ekle
                                    </button>
                                    <button
                                        onClick={() => {
                                            setSelectedTableId(null);
                                            setSelectedItemIds(new Set());
                                            setPaymentQuantities({});
                                        }}
                                        className="flex-[1] py-2 bg-gray-200 text-gray-700 font-bold rounded-lg text-sm hover:bg-gray-300 transition-colors"
                                    >
                                        Kapat
                                    </button>
                                </div>

                                <div className="bg-white p-3 rounded-lg border border-gray-200 space-y-2">
                                    {/* Özet Bilgiler */}
                                    <div className="flex flex-col gap-1 pb-2 border-b border-gray-100">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-gray-500 font-medium">Sipariş Toplamı</span>
                                            <span className="font-bold text-gray-900">₺{(calculateTotal(selectedTable.items) + (selectedTable.paidTotal || 0)).toFixed(2)}</span>
                                        </div>

                                        {selectedTable.paidTotal > 0 && (
                                            <div className="flex justify-between items-center text-xs text-green-600">
                                                <span className="flex items-center gap-1 font-medium">
                                                    <HiOutlineCheckCircle className="w-3 h-3" />
                                                    Ödenen
                                                </span>
                                                <span className="font-bold">₺{selectedTable.paidTotal.toFixed(2)}</span>
                                            </div>
                                        )}

                                        <div className="flex justify-between items-center mt-0.5">
                                            <span className="text-sm font-bold text-gray-800">Kalan Tutar</span>
                                            <span className="text-lg font-black text-red-600">₺{calculateTotal(selectedTable.items).toFixed(2)}</span>
                                        </div>
                                    </div>

                                    {/* Aksiyon Butonları */}
                                    <div className="flex flex-col gap-2">
                                        {/* Seçili Ürün İşlemleri - Çok daha kompakt grid */}
                                        <div className="grid grid-cols-4 gap-1.5">
                                            <button
                                                onClick={initiatePaySelectedItems}
                                                disabled={selectedItemIds.size === 0 || payingSelected}
                                                className={`py-1.5 px-1 text-[10px] font-bold rounded transition-all flex flex-col items-center justify-center gap-0.5 border ${selectedItemIds.size > 0
                                                    ? 'border-brand-primary text-brand-primary bg-brand-primary/5 hover:bg-brand-primary/10'
                                                    : 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                    }`}
                                                title="Seçileni Öde"
                                            >
                                                <HiOutlineCurrencyDollar className="w-4 h-4" />
                                                Seçileni Öde
                                            </button>

                                            <button
                                                onClick={initiateTransfer}
                                                disabled={selectedItemIds.size === 0 || payingSelected}
                                                className={`py-1.5 px-1 text-[10px] font-bold rounded transition-all flex flex-col items-center justify-center gap-0.5 border ${selectedItemIds.size > 0
                                                    ? 'border-blue-400 text-blue-500 bg-blue-50 hover:bg-blue-100'
                                                    : 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                    }`}
                                                title="Aktar"
                                            >
                                                <HiOutlineArrowRightOnRectangle className="w-4 h-4" />
                                                Aktar
                                            </button>

                                            <button
                                                onClick={initiateDiscountForSelectedItems}
                                                disabled={selectedItemIds.size === 0 || payingSelected}
                                                className={`py-1.5 px-1 text-[10px] font-bold rounded transition-all flex flex-col items-center justify-center gap-0.5 border ${selectedItemIds.size > 0
                                                    ? 'border-orange-400 text-orange-500 bg-orange-50 hover:bg-orange-100'
                                                    : 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                    }`}
                                                title="İndirim"
                                            >
                                                <HiOutlineCurrencyDollar className="w-4 h-4" />
                                                İndirim
                                            </button>

                                            <button
                                                onClick={removeDiscountFromSelectedItems}
                                                disabled={selectedItemIds.size === 0 || payingSelected}
                                                className={`py-1.5 px-0.5 text-[10px] font-bold rounded transition-all flex flex-col items-center justify-center gap-0.5 border ${selectedItemIds.size > 0
                                                    ? 'border-red-400 text-red-500 bg-red-50 hover:bg-red-100'
                                                    : 'border-gray-100 text-gray-300 cursor-not-allowed'
                                                    }`}
                                                title="İndr. Kaldır"
                                            >
                                                <HiOutlineTrash className="w-4 h-4" />
                                                İndr. Kaldır
                                            </button>
                                        </div>

                                        {/* Toplu Öde */}
                                        <button
                                            onClick={initiatePayAllItems}
                                            disabled={payingAll || (selectedTable.items.length === 0 && selectedTable.paidTotal === 0)}
                                            className="w-full py-2.5 bg-green-500 text-white font-bold rounded-lg hover:bg-green-600 transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:grayscale text-sm"
                                        >
                                            <HiOutlineCheckCircle className="w-5 h-5" />
                                            {payingAll ? 'İşlem...' : 'TOPLU ÖDE / KAPAT'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Product Selector Overlay */}
                            {showProductSelector && (
                                <div className="absolute inset-x-0 bottom-0 top-20 bg-white rounded-t-2xl shadow-2xl z-20 flex flex-col animate-in slide-in-from-bottom duration-300">
                                    <div className="p-4 border-b border-gray-100 flex flex-col gap-4 bg-gray-50/50">
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-bold text-lg whitespace-nowrap">Ürün Ekle</h3>
                                            <button onClick={() => { setShowProductSelector(false); setSearchTerm(""); setPosCategory("Sık Kullanılanlar"); }} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors">
                                                <HiXMark className="w-5 h-5" />
                                            </button>
                                        </div>

                                        <div className="flex flex-col gap-4">
                                            {/* MAIN TABS */}
                                            <div className="flex gap-2 p-1 bg-gray-200/50 rounded-xl">
                                                <button onClick={() => { setPosMainTab('Menu'); setPosCategory('Sık Kullanılanlar'); }} className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${posMainTab === 'Menu' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>Menü</button>
                                                <button onClick={() => { setPosMainTab('Atölyeler'); setPosCategory('Tümü'); }} className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${posMainTab === 'Atölyeler' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>Atölyeler</button>
                                                <button onClick={() => { setPosMainTab('Ürünler'); setPosCategory('Tümü'); }} className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all ${posMainTab === 'Ürünler' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>Ürünler</button>
                                            </div>

                                            {(posMainTab === 'Menu' || posMainTab === 'Ürünler') && (
                                                <>
                                                    {/* Search box on top (full width) */}
                                                    <div className="relative w-full">
                                                        <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                        <input
                                                            type="text"
                                                            placeholder="Ürün ara..."
                                                            value={searchTerm}
                                                            onChange={(e) => setSearchTerm(e.target.value)}
                                                            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-primary outline-none shadow-sm"
                                                        />
                                                    </div>

                                                    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                                                        {(() => {
                                                            const menuCategories = categories.filter(c => c.type === 'menu').map(c => (c.name || '').trim().toLocaleLowerCase('tr-TR'));
                                                            const urunlerCategories = categories.filter(c => c.type === 'urunler').map(c => (c.name || '').trim().toLocaleLowerCase('tr-TR'));

                                                            const isMenuProduct = (p: Product) => {
                                                                const pCat = (p.category || '').trim().toLocaleLowerCase('tr-TR');
                                                                if (menuCategories.includes(pCat)) return true;
                                                                if (urunlerCategories.includes(pCat)) return false;
                                                                return true; // Default to menu for unknown categories
                                                            };

                                                            const activeProducts = products.filter(p => posMainTab === 'Ürünler' ? !isMenuProduct(p) : isMenuProduct(p));

                                                            const categoriesInTab = categories.filter(c => posMainTab === 'Ürünler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name);
                                                            const rawProductCategories = Array.from(new Set(activeProducts.map(p => (p.category || '').trim())));
                                                            // Filter for unique categories case-insensitively
                                                            const actualProductCategories: string[] = [];
                                                            const seenCats = new Set<string>();
                                                            for (const cat of rawProductCategories) {
                                                                const normalized = cat.toLocaleLowerCase('tr-TR');
                                                                if (!seenCats.has(normalized)) {
                                                                    seenCats.add(normalized);
                                                                    actualProductCategories.push(cat);
                                                                }
                                                            }

                                                            const uniqueCategories = [
                                                                ...categoriesInTab.filter(c => actualProductCategories.some(pc => pc.toLocaleLowerCase('tr-TR') === (c || '').trim().toLocaleLowerCase('tr-TR'))),
                                                                ...actualProductCategories.filter(pc => !categoriesInTab.some(c => (c || '').trim().toLocaleLowerCase('tr-TR') === pc.toLocaleLowerCase('tr-TR')))
                                                            ];

                                                            const tabs = posMainTab === 'Menu' ? ['Sık Kullanılanlar', 'Tümü', ...uniqueCategories] : ['Tümü', ...uniqueCategories];

                                                            return tabs.map(category => (
                                                                <button
                                                                    key={category}
                                                                    onClick={() => {
                                                                        setPosCategory(category);
                                                                        if (category === 'Sık Kullanılanlar') {
                                                                            document.getElementById('pos-products-container')?.scrollTo({ top: 0, behavior: 'smooth' });
                                                                        } else {
                                                                            const el = document.getElementById(`pos-category-${category}`);
                                                                            if (el) {
                                                                                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                                            }
                                                                        }
                                                                    }}
                                                                    className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all border-2 ${posCategory === category
                                                                        ? 'bg-brand-primary text-white border-brand-primary shadow-md shadow-brand-primary/20 scale-105'
                                                                        : 'bg-white text-gray-600 border-gray-100 hover:border-gray-200'
                                                                        }`}
                                                                >
                                                                    {category.toUpperCase()}
                                                                </button>
                                                            ));
                                                        })()}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    <div id="pos-products-container" className="flex-1 overflow-y-auto p-4 space-y-8 pb-10">
                                        {(posMainTab === 'Menu' || posMainTab === 'Ürünler') && (
                                            <>
                                                {/* Prioritized Section */}
                                                {posMainTab === 'Menu' && prioritizedProducts.length > 0 && !searchTerm && (
                                                    <div id="pos-category-Sık Kullanılanlar" className="scroll-mt-4 pb-6">
                                                        <h4 className="border-l-4 border-brand-primary pl-2 text-sm font-bold text-gray-800 uppercase tracking-wide mb-3 flex items-center gap-1.5 opacity-90">
                                                            Sık Kullanılanlar / Popüler
                                                        </h4>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                            {prioritizedProducts.map(product => (
                                                                <button
                                                                    key={`pri-${product.id}`}
                                                                    onClick={() => {
                                                                        addItemToTable(product);
                                                                        setShowProductSelector(false);
                                                                    }}
                                                                    className="p-4 bg-white border border-gray-200 rounded-2xl hover:border-brand-primary hover:shadow-lg hover:-translate-y-1 text-left transition-all duration-300 group flex flex-col justify-between h-full relative overflow-hidden"
                                                                >
                                                                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-primary to-brand-primary/50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                                                    <div>
                                                                        <div className="font-bold text-gray-900 group-hover:text-brand-primary transition-colors text-base line-clamp-2">{product.name}</div>
                                                                        <div className="text-xs text-brand-primary/80 mt-1.5 font-medium uppercase tracking-wider">{product.category}</div>
                                                                    </div>
                                                                    <div className="text-brand-primary font-black mt-4 text-lg">₺{product.price}</div>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Categories Section */}
                                                <div className="space-y-8">
                                                    {(() => {
                                                        const menuCategories = categories.filter(c => c.type === 'menu').map(c => (c.name || '').trim().toLocaleLowerCase('tr-TR'));
                                                        const urunlerCategories = categories.filter(c => c.type === 'urunler').map(c => (c.name || '').trim().toLocaleLowerCase('tr-TR'));

                                                        const isMenuProduct = (p: Product) => {
                                                            const pCat = (p.category || '').trim().toLocaleLowerCase('tr-TR');
                                                            if (menuCategories.includes(pCat)) return true;
                                                            if (urunlerCategories.includes(pCat)) return false;
                                                            return true; // Default to menu for unknown categories
                                                        };

                                                        const activeProducts = products.filter(p => posMainTab === 'Ürünler' ? !isMenuProduct(p) : isMenuProduct(p));
                                                        const searchFiltered = activeProducts.filter(p => p.name.toLocaleLowerCase('tr-TR').includes(searchTerm.toLocaleLowerCase('tr-TR')));

                                                        const filteredProducts = searchFiltered;

                                                        const actualProductCategories: string[] = [];
                                                        const seenCats = new Set<string>();
                                                        const rawProductCategories = Array.from(new Set(filteredProducts.map(p => (p.category || '').trim())));
                                                        for (const cat of rawProductCategories) {
                                                            const normalized = cat.toLocaleLowerCase('tr-TR');
                                                            if (!seenCats.has(normalized)) {
                                                                seenCats.add(normalized);
                                                                actualProductCategories.push(cat);
                                                            }
                                                        }

                                                        const categoriesInTab = categories.filter(c => posMainTab === 'Ürünler' ? c.type !== 'menu' : c.type === 'menu').map(c => c.name);

                                                        const uniqueCategories = [
                                                            ...categoriesInTab.filter(c => actualProductCategories.some(pc => pc.toLocaleLowerCase('tr-TR') === (c || '').trim().toLocaleLowerCase('tr-TR'))),
                                                            ...actualProductCategories.filter(pc => !categoriesInTab.some(c => (c || '').trim().toLocaleLowerCase('tr-TR') === pc.toLocaleLowerCase('tr-TR')))
                                                        ];

                                                        if (searchTerm && filteredProducts.length === 0) {
                                                            return (
                                                                <div className="text-center py-12">
                                                                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                                                        <HiOutlineMagnifyingGlass className="w-8 h-8 text-gray-300" />
                                                                    </div>
                                                                    <p className="text-gray-400 font-medium">Aramaya uygun ürün bulunamadı.</p>
                                                                </div>
                                                            );
                                                        }

                                                        return uniqueCategories.map(category => {
                                                            const categoryProducts = filteredProducts.filter(p => (p.category || '').trim().toLocaleLowerCase('tr-TR') === (category || '').trim().toLocaleLowerCase('tr-TR'));

                                                            return (
                                                                <div key={category} id={`pos-category-${category}`} className="scroll-mt-4 text-left border-b border-gray-50 pb-6 last:border-0 pt-2">
                                                                    <h4 className="border-l-4 border-brand-primary pl-3 text-xs font-black text-gray-400 uppercase tracking-widest mb-4 mt-2">
                                                                        {category}
                                                                    </h4>
                                                                    {categoryProducts.length > 0 ? (
                                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                                            {categoryProducts.map(product => (
                                                                                <button
                                                                                    key={product.id}
                                                                                    onClick={() => {
                                                                                        addItemToTable(product);
                                                                                        setShowProductSelector(false);
                                                                                    }}
                                                                                    className="p-4 bg-white border border-gray-200 rounded-2xl hover:border-brand-primary hover:shadow-lg hover:-translate-y-1 text-left transition-all duration-300 group flex flex-col justify-between h-full relative overflow-hidden"
                                                                                >
                                                                                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-primary to-brand-primary/50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                                                                    <div>
                                                                                        <div className="font-bold text-gray-900 group-hover:text-brand-primary transition-colors text-base line-clamp-2">{product.name}</div>
                                                                                        <div className="text-xs text-brand-primary/80 mt-1.5 font-medium uppercase tracking-wider">{product.category}</div>
                                                                                    </div>
                                                                                    <div className="text-brand-primary font-black mt-4 text-lg">₺{product.price}</div>
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    ) : (
                                                                        <p className="text-xs text-gray-400 italic">Bu kategoride henüz ürün yok.</p>
                                                                    )}
                                                                </div>
                                                            );
                                                        });
                                                    })()}
                                                </div>
                                            </>
                                        )}

                                        {posMainTab === 'Atölyeler' && (
                                            <div className="space-y-8">
                                                {/* Workshop Packages */}
                                                {workshopDefinitions.length > 0 && (
                                                    <div className="pb-6 border-b border-gray-50">
                                                        <h4 className="border-l-4 border-brand-primary pl-2 text-sm font-bold text-gray-800 uppercase tracking-wide mb-4 opacity-90">
                                                            Aylık Atölye Paketleri
                                                        </h4>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                            {workshopDefinitions.filter(def => {
                                                                const today = new Date();
                                                                today.setHours(0, 0, 0, 0);
                                                                const related = workshops.filter(w => w.definitionId === def.id || w.title === def.name);
                                                                const upcoming = related.filter(w => new Date(w.date) >= today);
                                                                if (related.length > 0 && upcoming.length === 0) return false;

                                                                if (def.schedules && def.schedules.length > 0) {
                                                                    const hasDates = def.schedules.some((s: any) => !!s.date);
                                                                    if (hasDates) {
                                                                        const hasUpcomingDate = def.schedules.some((s: any) => s.date && new Date(s.date) >= today);
                                                                        if (!hasUpcomingDate) return false;
                                                                    }
                                                                }
                                                                return true;
                                                            }).map(def => (
                                                                <button
                                                                    key={`def-${def.id}`}
                                                                    onClick={() => {
                                                                        addItemToTable({
                                                                            id: def.id,
                                                                            name: def.name,
                                                                            price: def.price,
                                                                            category: 'Atölye Paketi',
                                                                            image: def.image || ''
                                                                        });
                                                                        setShowProductSelector(false);
                                                                    }}
                                                                    className="p-4 bg-indigo-50/30 border border-indigo-100 rounded-2xl hover:border-indigo-400 hover:shadow-lg hover:-translate-y-1 text-left transition-all duration-300 group flex flex-col justify-between h-full relative overflow-hidden"
                                                                >
                                                                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 to-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                                                    <div>
                                                                        <div className="font-bold text-indigo-950 group-hover:text-indigo-700 transition-colors text-base line-clamp-2">{def.name}</div>
                                                                        <div className="text-xs text-indigo-600/80 mt-1.5 font-medium uppercase tracking-wider">Atölye Paketi</div>
                                                                    </div>
                                                                    <div className="text-indigo-700 font-black mt-4 text-lg">₺{def.price}</div>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Single Sessions */}
                                                {workshops.filter(w => (w.status === 'active' || w.status === 'published' || w.status === 'available' || !w.status) && new Date(w.date) >= new Date(new Date().setHours(0, 0, 0, 0))).length > 0 && (
                                                    <div className="pb-6">
                                                        <h4 className="border-l-4 border-brand-primary pl-2 text-sm font-bold text-gray-800 uppercase tracking-wide mb-4 opacity-90">
                                                            Yaklaşan Tekil Atölyeler
                                                        </h4>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                            {workshops.filter(w => (w.status === 'active' || w.status === 'published' || w.status === 'available' || !w.status) && new Date(w.date) >= new Date(new Date().setHours(0, 0, 0, 0))).slice(0, 15).map(workshop => {
                                                                const dateItem = workshop.date ? new Date(workshop.date) : new Date();
                                                                const dateStr = !isNaN(dateItem.getTime()) ? dateItem.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '---';
                                                                return (
                                                                    <button
                                                                        key={`ws-${workshop.id}`}
                                                                        onClick={() => {
                                                                            addItemToTable({
                                                                                id: workshop.id,
                                                                                name: `${workshop.title} (${dateStr})`,
                                                                                price: workshop.price,
                                                                                category: 'Atölye',
                                                                                image: workshop.image || ''
                                                                            });
                                                                            setShowProductSelector(false);
                                                                        }}
                                                                        className="p-4 bg-white border border-gray-200 rounded-2xl hover:border-brand-primary hover:shadow-lg hover:-translate-y-1 text-left transition-all duration-300 group flex flex-col justify-between h-full relative overflow-hidden"
                                                                    >
                                                                        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-primary to-brand-primary/50 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                                                        <div>
                                                                            <div className="font-bold text-gray-900 group-hover:text-brand-primary transition-colors text-base line-clamp-2">{workshop.title}</div>
                                                                            <div className="text-sm text-gray-500 mt-1.5 font-medium">🗓 {dateStr} • ⏰ {workshop.time}</div>
                                                                        </div>
                                                                        <div className="text-brand-primary font-black mt-4 text-lg">₺{workshop.price}</div>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}

                                                {workshopDefinitions.filter(def => {
                                                    const today = new Date();
                                                    today.setHours(0, 0, 0, 0);
                                                    const related = workshops.filter(w => w.definitionId === def.id || w.title === def.name);
                                                    const upcoming = related.filter(w => new Date(w.date) >= today);
                                                    if (related.length > 0 && upcoming.length === 0) return false;

                                                    if (def.schedules && def.schedules.length > 0) {
                                                        const hasDates = def.schedules.some((s: any) => !!s.date);
                                                        if (hasDates) {
                                                            const hasUpcomingDate = def.schedules.some((s: any) => s.date && new Date(s.date) >= today);
                                                            if (!hasUpcomingDate) return false;
                                                        }
                                                    }
                                                    return true;
                                                }).length === 0 && workshops.filter(w => (w.status === 'active' || w.status === 'published' || w.status === 'available' || !w.status) && new Date(w.date) >= new Date(new Date().setHours(0, 0, 0, 0))).length === 0 && (
                                                        <div className="text-center py-12">
                                                            <p className="text-gray-400 font-medium">Yaklaşan aktif atölye veya paket bulunamadı.</p>
                                                        </div>
                                                    )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div >
                )
            }

            {/* End of Day Report Modal */}
            {
                isReportModalOpen && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                            {/* Modal Header */}
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">GÜN SONU RAPORU</h3>
                                    <p className="text-sm text-gray-500">
                                        {new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setIsReportModalOpen(false)}
                                    className="text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <HiXMark className="w-6 h-6" />
                                </button>
                            </div>

                            {/* Report Content */}
                            <div id="print-area" className="p-6 space-y-8 overflow-y-auto">
                                {/* Summary Cards */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                                        <div className="text-xs font-bold text-blue-600 uppercase mb-1">Toplam Ciro</div>
                                        <div className="text-2xl font-bold text-gray-900">₺{(dailyStats.totalRevenue || 0).toFixed(2)}</div>
                                    </div>
                                    <div className="p-4 bg-purple-50 rounded-xl border border-purple-100">
                                        <div className="text-xs font-bold text-purple-600 uppercase mb-1">Toplam Sipariş</div>
                                        <div className="text-2xl font-bold text-gray-900">{(dailyStats.totalOrders || 0).toString()}</div>
                                    </div>
                                    <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
                                        <div className="text-xs font-bold text-amber-600 uppercase mb-1">Ort. Sepet</div>
                                        <div className="text-2xl font-bold text-gray-900">₺{(dailyStats.averageOrder || 0).toFixed(2)}</div>
                                    </div>
                                    <div className="p-4 bg-green-50 rounded-xl border border-green-100">
                                        <div className="text-xs font-bold text-green-600 uppercase mb-1">Ödeme Dağılımı</div>
                                        <div className="text-[11px] font-medium text-gray-900 mt-1 flex justify-between">
                                            <span>Nakit:</span> <span>₺{(dailyStats.paymentMethods?.cash || 0).toFixed(2)}</span>
                                        </div>
                                        <div className="text-[11px] font-medium text-gray-900 flex justify-between">
                                            <span>Kredi K.:</span> <span>₺{(dailyStats.paymentMethods?.credit || 0).toFixed(2)}</span>
                                        </div>
                                        <div className="text-[11px] font-medium text-gray-900 flex justify-between">
                                            <span>Banka K.:</span> <span>₺{(dailyStats.paymentMethods?.debit || 0).toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Detailed Breakdown Section (Placeholder for future) */}
                                <div className="border-t border-gray-100 pt-6">
                                    <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                                        <HiOutlineCurrencyDollar className="w-5 h-5 text-gray-400" />
                                        Satış Özeti
                                    </h4>
                                    <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-600">
                                        <p>Bu rapor gün içindeki tüm tamamlanmış ve aktif siparişlerin özetini içerir. İptal edilen siparişler hesaplamalara dahil edilmemiştir.</p>
                                    </div>
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="p-6 border-t border-gray-100 flex justify-end gap-3 bg-gray-50">
                                <button
                                    onClick={() => setIsReportModalOpen(false)}
                                    className="px-6 py-2.5 font-bold text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-lg transition-colors"
                                >
                                    Kapat
                                </button>
                                <button
                                    onClick={() => {
                                        const printContent = document.getElementById('print-area');
                                        const win = window.open('', '', 'height=700,width=1000');
                                        if (win && printContent) {
                                            win.document.write('<html><head><title>Gün Sonu Raporu</title>');
                                            win.document.write('<link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">'); // Simple Tailwind CDN for print style
                                            win.document.write('</head><body class="p-8">');
                                            win.document.write('<h1 class="text-2xl font-bold mb-4">MODART - Gün Sonu Raporu</h1>');
                                            win.document.write(`<p class="mb-8 text-gray-500">${new Date().toLocaleString('tr-TR')}</p>`);
                                            win.document.write(printContent.innerHTML);
                                            win.document.write('</body></html>');
                                            win.document.close();
                                            win.print();
                                        }
                                    }}
                                    className="px-6 py-2.5 bg-brand-primary text-white font-bold rounded-lg hover:bg-brand-primary/90 flex items-center gap-2 shadow-lg shadow-brand-primary/30"
                                >
                                    <HiOutlineCheckCircle className="w-5 h-5" />
                                    Raporu Yazdır
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Close Table Confirmation Modal */}
            {
                showCloseTableModal && tableToClose !== null && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                        {closeTableModalMode === 'payment_success' ? (
                            /* Payment Success Design */
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                                <div className="p-6 text-center border-b border-gray-100 bg-green-50/50">
                                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                                        <HiCheck className="w-8 h-8 text-green-600" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-1">Ödeme Başarılı!</h3>
                                    <p className="text-gray-500 text-sm">
                                        Ödeme işlemi başarıyla tamamlandı. Masayı kapatmak ister misiniz?
                                    </p>
                                </div>
                                <div className="p-4 bg-white flex gap-3">
                                    <button
                                        onClick={() => {
                                            setShowCloseTableModal(false);
                                            setTableToClose(null);
                                        }}
                                        className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors"
                                    >
                                        Hayır
                                    </button>
                                    <button
                                        onClick={async () => {
                                            if (tableToClose) {
                                                const id = tableToClose;
                                                const table = tables.find(t => t.id === id);
                                                try {
                                                    await tablesAPI.deactivate(id);
                                                    if (table?.pendingRequests) {
                                                        await Promise.all(table.pendingRequests.map(r => requestsAPI.decline(r.id)));
                                                    }
                                                    setTables(prev => prev.map(t =>
                                                        t.id === id ? { ...t, status: 'empty', items: [], paidItems: [], paidTotal: 0, startTime: undefined, alert: undefined, activeOrderId: undefined, pendingRequests: [] } : t
                                                    ));
                                                    setSelectedTableId(null);
                                                    showToast('Masa kapatıldı', 'success');
                                                } catch (e) {
                                                    showToast('Masa kapatılamadı', 'error');
                                                }
                                            }
                                            setShowCloseTableModal(false);
                                            setTableToClose(null);
                                        }}
                                        className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-green-600/20 flex items-center justify-center gap-2"
                                    >
                                        <HiXMark className="w-5 h-5" />
                                        Evet
                                    </button>
                                </div>
                            </div>
                        ) : (
                            /* Confirm Close Design */
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                                <div className="p-6 text-center bg-red-50">
                                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <HiOutlineTrash className="w-8 h-8 text-red-600" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-2">Masayı Kapat?</h3>
                                    <p className="text-gray-500 text-sm">
                                        Bu masayı kapatmak istediğinize emin misiniz?
                                    </p>
                                </div>
                                <div className="p-4 bg-white border-t border-gray-100 flex gap-3">
                                    <button
                                        onClick={() => {
                                            setShowCloseTableModal(false);
                                            setTableToClose(null);
                                            setCloseTableModalMode('confirm_close');
                                        }}
                                        className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors"
                                    >
                                        İptal
                                    </button>
                                    <button
                                        onClick={async () => {
                                            if (tableToClose) {
                                                const id = tableToClose;
                                                const table = tables.find(t => t.id === id);
                                                try {
                                                    if (table?.activeOrderId) {
                                                        await ordersAPI.update(table.activeOrderId, {
                                                            status: 'tamamlandı',
                                                            deliveryStatus: 'completed'
                                                        });
                                                    } else if (table && table.items.length > 0 && !table.activeOrderId) {
                                                        await ordersAPI.create({
                                                            tableNumber: id,
                                                            items: JSON.stringify(table.items),
                                                            total: calculateTotal(table.items),
                                                            status: 'tamamlandı',
                                                            deliveryStatus: 'completed',
                                                        });
                                                    }
                                                    await tablesAPI.deactivate(id);
                                                    if (table?.pendingRequests) {
                                                        await Promise.all(table.pendingRequests.map(r => requestsAPI.decline(r.id)));
                                                    }
                                                    setTables(prev => prev.map(t =>
                                                        t.id === id ? { ...t, status: 'empty', items: [], paidItems: [], paidTotal: 0, startTime: undefined, alert: undefined, activeOrderId: undefined, pendingRequests: [] } : t
                                                    ));
                                                    setSelectedTableId(null);
                                                    showToast('Masa kapatıldı', 'success');
                                                } catch (e) {
                                                    showToast('Masa kapatılamadı', 'error');
                                                }
                                            }
                                            setShowCloseTableModal(false);
                                            setTableToClose(null);
                                        }}
                                        className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl transition-colors shadow-lg shadow-red-500/30"
                                    >
                                        Evet, Kapat
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )
            }

            {/* Checkout Confirm Modal */}
            {showCheckoutConfirmModal && pendingPaymentContext && (
                <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 text-center border-b border-gray-100 bg-blue-50/50">
                            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                                <HiOutlineCurrencyDollar className="w-8 h-8 text-blue-600" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-1">Ödeme Onayı</h3>
                            <div className="text-3xl font-black text-brand-primary my-3">₺{pendingPaymentContext.totalAmount?.toFixed(2)}</div>
                            <p className="text-gray-500 text-sm">
                                Seçili işlemi tamamlayıp masayı kapatmak istediğinize emin misiniz?
                            </p>
                        </div>
                        <div className="p-4 bg-white flex flex-col gap-2">
                            <button
                                onClick={() => {
                                    setPendingPaymentContext(prev => prev ? { ...prev, willCloseTable: true } : null);
                                    setShowCheckoutConfirmModal(false);
                                    setShowPaymentMethodModal(true);
                                }}
                                className="w-full py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-green-600/20"
                            >
                                Öde ve Masayı Kapat
                            </button>
                            <button
                                onClick={() => {
                                    setPendingPaymentContext(prev => prev ? { ...prev, willCloseTable: false } : null);
                                    setShowCheckoutConfirmModal(false);
                                    setShowPaymentMethodModal(true);
                                }}
                                className="w-full py-3 bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary font-bold rounded-xl transition-colors"
                            >
                                Sadece Ödeme Al
                            </button>
                            <button
                                onClick={() => {
                                    setShowCheckoutConfirmModal(false);
                                    setPendingPaymentContext(null);
                                }}
                                className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold rounded-xl transition-colors mt-2"
                            >
                                İptal
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Payment Method Selection Modal */}
            {showPaymentMethodModal && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 text-center border-b border-gray-100">
                            <h3 className="text-xl font-bold text-gray-900 mb-1">Ödeme Yöntemi Seçin</h3>
                            <p className="text-gray-500 text-sm">
                                {pendingPaymentContext?.type === 'all' ? 'Tüm masayı ödemek için:' : 'Seçili ürünleri ödemek için:'}
                            </p>
                        </div>
                        <div className="p-6 grid gap-3 hover:bg-white">
                            <button
                                onClick={() => processPayment('Nakit')}
                                className="w-full py-4 bg-green-50 hover:bg-green-100 border border-green-200 text-green-700 rounded-xl font-bold flex items-center justify-center gap-3 transition-colors group"
                            >
                                <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                                    <HiOutlineBanknotes className="w-6 h-6" />
                                </div>
                                <span className="text-lg">NAKİT</span>
                            </button>
                            <button
                                onClick={() => processPayment('Banka Kartı')}
                                className="w-full py-4 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-xl font-bold flex items-center justify-center gap-3 transition-colors group"
                            >
                                <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                                    <HiCreditCard className="w-6 h-6" />
                                </div>
                                <span className="text-lg">BANKA KARTI</span>
                            </button>
                        </div>
                        <div className="p-4 bg-gray-50 border-t border-gray-100">
                            <button
                                onClick={() => { setShowPaymentMethodModal(false); setPendingPaymentContext(null); }}
                                className="w-full py-3 text-gray-500 font-bold hover:text-gray-800 transition-colors"
                            >
                                İptal
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Discount Modal */}
            {showDiscountModal && (() => {
                const selectedItemsList = selectedTable?.items.filter(i => i.uniqueId && selectedItemIds.has(i.uniqueId)) || [];
                const totalSelectedPrice = selectedItemsList.reduce((sum, item) => sum + ((item.originalPrice !== undefined ? item.originalPrice : item.price) * item.quantity), 0);

                let discountedPrice = totalSelectedPrice;
                const parsedDiscount = parseFloat(discountRate);

                if (!isNaN(parsedDiscount) && parsedDiscount > 0) {
                    if (discountType === 'rate') {
                        discountedPrice = totalSelectedPrice * (1 - (parsedDiscount / 100));
                    } else if (discountType === 'amount') {
                        discountedPrice = Math.max(0, totalSelectedPrice - parsedDiscount);
                    }
                }

                return (
                    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                            <div className="p-6 text-center border-b border-gray-100 bg-orange-50">
                                <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <HiOutlineCurrencyDollar className="w-8 h-8 text-orange-600" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-2">İndirim Uygula</h3>
                                <p className="text-gray-500 text-sm mb-2">
                                    Seçili {selectedItemIds.size} ürün tutarı: <span className="font-bold text-gray-700">₺{totalSelectedPrice.toFixed(2)}</span>
                                </p>
                                {discountedPrice !== totalSelectedPrice && (
                                    <div className="inline-block bg-orange-100/80 px-4 py-2 rounded-xl border border-orange-200 shadow-sm mt-1">
                                        <span className="text-xs font-bold text-orange-600/80 uppercase tracking-wider block mb-0.5">İndirimli Tutar</span>
                                        <span className="text-2xl font-black text-orange-600">₺{discountedPrice.toFixed(2)}</span>
                                    </div>
                                )}
                            </div>
                            <div className="p-6 space-y-4">
                                {/* Toggle Switch */}
                                <div className="flex bg-gray-100 p-1 rounded-xl">
                                    <button
                                        onClick={() => setDiscountType('rate')}
                                        className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${discountType === 'rate' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        Oran (%)
                                    </button>
                                    <button
                                        onClick={() => setDiscountType('amount')}
                                        className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${discountType === 'amount' ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        Tutar (₺)
                                    </button>
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">
                                        {discountType === 'rate' ? 'İndirim Oranı (%)' : 'İndirim Tutarı (₺)'}
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        max={discountType === 'rate' ? "100" : undefined}
                                        value={discountRate}
                                        onChange={(e) => setDiscountRate(e.target.value)}
                                        placeholder={discountType === 'rate' ? "Örn: 10" : "Örn: 50"}
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none transition-all placeholder:font-normal"
                                        autoFocus
                                    />
                                </div>

                                {/* Quick Values */}
                                <div className="flex gap-2 justify-center">
                                    {discountType === 'rate' ? (
                                        [10, 20, 50].map(val => (
                                            <button
                                                key={val}
                                                onClick={() => setDiscountRate(val.toString())}
                                                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-bold text-gray-600 transition-colors"
                                            >
                                                %{val}
                                            </button>
                                        ))
                                    ) : (
                                        [10, 50, 100].map(val => (
                                            <button
                                                key={val}
                                                onClick={() => setDiscountRate(val.toString())}
                                                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-bold text-gray-600 transition-colors"
                                            >
                                                ₺{val}
                                            </button>
                                        ))
                                    )}
                                </div>
                            </div>
                            <div className="p-4 bg-gray-50 border-t border-gray-100 flex gap-3">
                                <button
                                    onClick={() => setShowDiscountModal(false)}
                                    className="flex-1 py-3 bg-white border border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 transition-colors"
                                >
                                    İptal
                                </button>
                                <button
                                    onClick={applyDiscount}
                                    className="flex-1 py-3 bg-orange-500 text-white font-bold rounded-xl hover:bg-orange-600 transition-colors shadow-lg shadow-orange-500/20"
                                >
                                    Uygula
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Report Modal */}
            {isReportModalOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">Gün Sonu Raporu (Z-Raporu)</h3>
                                <p className="text-sm text-gray-500">{new Date().toLocaleDateString('tr-TR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                            </div>
                            <button onClick={() => setIsReportModalOpen(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                                <HiXMark className="w-6 h-6 text-gray-500" />
                            </button>
                        </div>

                        <div id="z-report-print-area" className="flex-1 overflow-y-auto p-6 space-y-8">
                            {/* Summary Cards */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                                    <div className="text-xs font-bold text-blue-600 uppercase">Toplam Ciro</div>
                                    <div className="text-2xl font-bold text-gray-900">₺{dailyStats.totalRevenue.toLocaleString('tr-TR')}</div>
                                </div>
                                <div className="p-4 bg-purple-50 rounded-xl border border-purple-100">
                                    <div className="text-xs font-bold text-purple-600 uppercase">Toplam Sipariş</div>
                                    <div className="text-2xl font-bold text-gray-900">{dailyStats.totalOrders}</div>
                                </div>
                                <div className="p-4 bg-green-50 rounded-xl border border-green-100">
                                    <div className="text-xs font-bold text-green-600 uppercase">Nakit</div>
                                    <div className="text-2xl font-bold text-gray-900">₺{dailyStats.paymentMethods.cash.toLocaleString('tr-TR')}</div>
                                </div>
                                <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                                    <div className="text-xs font-bold text-indigo-600 uppercase">Kredi/Banka</div>
                                    <div className="text-2xl font-bold text-gray-900">₺{(dailyStats.paymentMethods.credit + dailyStats.paymentMethods.debit).toLocaleString('tr-TR')}</div>
                                </div>
                            </div>

                            {/* Order List */}
                            <div>
                                <h4 className="font-bold text-gray-800 mb-4 border-b pb-2">Sipariş Dökümü</h4>
                                <div className="border rounded-lg overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                                            <tr>
                                                <th className="p-3">Saat</th>
                                                <th className="p-3">Masa / Tür</th>
                                                <th className="p-3">İçerik</th>
                                                <th className="p-3 text-right">Tutar</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {allDailyOrders.length === 0 && (
                                                <tr>
                                                    <td colSpan={4} className="p-6 text-center text-gray-400 italic">Bugün sipariş bulunmamaktadır.</td>
                                                </tr>
                                            )}
                                            {allDailyOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(o => {
                                                const isTakeaway = !o.tableNumber || Number(o.tableNumber) === 0;
                                                const statusBadge = o.status === 'tamamlandı'
                                                    ? 'bg-green-100 text-green-700'
                                                    : (o.status === 'iptal' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700');
                                                return (
                                                    <tr key={o.id} className="hover:bg-gray-50">
                                                        <td className="p-3 font-mono text-gray-500">{new Date(o.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</td>
                                                        <td className="p-3">
                                                            {isTakeaway ? (
                                                                <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-xs font-bold">Paket</span>
                                                            ) : (
                                                                <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-bold">Masa {o.tableNumber}</span>
                                                            )}
                                                            <span className={`ml-2 px-2 py-0.5 rounded text-xs font-medium ${statusBadge}`}>{o.status}</span>
                                                        </td>
                                                        <td className="p-3 text-gray-600 truncate max-w-[200px]">
                                                            {JSON.parse(o.items || '[]').map((i: any) => {
                                                                const userName = i.addedBy && i.addedBy !== 'Misafir' ? ` [${i.addedBy.split(' ')[0]}]` : '';
                                                                return `${i.quantity}x ${i.name}${userName}`;
                                                            }).join(', ')}
                                                        </td>
                                                        <td className="p-3 text-right font-bold text-green-600">
                                                            ₺{(() => {
                                                                const todayStr = new Date().toDateString();
                                                                const payments = JSON.parse(o.payments || '[]');
                                                                const paidToday = payments.reduce((sum: number, p: any) => {
                                                                    if (new Date(p.timestamp || p.date).toDateString() === todayStr) return sum + p.amount;
                                                                    return sum;
                                                                }, 0);
                                                                // If no explicit payments today but order created today, show paidTotal
                                                                if (paidToday === 0 && new Date(o.createdAt).toDateString() === todayStr) return o.paidTotal || 0;
                                                                return paidToday;
                                                            })().toLocaleString('tr-TR')}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <p className="text-xs text-gray-400 mt-2 italic">Toplam {allDailyOrders.length} sipariş listelenmektedir. (Yeniden eskiye sıralı)</p>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                            <button
                                onClick={() => {
                                    const printContent = document.getElementById('z-report-print-area');
                                    const win = window.open('', '', 'height=700,width=1000');
                                    if (win && printContent) {
                                        win.document.write('<html><head><title>Z-Raporu</title>');
                                        win.document.write('<link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">');
                                        win.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }</style>');
                                        win.document.write('</head><body class="p-8">');
                                        win.document.write('<div class="text-center mb-8"><h1 class="text-3xl font-bold">MODART</h1><h2 class="text-xl">Gün Sonu Raporu</h2></div>');
                                        win.document.write(printContent.innerHTML);
                                        win.document.write('</body></html>');
                                        win.document.close();
                                        win.print();
                                    }
                                }}
                                className="px-6 py-2.5 bg-gray-900 text-white font-bold rounded-xl hover:bg-black flex items-center gap-2"
                            >
                                <HiOutlineArrowDownTray className="w-5 h-5" />
                                Yazdır / PDF
                            </button>
                            <button
                                onClick={() => setIsReportModalOpen(false)}
                                className="px-6 py-2.5 bg-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-300"
                            >
                                Kapat
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Item Transfer Modal */}
            {isTransferModalOpen && selectedItemIds.size > 0 && selectedTableId && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                    <HiOutlineArrowRightOnRectangle className="w-6 h-6 text-blue-600" />
                                    Ürün Aktar
                                </h3>
                                <p className="text-sm text-gray-500 mt-1">
                                    <span className="font-bold text-gray-800">{selectedItemIds.size}</span> adet ürünü hangi masaya aktarmak istiyorsunuz?
                                </p>
                            </div>
                            <button
                                onClick={() => { setIsTransferModalOpen(false); }}
                                className="p-2 hover:bg-gray-200 rounded-full transition-colors"
                            >
                                <HiXMark className="w-6 h-6 text-gray-500" />
                            </button>
                        </div>
                        <div className="p-6 bg-white overflow-y-auto max-h-[60vh]">
                            <h4 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Hedef Masa Seçin</h4>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                                {tables.filter(t => t.id !== selectedTableId && t.id < 1000).map(table => (
                                    <button
                                        key={table.id}
                                        onClick={() => executeTransfer(table.id)}
                                        className={`p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${table.status === 'occupied'
                                            ? 'border-brand-primary bg-brand-primary/5 hover:bg-brand-primary/10'
                                            : 'border-gray-200 hover:border-gray-300 bg-gray-50'
                                            }`}
                                    >
                                        <span className={`font-bold ${table.status === 'occupied' ? 'text-brand-primary' : 'text-gray-600'}`}>
                                            Masa {table.id}
                                        </span>
                                        <span className="text-[10px] text-gray-400 uppercase">
                                            {table.status === 'occupied' ? 'Açık' : 'Boş'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
