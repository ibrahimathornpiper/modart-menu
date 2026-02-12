export const CATEGORIES = [
    'Tümü',
    'Kahve',
    'Çay',
    'Tatlı',
    'Atıştırmalık',
    'Soğuk İçecekler',
    'Özel Karışımlar'
];

export const PRODUCTS = [
    {
        id: 1,
        name: 'Espresso',
        description: 'Yoğun ve zengin aromalı tek shot espresso.',
        price: 60,
        category: 'Kahve',
        image: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?q=80&w=2670&auto=format&fit=crop',
        rating: 4.8,
        reviews: 124,
        calories: 5,
        prepTime: '2 dk'
    },
    {
        id: 2,
        name: 'Latte',
        description: 'Espresso ve buharda ısıtılmış kadifemsi sütün mükemmel uyumu.',
        price: 85,
        category: 'Kahve',
        image: 'https://images.unsplash.com/photo-1570968992193-73db523309e0?q=80&w=2670&auto=format&fit=crop',
        rating: 4.9,
        reviews: 215,
        calories: 120,
        prepTime: '4 dk'
    },
    {
        id: 3,
        name: 'Cappuccino',
        description: 'Eşit oranda espresso, sıcak süt ve süt köpüğü.',
        price: 85,
        category: 'Kahve',
        image: 'https://images.unsplash.com/photo-1572442388796-11668a67e569?q=80&w=2670&auto=format&fit=crop',
        rating: 4.7,
        reviews: 180,
        calories: 100,
        prepTime: '4 dk'
    },
    {
        id: 4,
        name: 'Americano',
        description: 'Sıcak su ile inceltilmiş yoğun espresso lezzeti.',
        price: 75,
        category: 'Kahve',
        image: 'https://images.unsplash.com/photo-1551033406-611cf9a28f67?q=80&w=2574&auto=format&fit=crop',
        rating: 4.6,
        reviews: 150,
        calories: 10,
        prepTime: '3 dk'
    },
    {
        id: 5,
        name: 'San Sebastian Cheesecake',
        description: 'İçi akışkan, üzeri karamelize yanık dokulu meşhur cheesecake.',
        price: 180,
        category: 'Tatlı',
        image: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?q=80&w=2670&auto=format&fit=crop',
        rating: 5.0,
        reviews: 320,
        calories: 450,
        prepTime: 'Hazır'
    },
    {
        id: 6,
        name: 'V60 Pour Over',
        description: 'Özel V60 demleme yöntemiyle hazırlanan berrak ve aromatik filtre kahve.',
        price: 95,
        category: 'Kahve',
        image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?q=80&w=2670&auto=format&fit=crop',
        rating: 4.9,
        reviews: 85,
        calories: 5,
        prepTime: '6 dk'
    },
    {
        id: 7,
        name: 'Mozaik Pasta',
        description: 'Bisküvi ve çikolatanın klasik buluşması.',
        price: 110,
        category: 'Tatlı',
        image: 'https://images.unsplash.com/photo-1621303837174-89787a7d4729?q=80&w=2670&auto=format&fit=crop',
        rating: 4.7,
        reviews: 140,
        calories: 320,
        prepTime: 'Hazır'
    },
    {
        id: 8,
        name: 'Iced Latte',
        description: 'Buzlu, ferahlatıcı sütlü espresso deneyimi.',
        price: 90,
        category: 'Soğuk İçecekler',
        image: 'https://images.unsplash.com/photo-1517701604599-bb29b5c5090c?q=80&w=2670&auto=format&fit=crop',
        rating: 4.8,
        reviews: 245,
        calories: 120,
        prepTime: '3 dk'
    }
];

export interface Order {
    id: string;
    date: string;
    items: string[];
    total: number;
}

export interface Customer {
    id: number;
    name: string;
    email: string;
    phone: string;
    source: string;
    spend: number;
    workshops: number;
    lastVisit: string;
    notes: string;
    orders: Order[];
}

export const CUSTOMERS: Customer[] = [
    {
        id: 1,
        name: 'Zeynep Yılmaz',
        email: 'zeynep.yilmaz@email.com',
        phone: '0555 123 45 67',
        source: 'Instagram',
        spend: 1250,
        workshops: 2,
        lastVisit: '2 gün önce',
        notes: 'Kahve tutkunu',
        orders: [
            { id: 'ORD-001', date: '2024-01-15', items: ['Latte', 'Cheesecake'], total: 205 },
            { id: 'ORD-002', date: '2024-01-10', items: ['Americano'], total: 75 },
            { id: 'ORD-003', date: '2023-12-28', items: ['Cappuccino', 'Tiramisu'], total: 215 },
        ]
    },
    {
        id: 2,
        name: 'Ahmet Demir',
        email: 'ahmet.demir@email.com',
        phone: '0532 987 65 43',
        source: 'Google',
        spend: 450,
        workshops: 0,
        lastVisit: '1 hafta önce',
        notes: '',
        orders: [
            { id: 'ORD-004', date: '2024-01-05', items: ['V60', 'Kruvasan'], total: 180 },
        ]
    },
    {
        id: 3,
        name: 'Ayşe Kaya',
        email: 'ayse.kaya@email.com',
        phone: '0544 321 67 89',
        source: 'Manuel',
        spend: 2800,
        workshops: 5,
        lastVisit: 'Bugün',
        notes: 'VIP Müşteri',
        orders: [
            { id: 'ORD-005', date: '2024-01-16', items: ['Cortado', 'San Sebastian'], total: 240 },
            { id: 'ORD-006', date: '2024-01-12', items: ['Flat White'], total: 90 },
            { id: 'ORD-007', date: '2024-01-08', items: ['Latte', 'Brownie'], total: 160 },
            { id: 'ORD-008', date: '2024-01-01', items: ['Filter Coffee'], total: 70 },
        ]
    },
    { id: 4, name: 'Mehmet Çelik', email: 'mehmet.celik@email.com', phone: '0533 555 11 22', source: 'Facebook', spend: 120, workshops: 0, lastVisit: '3 hafta önce', notes: '', orders: [] },
    { id: 5, name: 'Elif Şahin', email: 'elif.sahin@email.com', phone: '0505 666 77 88', source: 'Instagram', spend: 950, workshops: 1, lastVisit: 'Dün', notes: '', orders: [] },
    { id: 6, name: 'Can Yıldız', email: 'can.yildiz@email.com', phone: '0530 444 99 00', source: 'Google', spend: 3200, workshops: 4, lastVisit: '4 gün önce', notes: 'Potansiyel kopya?', orders: [] },
    { id: 7, name: 'Can Yıldız', email: 'can.yildiz2@email.com', phone: '0530 444 99 00', source: 'Manuel', spend: 0, workshops: 0, lastVisit: 'Yeni Kayıt', notes: 'Potansiyel kopya?', orders: [] },
];
