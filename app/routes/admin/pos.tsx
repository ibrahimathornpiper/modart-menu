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
    HiOutlineArrowDownTray
} from "react-icons/hi2";
import {
    tablesAPI,
    productsAPI,
    ordersAPI,
    requestsAPI,
    analyticsAPI,
    type Table as APITable,
    type Product,
    type Order,
    type Request as OrderRequest
} from '../../services/api';

// --- Types ---
interface OrderItem {
    id: string;
    name: string;
    price: number;
    quantity: number;
    category: string;
    isIkram?: boolean;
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
    const [tables, setTables] = useState<LocalTable[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
    const [showProductSelector, setShowProductSelector] = useState(false);
    const [loading, setLoading] = useState(true);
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

    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'Nakit' | 'Kredi Kartı' | 'Banka Kartı'>('Nakit');

    // Takeaway State
    const [isTakeawaySelected, setIsTakeawaySelected] = useState(false);
    const [showTakeawayDetailPopup, setShowTakeawayDetailPopup] = useState(false);
    const [takeawayOrders, setTakeawayOrders] = useState<Order[]>([]);
    const [dailyTakeawayTotal, setDailyTakeawayTotal] = useState(0);
    const [showTakeawayProductSelector, setShowTakeawayProductSelector] = useState(false);
    const [activeTakeawayItems, setActiveTakeawayItems] = useState<OrderItem[]>([]);
    const [selectedTakeawayItemIds, setSelectedTakeawayItemIds] = useState<Set<string>>(new Set());
    const [selectedPendingOrderIds, setSelectedPendingOrderIds] = useState<Set<number>>(new Set());
    const [selectedPreparedOrderIds, setSelectedPreparedOrderIds] = useState<Set<number>>(new Set());
    const [manualPaymentQty, setManualPaymentQty] = useState<string>(''); // Default empty = full pay
    const [activeTakeawayOrderId, setActiveTakeawayOrderId] = useState<number | null>(null);

    // Polling interval ref to clear on unmount
    const pollingRef = useRef<NodeJS.Timeout | null>(null);

    // Helper: Calculate remaining unpaid quantity for an item
    const getRemainingQty = (item: OrderItem, paidItems: PaidItem[]) => {
        // Since backend already decrements 'items' when paid items are created,
        // item.quantity IS the remaining quantity.
        return item.quantity;
    };

    // Helper: Set payment quantity
    const setPaymentQty = (itemId: string, qty: number) => {
        setPaymentQuantities(prev => ({ ...prev, [itemId]: qty }));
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

        try {
            // calculated successfully
            addLog("Fetching APIs...");
            const results = await Promise.all([
                tablesAPI.getAll().catch(e => { addLog(`TableErr: ${e.message}`); return [] as APITable[]; }),
                productsAPI.getAll().catch(e => { addLog(`ProdErr: ${e.message}`); return [] as Product[]; }),
                ordersAPI.getAll().catch(e => { addLog(`OrderErr: ${e.message}`); return [] as Order[]; }),
                requestsAPI.getAll().catch(e => { addLog(`ReqErr: ${e.message}`); return [] as OrderRequest[]; })
            ]);

            tablesData = results[0];
            productsData = results[1];
            ordersData = results[2];
            requestsData = results[3];

            addLog(`Fetched: T=${tablesData.length}, P=${productsData.length}, O=${ordersData.length}`);

            setProducts(productsData);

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

                const localTables: LocalTable[] = Array.from({ length: 20 }, (_, i) => {
                    const tableNum = i + 1;
                    const apiTable = tablesData ? tablesData.find(t => t.number === tableNum) : undefined;

                    // Find active order for this table
                    const tableOrder = activeOrders.find(o => o.tableNumber === tableNum);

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

                const todaysTakeawayOrders = ordersData.filter(o => {
                    const date = new Date(o.createdAt);
                    const isToday = date.toDateString() === new Date().toDateString();
                    const isTakeaway = !o.tableNumber || Number(o.tableNumber) === 0;
                    const isPendingOrPrepared = o.status === 'bekleyen' || o.status === 'hazırlanıyor' || o.deliveryStatus === 'pending' || o.deliveryStatus === 'preparing';

                    // Show it if it's a takeaway AND either (it's today) OR (it's still pending/preparing)
                    return isTakeaway && (isToday || isPendingOrPrepared);
                });
                setTakeawayOrders(todaysTakeawayOrders);
                addLog(`Takeaway set: ${todaysTakeawayOrders.length}`);

                // ONLY completed takeaway orders count towards the daily total $
                const completedTakeawayOrders = todaysTakeawayOrders.filter(o => o.status === 'tamamlandı' || o.deliveryStatus === 'completed');
                setDailyTakeawayTotal(completedTakeawayOrders.reduce((sum, o) => sum + (o.total || 0), 0));
            } catch (finalError) {
                console.error("Critical error in loadData finally block", finalError);
                addLog(`Finally block crash: ${(finalError as Error).message}`);
                alert("Veri işleme hatası: " + (finalError as Error).message);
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

            const activeOrders = ordersData.filter(o => o.status !== 'tamamlandı' && o.status !== 'iptal');
            const pendingRequests = requestsData.filter(r => r.status === 'pending');

            // --- Update Tables ---
            setTables(prevTables => prevTables.map(table => {
                const tableNum = table.id;
                const tableOrder = activeOrders.find(o => o.tableNumber === tableNum);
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

            // --- Update Takeaway ---
            const todaysTakeawayOrders = ordersData.filter(o => {
                const date = new Date(o.createdAt);
                const isToday = date.toDateString() === new Date().toDateString();
                const isTakeaway = !o.tableNumber || Number(o.tableNumber) === 0;
                const isPendingOrPrepared = o.status === 'bekleyen' || o.status === 'hazırlanıyor' || o.deliveryStatus === 'pending' || o.deliveryStatus === 'preparing';

                return isTakeaway && (isToday || isPendingOrPrepared);
            });

            // Prevent overwriting active draft if it's being edited locally
            setTakeawayOrders(todaysTakeawayOrders);
            const completedTakeawayOrders = todaysTakeawayOrders.filter(o => o.status === 'tamamlandı' || o.deliveryStatus === 'completed');
            setDailyTakeawayTotal(completedTakeawayOrders.reduce((sum, o) => sum + (o.total || 0), 0));

            // Sync active takeaway items if backend changed
            if (activeTakeawayOrderId) {
                const currentActive = todaysTakeawayOrders.find(o => o.id === activeTakeawayOrderId);
                if (currentActive) {
                    try {
                        const backendItems = JSON.parse(currentActive.items);
                        // Only sync if we aren't "dirty" or just use backend as source of truth for simplicity
                        // For now, let's just let the user's local edits win until they sync or we reload.
                    } catch (e) { }
                }
            }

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
            } catch (error) {
                alert('Masa açılamadı');
            }
        }
        // Whether empty (now occupied) or already occupied, open detail view
        // (Previously empty tables did nothing, now they open)
    };

    const closeTable = async (id: number) => {
        const table = tables.find(t => t.id === id);
        if (!table) return;

        if (!confirm('Masayı kapatmak istediğinize emin misiniz?')) return;

        try {
            // If there's an active order, complete it
            if (table.activeOrderId) {
                await ordersAPI.update(table.activeOrderId, {
                    status: 'tamamlandı',
                    deliveryStatus: 'completed'
                });
            } else if (table.items.length > 0) {
                // Create order then complete it (orphan items case)
                await ordersAPI.create({
                    tableNumber: id,
                    items: JSON.stringify(table.items),
                    total: calculateTotal(table.items),
                    status: 'tamamlandı',
                    deliveryStatus: 'completed',
                });
            }

            await tablesAPI.deactivate(id);

            // Clear any pending requests? Or reject them?
            if (table.pendingRequests && table.pendingRequests.length > 0) {
                // Ideally reject all pending requests
                await Promise.all(table.pendingRequests.map(r => requestsAPI.decline(r.id)));
            }

            setTables(prev => prev.map(t =>
                t.id === id ? { ...t, status: 'empty', items: [], paidItems: [], paidTotal: 0, startTime: undefined, alert: undefined, activeOrderId: undefined, pendingRequests: [] } : t
            ));
            setSelectedTableId(null);
            setSelectedItemIds(new Set()); // Clear selections
            setPaymentQuantities({});
        } catch (error) {
            alert('Masa kapatılamadı: ' + (error as Error).message);
        }
    };

    // Toggle item checkbox selection
    const toggleItemSelection = (itemId: string, defaultQty: number = 0) => {
        setSelectedItemIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(itemId)) {
                newSet.delete(itemId);
                // Also clear quantity? Optional
            } else {
                newSet.add(itemId);
                // Initialize default full quantity for payment
                if (!paymentQuantities[itemId]) {
                    setPaymentQty(itemId, defaultQty);
                }
            }
            return newSet;
        });
    };

    // Select/Deselect all items
    const toggleSelectAll = () => {
        if (!selectedTable) return;
        if (selectedItemIds.size === selectedTable.items.length) {
            setSelectedItemIds(new Set());
            setPaymentQuantities({});
        } else {
            const allIds = new Set<string>();
            selectedTable.items.forEach(i => {
                allIds.add(i.id);
                if (!paymentQuantities[i.id]) {
                    setPaymentQty(i.id, getRemainingQty(i, selectedTable.paidItems));
                }
            });
            setSelectedItemIds(allIds);
        }
    };

    // Pay selected items (respecting manual qty if set)
    const paySelectedItems = async () => {
        if (!selectedTable || !selectedTable.activeOrderId) return;

        const manualQty = parseInt(manualPaymentQty);

        // Get items that are currently selected
        const paymentData = selectedTable.items
            .filter(item => selectedItemIds.has(item.id))
            .map(item => {
                // Priority: 1. Manual Qty Input, 2. Per-item Qty Selector, 3. Full Quantity
                let qty = item.quantity;
                if (!isNaN(manualQty) && manualQty > 0) {
                    qty = manualQty;
                } else if (paymentQuantities[item.id] !== undefined) {
                    qty = paymentQuantities[item.id];
                }

                return {
                    id: item.id,
                    quantity: Math.min(qty, item.quantity)
                };
            });

        if (paymentData.length === 0) {
            alert('Lütfen ödenecek ürünleri seçin.');
            return;
        }

        console.log('[DEBUG] paySelectedItems - manualQty:', manualQty);
        console.log('[DEBUG] paySelectedItems - paymentData:', paymentData);

        setPayingSelected(true);
        try {
            await ordersAPI.paySelected(selectedTable.activeOrderId, paymentData, selectedPaymentMethod);
            setPayingSelected(false);
            setPaymentQuantities({}); // Reset all quantities
            setSelectedItemIds(new Set()); // Clear selections
            setManualPaymentQty(''); // Clear manual input
            alert('Ödeme alındı');
            await loadData();
        } catch (error) {
            setPayingSelected(false);
            console.error(error);
            alert('Ödeme başarısız: ' + (error as Error).message);
        }
    };

    // Pay all items and close table
    const payAllItems = async () => {
        if (!selectedTable) return;

        setPayingAll(true);
        try {
            if (selectedTable.activeOrderId) {
                await ordersAPI.payAll(selectedTable.activeOrderId, selectedPaymentMethod);
            }

            // After payment, ask if they want to close the table
            if (confirm('Ödeme alındı. Masayı kapamak ister misiniz?')) {
                // Deactivate table
                await tablesAPI.deactivate(selectedTable.id);

                // Clear any pending requests
                if (selectedTable.pendingRequests && selectedTable.pendingRequests.length > 0) {
                    await Promise.all(selectedTable.pendingRequests.map(r => requestsAPI.decline(r.id)));
                }

                // Update local state
                setTables(prev => prev.map(t =>
                    t.id === selectedTable.id ? { ...t, status: 'empty', items: [], paidItems: [], paidTotal: 0, startTime: undefined, alert: undefined, activeOrderId: undefined, pendingRequests: [] } : t
                ));
                setSelectedTableId(null);
                setSelectedItemIds(new Set());
                setPaymentQuantities({});
            } else {
                // If not closing, just refresh the data to show paid items
                await loadData();
            }

        } catch (error) {
            alert('Toplu ödeme işlemi başarısız: ' + (error as Error).message);
        } finally {
            setPayingAll(false);
        }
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

            // UI note: The user will see the items appear in the list.
        } catch (error) {
            alert('Talep onaylanamadı');
        }
    };

    const addItemToTable = async (product: Product) => {
        if (!selectedTableId) return;

        const table = tables.find(t => t.id === selectedTableId);
        if (!table) return;

        // Optimistic update
        const newItem: OrderItem = {
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
            category: product.category
        };

        let newItems = [...table.items];
        const existingIdx = newItems.findIndex(i => i.id === product.id);
        if (existingIdx !== -1) {
            newItems[existingIdx] = { ...newItems[existingIdx], quantity: newItems[existingIdx].quantity + 1 };
        } else {
            newItems.push(newItem);
        }

        // Update local state immediately
        setTables(prev => prev.map(t => t.id === selectedTableId ? { ...t, items: newItems } : t));
        setShowProductSelector(false);

        // Sync to backend
        await syncTableItemsToBackend(table.id, table.activeOrderId, newItems);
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

    const calculateTotal = (items: OrderItem[]) => {
        return items.reduce((sum, item) => sum + ((item.isIkram ? 0 : item.price) * item.quantity), 0);
    };

    const getFormattedTime = (date?: Date) => {
        if (!date) return '';
        const diff = Math.floor((Date.now() - date.getTime()) / 60000);
        return `${diff} dk`;
    };

    // --- Takeaway Item Management ---
    const addItemToTakeaway = async (product: Product) => {
        const newItem: OrderItem = {
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
            category: product.category
        };

        let newItems = [...activeTakeawayItems];
        const existingIdx = newItems.findIndex(i => i.id === product.id);
        if (existingIdx !== -1) {
            newItems[existingIdx] = { ...newItems[existingIdx], quantity: newItems[existingIdx].quantity + 1 };
        } else {
            newItems.push(newItem);
        }

        setActiveTakeawayItems(newItems);
        setShowTakeawayProductSelector(false);

        // Sync to backend
        await syncTakeawayToBackend(newItems);
    };

    const updateTakeawayOrderQuantity = async (orderId: number, itemId: string, delta: number) => {
        try {
            const order = takeawayOrders.find(o => o.id === orderId);
            if (!order) return;

            const items = JSON.parse(order.items || '[]') as OrderItem[];
            const newItems = items.map(item => {
                if (item.id === itemId) {
                    return { ...item, quantity: Math.max(0, item.quantity + delta) };
                }
                return item;
            }).filter(item => item.quantity > 0);

            await ordersAPI.update(orderId, {
                items: JSON.stringify(newItems),
                total: calculateTotal(newItems)
            });

            if (activeTakeawayOrderId === orderId) {
                setActiveTakeawayItems(newItems);
            }

            await loadData();
        } catch (error) {
            console.error('Failed to update takeaway quantity:', error);
        }
    };

    const syncTakeawayToBackend = async (newItems: OrderItem[]) => {
        try {
            if (activeTakeawayOrderId) {
                // Update existing order
                await ordersAPI.update(activeTakeawayOrderId, {
                    items: JSON.stringify(newItems),
                    total: calculateTotal(newItems)
                });
            } else if (newItems.length > 0) {
                // Create new takeaway order (tableNumber = 0 for takeaway)
                const newOrder = await ordersAPI.create({
                    tableNumber: 0,
                    items: JSON.stringify(newItems),
                    total: calculateTotal(newItems),
                    status: 'bekleyen',
                    deliveryStatus: 'pending'
                });
                setActiveTakeawayOrderId(newOrder.id);
            }
            // Refresh takeaway orders
            await loadData();
        } catch (error) {
            console.error('Failed to sync takeaway items:', error);
            alert('Takeaway senkronizasyonu başarısız: ' + (error as Error).message);
        }
    };

    const toggleTakeawayIkram = async (orderId: number, itemId: string) => {
        try {
            const order = takeawayOrders.find(o => o.id === orderId);
            if (!order) return;

            const items = JSON.parse(order.items || '[]') as OrderItem[];
            const newItems = items.map(item => {
                if (item.id === itemId) {
                    return { ...item, isIkram: !item.isIkram };
                }
                return item;
            });

            await ordersAPI.update(orderId, {
                items: JSON.stringify(newItems),
                total: calculateTotal(newItems)
            });

            // If this is the active draft, update local state too
            if (activeTakeawayOrderId === orderId) {
                setActiveTakeawayItems(newItems);
            }

            await loadData();
        } catch (error) {
            console.error('Failed to toggle ikram:', error);
        }
    };

    const togglePendingOrderSelection = (orderId: number) => {
        const newSelected = new Set(selectedPendingOrderIds);
        if (newSelected.has(orderId)) {
            newSelected.delete(orderId);
        } else {
            newSelected.add(orderId);
        }
        setSelectedPendingOrderIds(newSelected);
    };

    const prepareTakeawayOrder = async () => {
        if (selectedPendingOrderIds.size === 0) return;

        try {
            for (const orderId of Array.from(selectedPendingOrderIds)) {
                await ordersAPI.update(orderId, {
                    status: 'hazırlanıyor',
                    deliveryStatus: 'preparing'
                });

                // If the active draft is moved, reset it
                if (orderId === activeTakeawayOrderId) {
                    setActiveTakeawayItems([]);
                    setActiveTakeawayOrderId(null);
                }
            }
            setSelectedPendingOrderIds(new Set());
            await loadData();
        } catch (error) {
            alert('Siparişler hazırlanamadı: ' + (error as Error).message);
        }
    };

    const cancelSelectedOrders = async () => {
        if (selectedPendingOrderIds.size === 0) {
            alert('Lütfen iptal edilecek siparişleri seçin.');
            return;
        }

        if (!confirm('Seçilen siparişleri iptal etmek istediğinize emin misiniz? Bu işlem geri alınamaz.')) return;

        try {
            for (const orderId of Array.from(selectedPendingOrderIds)) {
                await ordersAPI.delete(orderId);
                // If it was the active draft, reset it
                if (orderId === activeTakeawayOrderId) {
                    setActiveTakeawayItems([]);
                    setActiveTakeawayOrderId(null);
                }
            }
            setSelectedPendingOrderIds(new Set());
            alert('Siparişler iptal edildi.');
            await loadData();
        } catch (error) {
            alert('Siparişler iptal edilemedi: ' + (error as Error).message);
        }
    };

    const togglePreparedOrderSelection = (orderId: number) => {
        const newSelected = new Set(selectedPreparedOrderIds);
        if (newSelected.has(orderId)) {
            newSelected.delete(orderId);
        } else {
            newSelected.add(orderId);
        }
        setSelectedPreparedOrderIds(newSelected);
    };

    const completePreparedOrders = async () => {
        if (selectedPreparedOrderIds.size === 0) return;

        try {
            for (const orderId of Array.from(selectedPreparedOrderIds)) {
                await ordersAPI.payAll(orderId, selectedPaymentMethod);
            }
            setSelectedPreparedOrderIds(new Set());
            await loadData();
        } catch (error) {
            alert('Siparişler tamamlanamadı: ' + (error as Error).message);
        }
    };

    const startNewTakeawayOrder = () => {
        setActiveTakeawayItems([]);
        setActiveTakeawayOrderId(null);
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
                <div className="font-bold border-b border-green-800 mb-1">DEBUG MONITOR ({debugLogs.length})</div>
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
                    <button
                        onClick={() => setIsReportModalOpen(true)}
                        className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-bold hover:bg-gray-800 transition-colors flex items-center gap-2 shadow-sm"
                    >
                        <HiOutlineListBullet className="w-5 h-5" />
                        Gün Sonu Raporu
                    </button>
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
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 pb-20">
                    {/* Takeaway Card - First in Grid */}
                    <div
                        onClick={() => setIsTakeawaySelected(true)}
                        className={`
                            relative p-4 rounded-xl border-2 transition-all hover:shadow-md select-none aspect-square flex flex-col justify-between group cursor-pointer
                            ${takeawayOrders.length > 0
                                ? 'bg-gradient-to-br from-orange-50 to-amber-50 border-orange-400 shadow-lg'
                                : 'bg-gradient-to-br from-gray-50 to-gray-100 border-dashed border-gray-300 hover:border-orange-300 hover:bg-orange-50/50'
                            }
                        `}
                    >
                        <div className="flex justify-between items-start">
                            <span className={`
                                w-10 h-10 flex items-center justify-center rounded-xl font-bold text-lg
                                ${takeawayOrders.length > 0
                                    ? 'bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-lg'
                                    : 'bg-gray-200 text-gray-500'}`}>
                                <HiOutlineShoppingBag className="w-6 h-6" />
                            </span>
                            {takeawayOrders.length > 0 && (
                                <span className="bg-orange-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                                    {takeawayOrders.length}
                                </span>
                            )}
                        </div>

                        <div className="flex-1 flex flex-col justify-center items-center text-center mt-2">
                            <span className="text-sm font-bold text-gray-800 uppercase tracking-wide">Takeaway</span>
                            <div className="mt-2">
                                <span className="text-xs text-gray-500 block">Günlük Toplam</span>
                                <span className="text-xl font-bold text-orange-600">₺{dailyTakeawayTotal.toFixed(2)}</span>
                            </div>
                        </div>

                        {/* Hover Button */}
                        <div className="absolute inset-x-0 bottom-0 p-2 bg-white/95 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 rounded-b-xl pb-3 pt-3 z-10 border-t border-gray-100">
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsTakeawaySelected(true); }}
                                className="w-full py-1.5 bg-orange-500 text-white text-xs font-bold rounded hover:bg-orange-600 shadow-sm"
                            >
                                Detay Gör
                            </button>
                        </div>
                    </div>

                    {tables.map(table => (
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
                                                        {table.items.map((item, idx) => (
                                                            <tr key={`${item.id}-${idx}`} className="group/item">
                                                                <td className="py-1.5 pr-2 truncate max-w-[80px]" title={item.name}>
                                                                    {item.name}
                                                                </td>
                                                                <td className="py-1.5 text-center bg-gray-50/50 rounded">
                                                                    {item.quantity}
                                                                </td>
                                                                <td className="py-1.5 text-right font-medium text-gray-900">
                                                                    ₺{item.price * item.quantity}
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
                                    <h2 className="text-xl font-bold text-gray-900">Masa {selectedTable.id}</h2>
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

                                        {selectedTable.items.map(item => {
                                            const remaining = getRemainingQty(item, selectedTable.paidItems);
                                            // If fully paid, stick to the "paid items" section logic or just hide here if we want only payable.
                                            // But wait, "Paid Items" section (line 1035) logic uses `paidItems` array which has paid items.
                                            // If an item is partially paid, it appears in BOTH lists?
                                            // The `paidItems` section iterates `selectedTable.paidItems`.
                                            // This loop iterates `selectedTable.items` (all items).
                                            // We should filter out fully paid items here or show them differently?
                                            // Let's show only if remaining > 0.
                                            if (remaining <= 0) return null;

                                            const currentPayQty = paymentQuantities[item.id] !== undefined ? paymentQuantities[item.id] : item.quantity;

                                            return (
                                                <div
                                                    key={item.id}
                                                    className={`flex items-center justify-between p-3 bg-white border rounded-xl shadow-sm transition-all cursor-pointer ${selectedItemIds.has(item.id)
                                                        ? 'border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary/20'
                                                        : 'border-gray-100 hover:border-gray-200'
                                                        }`}
                                                    onClick={() => toggleItemSelection(item.id, item.quantity)}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        {/* Checkbox */}
                                                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${selectedItemIds.has(item.id)
                                                            ? 'bg-brand-primary border-brand-primary'
                                                            : 'border-gray-300 hover:border-gray-400'
                                                            }`}>
                                                            {selectedItemIds.has(item.id) && (
                                                                <HiCheck className="w-3 h-3 text-white" />
                                                            )}
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-gray-900">{item.name}</div>
                                                            <div className="text-xs text-brand-primary font-medium">₺{item.price}</div>
                                                            <div className="text-[10px] text-gray-400">
                                                                Adet: {item.quantity}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        {/* Payment Quantity Selector - ALWAYS VISIBLE */}
                                                        <div className="flex items-center gap-1 bg-green-50 rounded-lg p-1 border border-green-300" onClick={e => e.stopPropagation()}>
                                                            <span className="text-[10px] text-green-700 font-bold px-1">ÖDE:</span>
                                                            <button
                                                                onClick={() => setPaymentQty(item.id, Math.max(0, currentPayQty - 1))}
                                                                className="w-7 h-7 flex items-center justify-center bg-white rounded shadow-sm text-green-700 hover:bg-green-100 font-bold text-lg"
                                                            >
                                                                -
                                                            </button>
                                                            <span className="w-10 text-center text-lg font-bold text-green-900">{currentPayQty}</span>
                                                            <button
                                                                onClick={() => setPaymentQty(item.id, Math.min(item.quantity, currentPayQty + 1))}
                                                                className="w-7 h-7 flex items-center justify-center bg-white rounded shadow-sm text-green-700 hover:bg-green-100 font-bold text-lg"
                                                            >
                                                                +
                                                            </button>
                                                        </div>
                                                        <span className="font-bold text-gray-900 min-w-[60px] text-right">
                                                            ₺{item.price * currentPayQty}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </>
                                )}
                            </div>

                            {/* Actions Area */}
                            <div className="p-4 border-t border-gray-100 space-y-3 bg-gray-50">
                                {/* Product Selector Button */}
                                <button
                                    onClick={() => setShowProductSelector(true)}
                                    className="w-full py-3 bg-gray-900 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-gray-800 transition-colors"
                                >
                                    <HiOutlinePlus className="w-5 h-5" />
                                    Ürün Ekle
                                </button>

                                {/* Totals & Payment */}
                                <div className="bg-white p-4 rounded-xl border border-gray-200 space-y-3">
                                    {/* Paid Total */}
                                    {selectedTable.paidTotal > 0 && (
                                        <div className="flex justify-between items-center text-sm text-green-600">
                                            <span className="flex items-center gap-1">
                                                <HiOutlineCheckCircle className="w-4 h-4" />
                                                Ödenen
                                            </span>
                                            <span className="font-bold">₺{selectedTable.paidTotal.toFixed(2)}</span>
                                        </div>
                                    )}

                                    {/* Selected Items Info & Input */}
                                    {/* Selected Items Info & Input - ALWAYS VISIBLE */}
                                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 space-y-3 shadow-inner">
                                        <div className="flex justify-between items-center text-sm text-brand-primary font-bold">
                                            <span>Seçilen ({selectedItemIds.size} ürün)</span>
                                            <span>
                                                ₺{selectedTable.items
                                                    .filter(i => selectedItemIds.has(i.id))
                                                    .reduce((sum, i) => sum + (i.price * i.quantity), 0).toFixed(2)}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-2 bg-white rounded border border-blue-200 p-2 shadow-sm">
                                            <span className="text-xs font-bold text-blue-700 whitespace-nowrap px-1">Ödenecek Adet:</span>
                                            <input
                                                type="number"
                                                min="1"
                                                placeholder={selectedItemIds.size === 0 ? "Ürün seçiniz" : "Tümü"}
                                                disabled={selectedItemIds.size === 0}
                                                className="flex-1 border-0 p-1 h-8 text-base font-bold text-center text-gray-900 focus:ring-0 outline-none disabled:bg-gray-50 disabled:text-gray-400 placeholder:font-normal"
                                                value={manualPaymentQty}
                                                onChange={e => setManualPaymentQty(e.target.value)}
                                                onClick={e => e.stopPropagation()}
                                            />
                                        </div>
                                    </div>

                                    {/* Remaining Total Area */}
                                    <div className="space-y-1 pt-2 border-t border-gray-100">
                                        <div className="flex justify-between items-center text-sm font-bold text-gray-500">
                                            <span>TOPLAM SİPARİŞ</span>
                                            <span>₺{(calculateTotal(selectedTable.items) + (selectedTable.paidTotal || 0)).toFixed(2)}</span>
                                        </div>

                                        {selectedTable.paidTotal > 0 && (
                                            <div className="flex justify-between items-center text-sm font-bold text-green-600">
                                                <span>ÖDENEN</span>
                                                <span>₺{selectedTable.paidTotal.toFixed(2)}</span>
                                            </div>
                                        )}

                                        <div className="flex justify-between items-center text-xl font-bold text-red-600 pt-1">
                                            <span>KALAN TUTAR</span>
                                            <span>₺{calculateTotal(selectedTable.items).toFixed(2)}</span>
                                        </div>
                                    </div>

                                    {/* Payment Method Selector */}
                                    <div className="pt-2 border-t border-gray-100">
                                        <p className="text-[10px] font-bold text-gray-400 uppercase mb-2">Ödeme Yöntemi</p>
                                        <div className="grid grid-cols-3 gap-2">
                                            {(['Nakit', 'Kredi Kartı', 'Banka Kartı'] as const).map(method => (
                                                <button
                                                    key={method}
                                                    onClick={() => setSelectedPaymentMethod(method)}
                                                    className={`py-2 text-[11px] font-bold rounded-lg border transition-all ${selectedPaymentMethod === method
                                                        ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:border-orange-200'
                                                        }`}
                                                >
                                                    {method}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Payment Buttons */}
                                    <div className="grid grid-cols-2 gap-3 pt-2">
                                        <button
                                            onClick={paySelectedItems}
                                            disabled={selectedItemIds.size === 0 || payingSelected}
                                            className={`py-3 font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm ${selectedItemIds.size > 0
                                                ? 'bg-brand-primary text-white hover:bg-brand-primary/90 shadow-brand-primary/30'
                                                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                }`}
                                        >
                                            <HiOutlineCurrencyDollar className="w-5 h-5" />
                                            {payingSelected ? 'Ödeniyor...' : 'Seçilenleri Öde'}
                                        </button>

                                        <button
                                            onClick={payAllItems}
                                            disabled={payingAll || (selectedTable.items.length === 0 && selectedTable.paidTotal === 0)}
                                            className="py-3 bg-green-500 text-white font-bold rounded-xl hover:bg-green-600 transition-all flex items-center justify-center gap-2 shadow-sm shadow-green-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <HiOutlineCheckCircle className="w-5 h-5" />
                                            {payingAll ? 'Kapatılıyor...' : 'Toplu Öde'}
                                        </button>
                                    </div>

                                    {/* Close Button */}
                                    <button
                                        onClick={() => {
                                            setSelectedTableId(null);
                                            setSelectedItemIds(new Set());
                                        }}
                                        className="w-full py-2 bg-gray-100 text-gray-700 font-bold rounded-lg hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
                                    >
                                        <HiXMark className="w-5 h-5" />
                                        Kapat
                                    </button>
                                </div>
                            </div>         {/* Product Selector Overlay */}
                            {showProductSelector && (
                                <div className="absolute inset-x-0 bottom-0 top-20 bg-white rounded-t-2xl shadow-2xl z-20 flex flex-col animate-in slide-in-from-bottom duration-300">
                                    <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                                        <h3 className="font-bold text-lg">Ürün Seç</h3>
                                        <button onClick={() => setShowProductSelector(false)} className="p-2 bg-gray-100 rounded-full">
                                            <HiXMark className="w-5 h-5" />
                                        </button>
                                    </div>
                                    <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-3">
                                        {products.map(product => (
                                            <button
                                                key={product.id}
                                                onClick={() => addItemToTable(product)}
                                                className="p-3 border border-gray-200 rounded-xl hover:border-brand-primary hover:bg-brand-primary/5 text-left transition-colors flex flex-col gap-1"
                                            >
                                                <span className="font-bold text-gray-900">{product.name}</span>
                                                <span className="text-sm text-gray-500">{product.category}</span>
                                                <span className="text-brand-primary font-bold mt-auto">₺{product.price}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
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

            {/* Takeaway Modal */}
            {
                isTakeawaySelected && (
                    <div className="fixed inset-0 z-50 flex justify-end">
                        {/* Backdrop */}
                        <div
                            className="absolute inset-0 bg-black/20 backdrop-blur-sm transition-opacity"
                            onClick={() => setIsTakeawaySelected(false)}
                        />

                        {/* Drawer Panel */}
                        <div className="relative w-full max-w-md bg-white shadow-2xl h-full flex flex-col animate-in slide-in-from-right duration-300">
                            {/* Header */}
                            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-orange-50 to-amber-50">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center shadow-lg">
                                        <HiOutlineShoppingBag className="w-7 h-7 text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-900">Takeaway</h2>
                                        <p className="text-sm text-gray-500">Paket Sipariş Takibi</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setIsTakeawaySelected(false)}
                                    className="p-2 hover:bg-gray-200 rounded-full transition-colors"
                                >
                                    <HiXMark className="w-6 h-6 text-gray-500" />
                                </button>
                            </div>

                            {/* Daily Summary Card */}
                            <div className="p-4 bg-gradient-to-br from-orange-500 to-amber-500 mx-4 mt-4 rounded-2xl shadow-lg">
                                <div className="flex items-center justify-between text-white">
                                    <div>
                                        <p className="text-orange-100 text-sm font-medium">Günlük Sipariş Toplamı</p>
                                        <p className="text-3xl font-bold mt-1">₺{dailyTakeawayTotal.toFixed(2)}</p>
                                        <p className="text-orange-100 text-xs mt-1">{new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                                    </div>
                                    <button
                                        onClick={() => setShowTakeawayDetailPopup(true)}
                                        className="px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-lg text-white font-bold text-sm flex items-center gap-2 transition-colors"
                                    >
                                        <HiOutlineDocumentText className="w-5 h-5" />
                                        Detay
                                    </button>
                                </div>
                                <div className="mt-3 pt-3 border-t border-white/20 flex gap-6">
                                    <div>
                                        <p className="text-orange-100 text-[10px] uppercase font-bold tracking-wider">Tamamlanan</p>
                                        <p className="text-xl font-bold text-white">
                                            {takeawayOrders.filter(o => o.status === 'tamamlandı' || o.deliveryStatus === 'completed').length}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-orange-100 text-[10px] uppercase font-bold tracking-wider">Kalan Sipariş</p>
                                        <p className="text-xl font-bold text-white">
                                            {takeawayOrders.filter(o => o.status === 'bekleyen' || o.deliveryStatus === 'pending' || o.status === 'hazırlanıyor' || o.deliveryStatus === 'preparing').length}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Order Panels Container */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
                                {/* Payment Method Selector (Batch) */}
                                <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-2">Varsayılan Ödeme Yöntemi</p>
                                    <div className="grid grid-cols-3 gap-2">
                                        {(['Nakit', 'Kredi Kartı', 'Banka Kartı'] as const).map(method => (
                                            <button
                                                key={method}
                                                onClick={() => setSelectedPaymentMethod(method)}
                                                className={`py-2 text-[10px] font-bold rounded-lg border transition-all ${selectedPaymentMethod === method
                                                    ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                                                    : 'bg-white text-gray-600 border-gray-200 hover:border-orange-200'
                                                    }`}
                                            >
                                                {method}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                {/* 1. Tamamlanan Siparişler Panel */}
                                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                    <div className="p-3 bg-green-50 border-b border-green-100 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <HiOutlineCheckCircle className="w-5 h-5 text-green-600" />
                                            <h3 className="font-bold text-gray-800 text-sm italic">Tamamlanan Siparişler</h3>
                                        </div>
                                        <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-bold">
                                            {takeawayOrders.filter(o => o.status === 'tamamlandı' || o.deliveryStatus === 'completed').length}
                                        </span>
                                    </div>
                                    <div className="divide-y divide-gray-50 max-h-48 overflow-y-auto">
                                        {takeawayOrders.filter(o => o.status === 'tamamlandı' || o.deliveryStatus === 'completed').length === 0 ? (
                                            <div className="p-4 text-center text-gray-400 text-xs italic">Tamamlanmış sipariş bulunmuyor.</div>
                                        ) : (
                                            takeawayOrders.filter(o => o.status === 'tamamlandı' || o.deliveryStatus === 'completed').map(order => (
                                                <div
                                                    key={order.id}
                                                    className="p-3 hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-50 last:border-0"
                                                    onClick={() => {
                                                        // We could show detail here, for now reuse the detail popup logic
                                                        setShowTakeawayDetailPopup(true);
                                                    }}
                                                >
                                                    <div className="flex justify-between items-center">
                                                        <div>
                                                            <span className="font-mono text-gray-500 text-[10px]">#{order.id}</span>
                                                            <span className="ml-2 font-bold text-gray-900">₺{order.total.toFixed(2)}</span>
                                                        </div>
                                                        <span className="text-[10px] text-gray-400">
                                                            {new Date(order.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {/* 2. Hazırlanan Siparişler Panel */}
                                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                    <div className="p-3 bg-amber-50 border-b border-amber-100 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                                            <h3 className="font-bold text-gray-800 text-sm italic">Hazırlanan Siparişler : {takeawayOrders.filter(o => o.status === 'hazırlanıyor' || o.deliveryStatus === 'preparing').length}</h3>
                                        </div>
                                        <button
                                            onClick={completePreparedOrders}
                                            disabled={selectedPreparedOrderIds.size === 0}
                                            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${selectedPreparedOrderIds.size > 0
                                                ? 'bg-green-500 text-white shadow-sm'
                                                : 'bg-gray-100 text-gray-400'
                                                }`}
                                        >
                                            Siparişi Tamamla
                                        </button>
                                    </div>
                                    <div className="divide-y divide-gray-50 max-h-48 overflow-y-auto">
                                        {takeawayOrders.filter(o => o.status === 'hazırlanıyor' || o.deliveryStatus === 'preparing').length === 0 ? (
                                            <div className="p-4 text-center text-gray-400 text-xs italic">Hazırlanan sipariş bulunmuyor.</div>
                                        ) : (
                                            takeawayOrders.filter(o => o.status === 'hazırlanıyor' || o.deliveryStatus === 'preparing').map(order => {
                                                let itemsArr: any[] = [];
                                                try { itemsArr = JSON.parse(order.items); } catch (e) { }
                                                return (
                                                    <div
                                                        key={order.id}
                                                        className={`p-3 flex items-center gap-3 transition-colors ${selectedPreparedOrderIds.has(order.id) ? 'bg-brand-primary/5' : 'bg-white'}`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedPreparedOrderIds.has(order.id)}
                                                            onChange={() => togglePreparedOrderSelection(order.id)}
                                                            className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                                                        />
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex justify-between">
                                                                <span className="text-xs font-bold text-gray-900 truncate">#{order.id} • {itemsArr.map(i => i.name).join(', ')}</span>
                                                                <span className="font-bold text-amber-600 text-xs">₺{order.total.toFixed(2)}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>

                                {/* 3. Bekleyen Siparişler Panel */}
                                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                    <div className="p-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                                        <h3 className="font-bold text-gray-800 text-sm italic">Bekleyen Siparişler : {takeawayOrders.filter(o => o.status === 'bekleyen' || o.deliveryStatus === 'pending').length}</h3>
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={prepareTakeawayOrder}
                                                disabled={selectedPendingOrderIds.size === 0}
                                                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${selectedPendingOrderIds.size > 0
                                                    ? 'bg-orange-500 text-white shadow-sm'
                                                    : 'bg-gray-100 text-gray-400'
                                                    }`}
                                            >
                                                Siparişi Hazırla
                                            </button>
                                            <button
                                                onClick={() => {
                                                    startNewTakeawayOrder();
                                                    setShowTakeawayProductSelector(true);
                                                }}
                                                className="w-7 h-7 flex items-center justify-center bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors shadow-sm font-bold text-lg"
                                                title="Yeni Sipariş Ekle"
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>
                                    <div className="divide-y divide-gray-50 max-h-60 overflow-y-auto">
                                        {takeawayOrders.filter(o => o.status === 'bekleyen' || o.deliveryStatus === 'pending').length === 0 ? (
                                            <div className="p-8 text-center text-gray-400 text-sm italic flex flex-col gap-2">
                                                <HiOutlineShoppingBag className="w-8 h-8 mx-auto opacity-20" />
                                                Henüz bekleyen sipariş bulunmuyor
                                            </div>
                                        ) : (
                                            takeawayOrders.filter(o => o.status === 'bekleyen' || o.deliveryStatus === 'pending').map(order => {
                                                const items: OrderItem[] = JSON.parse(order.items || '[]');
                                                return (
                                                    <div key={order.id} className="border-b border-gray-100 last:border-0">
                                                        <div className={`p-2 flex items-center gap-3 ${activeTakeawayOrderId === order.id ? 'bg-orange-50' : 'bg-gray-50/30'}`}>
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedPendingOrderIds.has(order.id)}
                                                                onChange={() => togglePendingOrderSelection(order.id)}
                                                                className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                                                            />
                                                            <div
                                                                className="flex-1 cursor-pointer"
                                                                onClick={() => {
                                                                    setActiveTakeawayOrderId(order.id);
                                                                    setActiveTakeawayItems(items);
                                                                }}
                                                            >
                                                                <div className="flex items-center justify-between">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-[10px] font-bold text-gray-400">#{order.id}</span>
                                                                        {activeTakeawayOrderId === order.id && <span className="text-[10px] bg-orange-100 text-orange-600 px-1 rounded font-bold uppercase">Düzenleniyor</span>}
                                                                    </div>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setActiveTakeawayOrderId(order.id);
                                                                            setActiveTakeawayItems(items);
                                                                            setShowTakeawayProductSelector(true);
                                                                        }}
                                                                        className="px-2 py-1 bg-gray-900 text-white text-[10px] font-bold rounded flex items-center gap-1 hover:bg-gray-800 transition-colors"
                                                                    >
                                                                        <HiOutlinePlus className="w-3 h-3" />
                                                                        Ürün Ekle
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <span className="font-bold text-xs">₺{order.total.toFixed(2)}</span>
                                                        </div>
                                                        <div className="divide-y divide-gray-50">
                                                            {items.map(item => (
                                                                <div key={item.id} className="p-3 pl-10 flex flex-col gap-2 bg-white">
                                                                    <div className="flex items-center justify-between">
                                                                        <div className="min-w-0 flex-1">
                                                                            <div className="flex items-center gap-2">
                                                                                <span className={`font-bold text-sm truncate ${item.isIkram ? 'text-blue-600' : 'text-gray-900'}`}>
                                                                                    {item.name}
                                                                                </span>
                                                                                {item.isIkram && <span className="text-[10px] bg-blue-100 text-blue-600 px-1 rounded uppercase font-bold">İkram</span>}
                                                                            </div>
                                                                        </div>
                                                                        <span className={`font-bold text-sm ${item.isIkram ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                                                                            ₺{(item.price * item.quantity).toFixed(2)}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center justify-between">
                                                                        <div className="flex items-center gap-1 bg-gray-100 rounded p-0.5">
                                                                            <button
                                                                                onClick={() => updateTakeawayOrderQuantity(order.id, item.id, -1)}
                                                                                className="w-5 h-5 flex items-center justify-center rounded hover:bg-white text-xs"
                                                                            >
                                                                                {item.quantity === 1 ? <HiOutlineTrash className="w-3 h-3 text-red-500" /> : <HiOutlineMinus className="w-3 h-3" />}
                                                                            </button>
                                                                            <span className="text-xs font-bold w-4 text-center">{item.quantity}</span>
                                                                            <button
                                                                                onClick={() => updateTakeawayOrderQuantity(order.id, item.id, 1)}
                                                                                className="w-5 h-5 flex items-center justify-center rounded hover:bg-white text-xs"
                                                                            >
                                                                                <HiOutlinePlus className="w-3 h-3" />
                                                                            </button>
                                                                        </div>
                                                                        <button
                                                                            onClick={() => toggleTakeawayIkram(order.id, item.id)}
                                                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${item.isIkram
                                                                                ? 'bg-blue-600 text-white'
                                                                                : 'bg-blue-50 text-blue-600 border border-blue-200 hover:bg-blue-100'
                                                                                }`}
                                                                        >
                                                                            İkram
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                    {takeawayOrders.filter(o => o.status === 'bekleyen' || o.deliveryStatus === 'pending').length > 0 && (
                                        <div className="p-3 bg-gray-50 border-t border-gray-100 flex justify-between items-center">
                                            <span className="text-xs font-bold text-gray-500">Bekleyen Toplam</span>
                                            <span className="text-lg font-bold text-orange-600">
                                                ₺{takeawayOrders.filter(o => o.status === 'bekleyen' || o.deliveryStatus === 'pending').reduce((sum, o) => sum + o.total, 0).toFixed(2)}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="p-4 border-t border-gray-100 bg-gray-50 space-y-3">
                                <button
                                    onClick={() => {
                                        startNewTakeawayOrder();
                                        setShowTakeawayProductSelector(true);
                                    }}
                                    className="w-full py-3 bg-orange-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-orange-600 transition-colors shadow-lg shadow-orange-500/30"
                                >
                                    <HiOutlinePlus className="w-5 h-5" />
                                    Yeni Sipariş
                                </button>
                                <button
                                    onClick={cancelSelectedOrders}
                                    disabled={selectedPendingOrderIds.size === 0}
                                    className={`w-full py-2.5 font-bold rounded-lg transition-colors flex items-center justify-center gap-2 ${selectedPendingOrderIds.size > 0
                                        ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
                                        : 'bg-gray-100 text-gray-400'
                                        }`}
                                >
                                    <HiOutlineTrash className="w-5 h-5" />
                                    Siparişi İptal Et
                                </button>
                                <button
                                    onClick={() => setIsTakeawaySelected(false)}
                                    className="w-full py-2.5 bg-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-300 transition-colors flex items-center justify-center gap-2"
                                >
                                    <HiXMark className="w-5 h-5" />
                                    Kapat
                                </button>
                            </div>

                            {/* Product Selector Overlay */}
                            {showTakeawayProductSelector && (
                                <div className="absolute inset-x-0 bottom-0 top-20 bg-white rounded-t-2xl shadow-2xl z-20 flex flex-col animate-in slide-in-from-bottom duration-300">
                                    <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-orange-50">
                                        <h3 className="font-bold text-lg text-gray-800">Ürün Seç</h3>
                                        <button onClick={() => setShowTakeawayProductSelector(false)} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200">
                                            <HiXMark className="w-5 h-5" />
                                        </button>
                                    </div>
                                    <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-3">
                                        {products.map(product => (
                                            <button
                                                key={product.id}
                                                onClick={() => addItemToTakeaway(product)}
                                                className="p-3 border border-gray-200 rounded-xl hover:border-orange-400 hover:bg-orange-50/50 text-left transition-colors flex flex-col gap-1"
                                            >
                                                <span className="font-bold text-gray-900">{product.name}</span>
                                                <span className="text-sm text-gray-500">{product.category}</span>
                                                <span className="text-orange-500 font-bold mt-auto">₺{product.price}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )
            }

            {/* Takeaway Detail Popup */}
            {
                showTakeawayDetailPopup && (
                    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                            {/* Popup Header */}
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gradient-to-r from-orange-50 to-amber-50">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                        <HiOutlineShoppingBag className="w-6 h-6 text-orange-500" />
                                        Takeaway Günlük Detay Raporu
                                    </h3>
                                    <p className="text-sm text-gray-500 mt-1">
                                        {new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} • 00:00 - 24:00
                                    </p>
                                </div>
                                <button
                                    onClick={() => setShowTakeawayDetailPopup(false)}
                                    className="text-gray-400 hover:text-gray-600 transition-colors p-2 hover:bg-gray-100 rounded-full"
                                >
                                    <HiXMark className="w-6 h-6" />
                                </button>
                            </div>

                            {/* Popup Content */}
                            <div id="takeaway-print-area" className="flex-1 overflow-y-auto p-6 space-y-6">
                                {/* Summary Stats */}
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="p-4 bg-orange-50 rounded-xl border border-orange-100">
                                        <div className="text-xs font-bold text-orange-600 uppercase">Toplam Sipariş</div>
                                        <div className="text-2xl font-bold text-gray-900 mt-1">{takeawayOrders.length}</div>
                                    </div>
                                    <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
                                        <div className="text-xs font-bold text-amber-600 uppercase">Toplam Ciro</div>
                                        <div className="text-2xl font-bold text-gray-900 mt-1">₺{dailyTakeawayTotal.toFixed(2)}</div>
                                    </div>
                                    <div className="p-4 bg-yellow-50 rounded-xl border border-yellow-100">
                                        <div className="text-xs font-bold text-yellow-600 uppercase">Ortalama</div>
                                        <div className="text-2xl font-bold text-gray-900 mt-1">
                                            ₺{takeawayOrders.length > 0 ? (dailyTakeawayTotal / takeawayOrders.length).toFixed(2) : '0.00'}
                                        </div>
                                    </div>
                                </div>

                                {/* Orders Table */}
                                <div>
                                    <h4 className="font-bold text-gray-800 mb-3">Sipariş Detayları</h4>
                                    {takeawayOrders.length === 0 ? (
                                        <div className="text-center py-8 text-gray-400">
                                            <p>Bugün için takeaway sipariş bulunmuyor.</p>
                                        </div>
                                    ) : (
                                        <div className="border border-gray-200 rounded-xl overflow-hidden">
                                            <table className="w-full text-sm">
                                                <thead className="bg-gray-50 text-gray-600">
                                                    <tr>
                                                        <th className="px-4 py-3 text-left font-bold">Sipariş No</th>
                                                        <th className="px-4 py-3 text-left font-bold">Saat</th>
                                                        <th className="px-4 py-3 text-left font-bold">Ürünler</th>
                                                        <th className="px-4 py-3 text-left font-bold">Durum</th>
                                                        <th className="px-4 py-3 text-right font-bold">Tutar</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {takeawayOrders.map(order => {
                                                        let orderItems: any[] = [];
                                                        try {
                                                            const parsed = JSON.parse(order.items);
                                                            orderItems = Array.isArray(parsed) ? parsed : [];
                                                        } catch (e) { orderItems = []; }
                                                        return (
                                                            <tr key={order.id} className="hover:bg-gray-50">
                                                                <td className="px-4 py-3 font-mono text-gray-500">#{order.id}</td>
                                                                <td className="px-4 py-3 text-gray-600">
                                                                    {new Date(order.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                                                                </td>
                                                                <td className="px-4 py-3 text-gray-600">
                                                                    {orderItems.map(i => `${i.name} x${i.quantity}`).join(', ')}
                                                                </td>
                                                                <td className="px-4 py-3">
                                                                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${order.status === 'tamamlandı' ? 'bg-green-100 text-green-700' :
                                                                        order.status === 'hazırlanıyor' ? 'bg-amber-100 text-amber-700' :
                                                                            'bg-gray-100 text-gray-600'
                                                                        }`}>
                                                                        {order.status}
                                                                    </span>
                                                                </td>
                                                                <td className="px-4 py-3 text-right font-bold text-gray-900">₺{order.total.toFixed(2)}</td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                                <tfoot className="bg-gray-50 font-bold">
                                                    <tr>
                                                        <td colSpan={4} className="px-4 py-3 text-right text-gray-700">TOPLAM</td>
                                                        <td className="px-4 py-3 text-right text-xl text-orange-600">₺{dailyTakeawayTotal.toFixed(2)}</td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Popup Footer */}
                            <div className="p-6 border-t border-gray-100 flex justify-end gap-3 bg-gray-50">
                                <button
                                    onClick={() => setShowTakeawayDetailPopup(false)}
                                    className="px-6 py-2.5 font-bold text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-lg transition-colors"
                                >
                                    Kapat
                                </button>
                                <button
                                    onClick={() => {
                                        const printContent = document.getElementById('takeaway-print-area');
                                        const win = window.open('', '', 'height=700,width=1000');
                                        if (win && printContent) {
                                            win.document.write('<html><head><title>Takeaway Günlük Raporu</title>');
                                            win.document.write('<link href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" rel="stylesheet">');
                                            win.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }</style>');
                                            win.document.write('</head><body class="p-8">');
                                            win.document.write('<div class="flex items-center gap-3 mb-6">');
                                            win.document.write('<h1 class="text-2xl font-bold">MODART - Takeaway Günlük Raporu</h1>');
                                            win.document.write('</div>');
                                            win.document.write(`<p class="mb-6 text-gray-500">${new Date().toLocaleString('tr-TR')}</p>`);
                                            win.document.write(printContent.innerHTML);
                                            win.document.write('</body></html>');
                                            win.document.close();
                                            win.print();
                                        }
                                    }}
                                    className="px-6 py-2.5 bg-orange-500 text-white font-bold rounded-lg hover:bg-orange-600 flex items-center gap-2 shadow-lg shadow-orange-500/30"
                                >
                                    <HiOutlineArrowDownTray className="w-5 h-5" />
                                    PDF İndir
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
