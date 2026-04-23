import express from 'express';
import { prisma } from './db';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import { Strategy as InstagramStrategy } from 'passport-instagram';
import Stripe from 'stripe';
import { GoogleGenAI } from '@google/genai';
import xlsx from 'xlsx';

const router = express.Router();

// Helper to ensure names are never emails
const getCleanName = (name: string | null | undefined, username: string): string => {
    const val = name || username || "Misafir";
    if (typeof val === 'string' && val.includes('@')) {
        return val.split('@')[0];
    }
    return val;
};

// Helper: Calculate Dates for Tokens
const calculateTokenDates = (startDate: Date, count: number, schedules: any[]) => {
    const dates: { date: Date, schedule: any }[] = [];
    let currentDate = new Date(startDate);
    // currentDate.setDate(currentDate.getDate() + 1); // Removed: start from today to check times

    // Find first valid session
    let firstSessionDate: Date | null = null;
    let selectedSchedule: any = null;

    // Search next 14 days
    for (let i = 0; i < 14; i++) {
        const day = currentDate.getDay(); // 0=Sun
        const dbDay = day === 0 ? 7 : day;

        const schedule = schedules.find((s: any) => s.dayOfWeek === dbDay);
        if (schedule) {
            const potentialDate = new Date(currentDate);
            const [hours, mins] = schedule.time.split(':').map(Number);
            potentialDate.setHours(hours, mins, 0, 0);

            // Check if strictly after start date
            if (potentialDate > startDate) {
                firstSessionDate = potentialDate;
                selectedSchedule = schedule;
                break;
            }
        }
        currentDate.setDate(currentDate.getDate() + 1);
    }

    if (!firstSessionDate || !selectedSchedule) {
        return [];
    }

    // Generate weekly dates
    for (let i = 0; i < count; i++) {
        const tokenDate = new Date(firstSessionDate);
        tokenDate.setDate(tokenDate.getDate() + (i * 7));
        dates.push({ date: tokenDate, schedule: selectedSchedule });
    }
    return dates;
};

// ============ PASSPORT CONFIG ============
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID || 'dummy',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'dummy',
    callbackURL: "/api/auth/google/callback"
}, async (accessToken: any, refreshToken: any, profile: any, done: any) => {
    try {
        const email = profile.emails?.[0]?.value;
        const name = profile.displayName;
        const user = await getOrCreateSocialUser({ email, name, source: 'Google' });
        return done(null, user);
    } catch (err) {
        return done(err);
    }
}));

passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_APP_ID || 'dummy',
    clientSecret: process.env.FACEBOOK_APP_SECRET || 'dummy',
    callbackURL: "/api/auth/facebook/callback",
    profileFields: ['id', 'displayName', 'emails']
}, async (accessToken: any, refreshToken: any, profile: any, done: any) => {
    try {
        const email = profile.emails?.[0]?.value;
        const name = profile.displayName;
        const user = await getOrCreateSocialUser({ email, name, source: 'Facebook' });
        return done(null, user);
    } catch (err) {
        return done(err);
    }
}));

// Instagram Strategy often requires Facebook Business Login now, 
// using generic OAuth2 or specific strategy if available.
passport.use(new InstagramStrategy({
    clientID: process.env.INSTAGRAM_CLIENT_ID || 'dummy',
    clientSecret: process.env.INSTAGRAM_CLIENT_SECRET || 'dummy',
    callbackURL: "/api/auth/instagram/callback"
}, async (accessToken: any, refreshToken: any, profile: any, done: any) => {
    try {
        const name = profile.displayName || profile.username;
        const user = await getOrCreateSocialUser({ name, source: 'Instagram' });
        return done(null, user);
    } catch (err) {
        return done(err);
    }
}));

// Helper for social login de-duplication and sync
async function getOrCreateSocialUser(data: { email?: string, name: string, source: string }) {
    // 1. Sync with Customer (CRM)
    const customer = await getOrCreateUser({
        name: data.name,
        email: data.email,
        source: data.source
    });

    // 2. Sync with User (Auth)
    const username = data.email || `social_${data.source.toLowerCase()}_${Date.now()}`;
    let user = await prisma.user.findUnique({ where: { username } });

    if (!user) {
        user = await prisma.user.create({
            data: {
                username,
                name: getCleanName(data.name || customer?.name, username),
                email: data.email,
                password: bcrypt.hashSync(Math.random().toString(36), 10), // Random password
                role: 'user'
            }
        });
    } else if (!user.name || user.name.includes('@')) {
        const syncedName = getCleanName(data.name || customer?.name, username);
        if (user.name !== syncedName) {
            user = await prisma.user.update({
                where: { id: user.id },
                data: { name: syncedName }
            });
        }
    }
    return user;
}

// ============ AUTH ROUTES ============
router.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get('/auth/google/callback',
    passport.authenticate('google', { session: false }),
    (req: any, res) => {
        const token = jwt.sign({ id: req.user.id, username: req.user.username }, process.env.JWT_SECRET || 'secret');
        res.redirect(`${process.env.AUTH_REDIRECT_URL || '/'}?token=${token}&user=${encodeURIComponent(JSON.stringify(req.user))}`);
    }
);

router.get('/auth/facebook', passport.authenticate('facebook', { scope: ['email'] }));
router.get('/auth/facebook/callback',
    passport.authenticate('facebook', { session: false }),
    (req: any, res) => {
        const token = jwt.sign({ id: req.user.id, username: req.user.username }, process.env.JWT_SECRET || 'secret');
        res.redirect(`${process.env.AUTH_REDIRECT_URL || '/'}?token=${token}&user=${encodeURIComponent(JSON.stringify(req.user))}`);
    }
);

router.get('/auth/instagram', passport.authenticate('instagram'));
router.get('/auth/instagram/callback',
    passport.authenticate('instagram', { session: false }),
    (req: any, res) => {
        const token = jwt.sign({ id: req.user.id, username: req.user.username }, process.env.JWT_SECRET || 'secret');
        res.redirect(`${process.env.AUTH_REDIRECT_URL || '/'}?token=${token}&user=${encodeURIComponent(JSON.stringify(req.user))}`);
    }
);

// Configure Multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(process.cwd(), 'public/uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage });

// === HELPER: User Deduplication (Task 3) ===
async function getOrCreateUser(userData: { name?: string, phone?: string, email?: string, source?: string }) {
    const { name, phone, email, source = 'Manual' } = userData;
    if (!phone && !email) return null; // Can't de-dupe without identifiers

    // 1. Priority: Phone
    if (phone) {
        const existing = await prisma.customer.findFirst({ where: { phone } });
        if (existing) {
            // Merge email and update source if needed
            const updateData: any = {};
            if (email && !existing.email) updateData.email = email;
            if (source !== 'Manual' && existing.source === 'Manual') updateData.source = source;

            if (Object.keys(updateData).length > 0) {
                return await prisma.customer.update({ where: { id: existing.id }, data: updateData });
            }
            return existing;
        }
    }

    // 2. Secondary: Email
    if (email) {
        const existing = await prisma.customer.findUnique({ where: { email } });
        if (existing) {
            const updateData: any = {};
            if (phone && !existing.phone) updateData.phone = phone;
            if (source !== 'Manual' && existing.source === 'Manual') updateData.source = source;

            if (Object.keys(updateData).length > 0) {
                return await prisma.customer.update({ where: { id: existing.id }, data: updateData });
            }
            return existing;
        }
    }

    // 3. Create
    return await prisma.customer.create({
        data: {
            name: name || 'Guest',
            email: email || `guest-${Date.now()}@modart.com`,
            phone: phone,
            source: source,
            segment: 'new',
            ordersCount: 0,
            totalSpent: 0,
            lastVisit: new Date().toISOString()
        }
    });
}


// ============ FILE UPLOAD ============
router.post('/upload', upload.single('image'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }
        // Return URL relative to server root
        const imageUrl = `/uploads/${req.file.filename}`;
        res.json({ url: imageUrl });
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ message: 'Upload failed' });
    }
});

// ============ PRODUCTS ============
router.get('/products', async (req, res) => {
    try {
        const products = await prisma.product.findMany({
            orderBy: { name: 'asc' }
        });
        res.json(products);
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ error: 'Failed to fetch products' });
    }
});

router.get('/products/pos-sorted', async (req, res) => {
    try {
        // 1. Fetch all products via raw SQL to include isShortcut/posPosition
        const allProducts: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM "Product"`);

        // 2. Identify Manual Shortcuts (isShortcut = true)
        const shortcuts = allProducts
            .filter(p => p.isShortcut)
            .sort((a, b) => (a.posPosition || 999) - (b.posPosition || 999));

        // 3. All shortcuts go to prioritized (no limit)
        let prioritized: any[] = [...shortcuts];

        // 4. Alphabetical List (Excluding prioritized items)
        const alphabetical = allProducts
            .filter(p => !prioritized.some(pr => pr.id === p.id))
            .sort((a, b) => a.name.localeCompare(b.name));

        res.json({
            prioritized: prioritized.map(({ count, ...p }: any) => p),
            alphabetical
        });
    } catch (error) {
        console.error('Error fetching sorted products:', error);
        res.status(500).json({ error: 'Failed to fetch sorted products' });
    }
});

router.post('/products', async (req, res) => {
    try {
        const product = await prisma.product.create({
            data: req.body
        });
        res.json(product);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create product' });
    }
});

router.patch('/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { isShortcut, posPosition, ...rest } = req.body;

        // Update standard fields via Prisma ORM
        if (Object.keys(rest).length > 0) {
            await prisma.product.update({ where: { id }, data: rest });
        }

        // Update shortcut fields via raw SQL (handles schema fields not yet in generated Prisma client)
        if (isShortcut !== undefined) {
            const pos = posPosition ?? null;
            await prisma.$executeRawUnsafe(
                `UPDATE "Product" SET "isShortcut" = $1, "posPosition" = $2 WHERE "id" = $3`,
                isShortcut, pos, id
            );
        }

        const updated = await prisma.$queryRawUnsafe(`SELECT * FROM "Product" WHERE "id" = $1`, id);
        res.json(Array.isArray(updated) ? updated[0] : updated);
    } catch (error) {
        console.error('Product update error:', error);
        res.status(500).json({ error: 'Failed to update product' });
    }
});

router.delete('/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.product.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete product' });
    }
});

router.post('/products/bulk', async (req, res) => {
    try {
        const products = req.body;
        if (!Array.isArray(products)) {
            return res.status(400).json({ error: 'Invalid data format' });
        }
        const created = await prisma.product.createMany({
            data: products
        });
        res.json(created);
    } catch (error) {
        res.status(500).json({ error: 'Failed to bulk create products' });
    }
});


// ============ CAMPAIGNS ============
router.get('/campaigns', async (req, res) => {
    try {
        const campaigns = await prisma.campaign.findMany();
        res.json(campaigns);
    } catch (error) {
        console.error('Error fetching campaigns:', error);
        res.status(500).json({ error: 'Failed to fetch campaigns' });
    }
});

router.post('/campaigns', async (req, res) => {
    try {
        const campaign = await prisma.campaign.create({ data: req.body });
        res.json(campaign);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create campaign' });
    }
});

router.patch('/campaigns/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const campaign = await prisma.campaign.update({
            where: { id },
            data: req.body
        });
        res.json(campaign);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update campaign' });
    }
});


router.delete('/campaigns/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.campaign.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete campaign' });
    }
});


// ============ STOCKS ============
router.post('/stocks/bulk-upload', (req, res, next) => {
    upload.single('file')(req, res, (err) => {
        if (err) {
            console.error('Multer upload error:', err);
            return res.status(500).json({ error: 'Multer error', details: err.message || err.toString() });
        }
        next();
    });
}, async (req, res) => {
    try {
        console.log('Received bulk-upload request, file: ', req.file ? req.file.originalname : 'none');
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        // Parse the workbook
        const workbook = xlsx.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];

        // Convert sheet to JSON array of arrays to handle the 2 header rows
        const rows = xlsx.utils.sheet_to_json(sheet, { header: 1 }) as any[][];

        if (rows.length < 2) {
            return res.status(400).json({ error: 'File contains no valid English headers on the second row.' });
        }

        // The second row corresponds to the English keys
        const keys = rows[1];
        const dataRows = rows.slice(2);

        // Convert to objects mapping English keys to row values
        const parsedData = dataRows.map(rowArray => {
            const obj: any = {};
            keys.forEach((key: string, idx: number) => {
                if (key) {
                    obj[key.trim()] = rowArray[idx];
                }
            });
            return obj;
        });

        // Filter valid parsed data and map to Prisma Stock model
        const validStocks: any[] = [];

        parsedData.forEach(item => {
            // Mapping English headers from user's template to DB model
            const name = item.label || item.variantName1 || item.stockCode;
            if (!name) return; // Skip if basically no identifier

            // Default safe numbers
            const stock = parseFloat(item.stockAmount) || 0;
            const price = parseFloat(item.price1) || 0;
            const minStock = 0; // Or from a certain column if defined later
            const unit = item.unit || 'Adet';

            // Map legacy categories to new 3 sections
            const csvGroup = (item.mainCategory || item.category || 'Kafe Ürünleri');
            const rawCategory = csvGroup.toLowerCase();
            let section = 'Kafe'; // Default
            if (rawCategory.includes('atölye') || rawCategory.includes('workshop')) {
                section = 'Atölye';
            } else if (rawCategory.includes('ürün') || rawCategory.includes('ekipman')) {
                section = 'Urunler';
            } else if (rawCategory.includes('kafe')) {
                section = 'Kafe';
            }

            validStocks.push({
                name: String(name).trim(),
                group: String(csvGroup).trim(),
                section: section,
                unit: String(unit).trim(),
                stock: stock,
                minStock: minStock,
                price: price,
                lastRestocked: new Date().toISOString(),
                autoDeduct: true
            });
        });

        if (validStocks.length === 0) {
            return res.status(400).json({ error: 'No valid products found in the file to create.' });
        }

        // Insert or Update existing items based on their names
        let createdCount = 0;
        let updatedCount = 0;

        for (const item of validStocks) {
            const existingStock = await prisma.stock.findFirst({
                where: { name: item.name }
            });

            if (existingStock) {
                await prisma.stock.update({
                    where: { id: existingStock.id },
                    data: {
                        group: item.group,
                        section: item.section,
                        unit: item.unit,
                        stock: item.stock,
                        minStock: item.minStock,
                        price: item.price,
                        lastRestocked: item.lastRestocked,
                        autoDeduct: item.autoDeduct
                    }
                });
                updatedCount++;
            } else {
                await prisma.stock.create({
                    data: item
                });
                createdCount++;
            }
        }

        // Try to remove temporary uploaded file
        try {
            fs.unlinkSync(req.file.path);
        } catch (e) { }

        res.json({ success: true, count: createdCount + updatedCount, message: `${createdCount} products imported, ${updatedCount} products updated.` });
    } catch (error) {
        console.error('Bulk upload error:', error);
        res.status(500).json({ error: 'Failed to process bulk upload file' });
    }
});

router.get('/stocks', async (req, res) => {
    try {
        const stocks = await prisma.stock.findMany();
        res.json(stocks);
    } catch (error) {
        console.error('Error fetching stocks:', error);
        res.status(500).json({ error: 'Failed to fetch stocks' });
    }
});

router.post('/stocks', async (req, res) => {
    try {
        const stock = await prisma.stock.create({ data: req.body });
        res.json(stock);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create stock' });
    }
});

router.patch('/stocks/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const stock = await prisma.stock.update({
            where: { id },
            data: req.body
        });
        res.json(stock);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update stock' });
    }
});

router.delete('/stocks/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.stock.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete stock' });
    }
});

// ============ CATEGORIES ============
router.get('/categories', async (req, res) => {
    try {
        const categories = await prisma.category.findMany({
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

router.post('/categories', async (req, res) => {
    try {
        const { name, type = 'urunler' } = req.body;
        const newCategory = await prisma.category.create({
            data: { name, type }
        });
        res.json(newCategory);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create category' });
    }
});

router.delete('/categories/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        await prisma.category.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete category' });
    }
});


// ============ WORKSHOPS ============
router.get('/workshops', async (req, res) => {
    try {
        const workshops = await prisma.workshop.findMany({
            orderBy: { date: 'desc' }
        });
        res.json(workshops);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch workshops' });
    }
});

router.post('/workshops', async (req, res) => {
    try {
        const workshop = await prisma.workshop.create({ data: req.body });
        res.json(workshop);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create workshop' });
    }
});

router.patch('/workshops/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const workshop = await prisma.workshop.update({
            where: { id },
            data: req.body
        });
        res.json(workshop);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update workshop' });
    }
});

router.delete('/workshops/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.workshop.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete workshop' });
    }
});

// Note: Workshop Definition handlers (GET, POST, PATCH, DELETE) have been moved 
// to server.ts to bypass Prisma Client stability issues in this file.







// Workshop Registrations
router.get('/workshops/:id/registrations', async (req, res) => {
    try {
        const { id } = req.params;
        const registrations = await prisma.workshopRegistration.findMany({
            where: { workshopId: id }
        });
        res.json(registrations);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch registrations' });
    }
});

router.post('/workshops/:id/register', async (req, res) => {
    try {
        const { id } = req.params;
        const { userId, ...rest } = req.body;

        let customerId = rest.customerId;

        // Try to link to a customer if userId is provided and looks like a Customer ID
        // OR if contact details are provided, find/create customer
        if (!customerId) {
            if (userId && typeof userId === 'string') {
                // Try as UUID
                let customer = await prisma.customer.findUnique({ where: { id: userId } });

                // If not found, try as email/username (User login)
                if (!customer) {
                    // Find User first to get email
                    const user = await prisma.user.findUnique({ where: { username: userId } });
                    if (user && user.email) {
                        customer = await prisma.customer.findUnique({ where: { email: user.email } });
                    }
                }

                if (customer) {
                    customerId = customer.id;
                }
            } else if (rest.email || rest.phone) {
                // Auto-link/Create customer for guest registrations
                try {
                    const linked = await getOrCreateUser({
                        name: rest.userName,
                        email: rest.email,
                        phone: rest.phone
                    });
                    if (linked) customerId = linked.id;
                } catch (e) {
                    console.error("Auto-link customer failed", e);
                }
            }
        }

        // Get the target workshop to check for groupId
        const targetWorkshop = await prisma.workshop.findUnique({ where: { id } });
        if (!targetWorkshop) return res.status(404).json({ error: 'Workshop not found' });

        // Determine target workshop IDs (Single or Group)
        let targetWorkshopIds = [id];
        if (targetWorkshop.groupId) {
            const groupWorkshops = await prisma.workshop.findMany({
                where: { groupId: targetWorkshop.groupId },
                select: { id: true }
            });
            targetWorkshopIds = groupWorkshops.map(w => w.id);
        }

        // TOKEN VALIDATION (Phase 4)
        let availableTokens: any[] = [];
        if (customerId && targetWorkshop.definitionId && !rest.overrideTokenCheck) {
            availableTokens = await prisma.token.findMany({
                where: {
                    customerId: customerId,
                    definitionId: targetWorkshop.definitionId,
                    status: 'active',
                    registrationId: null // Unused token
                }
            });

            // Ensure they have enough tokens for the specific classes they are registering for
            if (availableTokens.length < targetWorkshopIds.length) {
                return res.status(403).json({ error: `Kayıt olmak için yeterli aktif hakkınız yok. Gerekli: ${targetWorkshopIds.length}, Mevcut: ${availableTokens.length}. Lütfen admin ile iletişime geçin.` });
            }
        }

        const results = [];

        // Register for all targets
        for (const wId of targetWorkshopIds) {
            // Check if already registered
            const existing = await prisma.workshopRegistration.findFirst({
                where: { workshopId: wId, OR: [{ customerId: customerId || 'xxx' }, { email: rest.email || 'xxx' }] }
            });

            if (!existing) {
                const registration = await prisma.workshopRegistration.create({
                    data: {
                        workshopId: wId,
                        customerId, // Optional link
                        userName: rest.userName || 'Unknown', // Required field
                        guestCount: rest.guestCount || 1,
                        guestNames: rest.guestNames || [],
                        email: rest.email,
                        phone: rest.phone
                    }
                });

                // Link a token if applicable
                if (availableTokens.length > 0 && !rest.overrideTokenCheck) {
                    const tokenToUse = availableTokens.pop();
                    await prisma.token.update({
                        where: { id: tokenToUse.id },
                        data: { registrationId: registration.id }
                    });
                }

                // Update workshop enrolled count
                await prisma.workshop.update({
                    where: { id: wId },
                    data: { enrolled: { increment: rest.guestCount || 1 } }
                });
                results.push(registration);
            }
        }

        res.json({ success: true, count: results.length });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Registration failed' });
    }
});

// Mark Attendance & Consumed Token
router.post('/workshops/:id/attendance/:registrationId', async (req, res) => {
    try {
        const { registrationId } = req.params;
        const { attended } = req.body; // true/false

        // 1. Update Registration
        const registration = await prisma.workshopRegistration.update({
            where: { id: parseInt(registrationId) },
            data: { attended }
        });

        // 2. Manage Token Status
        // Find token linked to this registration
        const token = await prisma.token.findFirst({
            where: { registrationId: parseInt(registrationId) }
        });

        if (token) {
            // If marking as attended -> used
            // If unmarking -> active
            await prisma.token.update({
                where: { id: token.id },
                data: {
                    status: attended ? 'used' : 'active',
                    usedAt: attended ? new Date() : null
                }
            });
        }

        res.json({ success: true, registration });
    } catch (error) {
        console.error('Attendance error:', error);
        res.status(500).json({ error: 'Failed to update attendance' });
    }
});

// Manual Add Frozen Customer
router.post('/workshops/:id/add-frozen-customer', async (req, res) => {
    try {
        const { id } = req.params; // Workshop ID
        const { customerId } = req.body;

        // 1. Get Workshop Info
        const workshop = await prisma.workshop.findUnique({
            where: { id },
            include: { definition: { include: { schedules: true } } }
        });
        if (!workshop) return res.status(404).json({ error: 'Workshop not found' });

        // 2. Find Frozen Tokens for this Definition
        const tokens = await prisma.token.findMany({
            where: {
                customerId,
                definitionId: workshop.definitionId,
                status: 'frozen'
            },
            orderBy: { validDate: 'asc' }
        });

        if (tokens.length === 0) {
            return res.status(400).json({ error: 'No frozen tokens found for this workshop type' });
        }

        // 3. Unfreeze All & Use One
        await prisma.$transaction(async (tx) => {
            // Unfreeze all
            await tx.token.updateMany({
                where: { id: { in: tokens.map(t => t.id) } },
                data: { status: 'active' }
            });

            // Consume first token for THIS workshop
            const firstToken = tokens[0];
            const now = new Date();

            // Link to this workshop registration
            const reg = await tx.workshopRegistration.create({
                data: {
                    workshopId: id,
                    customerId,
                    userName: 'Frozen Customer (Manual)', // Will fetch name in FE or join
                    guestCount: 1,
                    attended: false,
                    paid: true,
                    paymentMethod: 'Package'
                }
            });

            // Update first token
            await tx.token.update({
                where: { id: firstToken.id },
                data: {
                    validDate: new Date(workshop.date), // Set to this workshop date
                    registrationId: reg.id,
                    status: 'active' // Will be used when attendance is marked
                }
            });

            // Increment enrollment
            await tx.workshop.update({
                where: { id },
                data: { enrolled: { increment: 1 } }
            });

            // Reschedule Remaining Tokens
            const remainingTokens = tokens.slice(1);
            if (remainingTokens.length > 0) {
                // Calculate new dates starting from NEXT valid session
                // We use the same helper, but start date is this workshop date
                const newDates = calculateTokenDates(new Date(workshop.date), remainingTokens.length, workshop.definition.schedules);

                for (let i = 0; i < remainingTokens.length; i++) {
                    const token = remainingTokens[i];
                    const dateInfo = newDates[i];

                    if (dateInfo) {
                        await tx.token.update({
                            where: { id: token.id },
                            data: { validDate: dateInfo.date }
                        });

                        // Try to auto-register for future dates?
                        // Standard unfreeze logic does this. Let's do it too for consistency.
                        const dateStr = dateInfo.date.toISOString().split('T')[0];
                        const futureWorkshop = await tx.workshop.findFirst({
                            where: {
                                definitionId: workshop.definitionId,
                                date: { startsWith: dateStr }
                            }
                        });

                        if (futureWorkshop) {
                            const futureReg = await tx.workshopRegistration.create({
                                data: {
                                    workshopId: futureWorkshop.id,
                                    customerId,
                                    userName: 'Rescheduled',
                                    guestCount: 1,
                                    attended: false,
                                    paid: true,
                                    paymentMethod: 'Package'
                                }
                            });

                            await tx.token.update({
                                where: { id: token.id },
                                data: { registrationId: futureReg.id }
                            });

                            await tx.workshop.update({
                                where: { id: futureWorkshop.id },
                                data: { enrolled: { increment: 1 } }
                            });
                        }
                    }
                }
            }
        });

        res.json({ success: true, message: 'Active and registered' });

    } catch (error) {
        console.error('Frozen add error:', error);
        res.status(500).json({ error: 'Failed to add frozen customer' });
    }
});

// Update registration (attendance, payment)
router.patch('/workshops/:id/registrations/:regId', async (req, res) => {
    try {
        const { id, regId } = req.params;
        const { attended, paid, paymentMethod } = req.body;

        // Use transaction to ensure Order creation and Registration update happen together
        const result = await prisma.$transaction(async (tx) => {
            const registration = await tx.workshopRegistration.findUnique({
                where: { id: parseInt(regId) },
                include: { workshop: true }
            });

            if (!registration) throw new Error('Registration not found');

            // 1. Update Registration
            const updatedRegistration = await tx.workshopRegistration.update({
                where: { id: parseInt(regId) },
                data: {
                    attended,
                    paid,
                    paymentMethod
                }
            });

            // 2. If Payment is being marked as PAID (and wasn't before), create an Order record
            // This ensures the revenue appears in Analytics
            if (paid === true && registration.paid === false && registration.workshop) {
                const amount = registration.workshop.price * registration.guestCount;

                // Create Order Item JSON
                const orderItem = [{
                    id: registration.workshop.id,
                    name: `Atölye: ${registration.workshop.title}`,
                    price: registration.workshop.price,
                    quantity: registration.guestCount,
                    isWorkshop: true
                }];

                // Create Payment Record
                const paymentRecord = [{
                    amount: amount,
                    method: paymentMethod || 'Nakit',
                    timestamp: new Date().toISOString()
                }];

                await tx.order.create({
                    data: {
                        items: JSON.stringify(orderItem),
                        paidItems: JSON.stringify(orderItem),
                        total: amount,
                        paidTotal: amount,
                        status: 'tamamlandı',
                        deliveryStatus: 'completed',
                        customerId: registration.customerId,
                        customerName: registration.userName,
                        payments: JSON.stringify(paymentRecord),
                        createdAt: new Date() // Use current time for the transaction
                    }
                });

                // 3. Update Customer Stats
                if (registration.customerId) {
                    await tx.customer.update({
                        where: { id: registration.customerId },
                        data: {
                            totalSpent: { increment: amount },
                            ordersCount: { increment: 1 },
                            lastVisit: new Date().toISOString()
                        }
                    });
                }
            }

            // Handle Reversal? (Optional - requirement didn't specify, but good practice)
            // If paid goes from true to false, we might want to flag/void the order, 
            // but finding the specific order might be hard without a link. 
            // For now, we only handle the Positive flow as requested.

            return updatedRegistration;
        });

        res.json(result);
    } catch (error) {
        console.error("Registration Update Error:", error);
        res.status(500).json({ error: 'Failed to update registration' });
    }
});

router.delete('/workshops/:id/registrations/:regId', async (req, res) => {
    try {
        const { id, regId } = req.params;
        const registration = await prisma.workshopRegistration.delete({
            where: { id: parseInt(regId) }
        });

        // Update workshop enrolled count
        await prisma.workshop.update({
            where: { id },
            data: { enrolled: { decrement: registration.guestCount || 1 } }
        });

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete registration' });
    }
});


// ============ ANALYTICS ============
router.get('/analytics/z-reports', async (req, res) => {
    try {
        const reports = await prisma.zReport.findMany({
            orderBy: { date: 'desc' },
            take: 30 // Last 30 reports
        });
        res.json(reports);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch Z-Reports' });
    }
});

// Manual trigger for testing
router.post('/analytics/z-reports/trigger', async (req, res) => {
    try {
        const { generateZReport } = await import('./cron');
        await generateZReport();
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: (e as Error).message });
    }
});
router.get('/analytics/summary', async (req, res) => {
    try {
        const totalOrders = await prisma.order.count();

        // Robust calculation using findMany instead of aggregate to avoid SQLite/Prisma quirks
        // Fetch all orders with > 0 revenue to inspect
        const allRevenueOrders = await prisma.order.findMany({
            select: { paidTotal: true }
        });
        const totalRevenue = allRevenueOrders.reduce((sum, o) => sum + (o.paidTotal || 0), 0);

        // Daily Stats (Last 30 Days to catch payments on older orders)
        const now = new Date();
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const recentOrders = await prisma.order.findMany({
            where: {
                createdAt: { gte: thirtyDaysAgo }
            },
            select: {
                id: true,
                createdAt: true,
                paidTotal: true,
                total: true,
                payments: true,
                items: true,
                paidItems: true,
                status: true,
                deliveryStatus: true,
                customerId: true
            }
        });

        // Calculate today's stats (Using Turkey Time UTC+3)
        const turkeyOffset = 3 * 60 * 60 * 1000;
        const startOfTodayTurkeyUTC = new Date();
        startOfTodayTurkeyUTC.setTime(now.getTime() + turkeyOffset);
        startOfTodayTurkeyUTC.setUTCHours(0, 0, 0, 0);
        const startOfTodayInUTC = new Date(startOfTodayTurkeyUTC.getTime() - turkeyOffset);

        // Calculate stats based on actual payments made today
        let todayRevenue = 0;
        const paymentMethods = { cash: 0, credit: 0, debit: 0 };
        const todaysOrdersSet = new Set<number>();

        recentOrders.forEach((order: any) => {
            let orderPaidToday = 0;
            try {
                const payments = JSON.parse(order.payments || '[]');
                if (Array.isArray(payments) && payments.length > 0) {
                    payments.forEach((p: any) => {
                        if (new Date(p.timestamp || p.date) >= startOfTodayInUTC) {
                            orderPaidToday += p.amount;
                            const method = (p.method || 'Nakit').toLowerCase();
                            if (method === 'nakit' || method === 'cash') paymentMethods.cash += p.amount;
                            else if (method === 'kredi kartı' || method === 'credit') paymentMethods.credit += p.amount;
                            else if (method === 'banka kartı' || method === 'debit') paymentMethods.debit += p.amount;
                        }
                    });
                } else if (order.paidTotal > 0 && new Date(order.createdAt) >= startOfTodayInUTC) {
                    // Fallback for orders created today without explicit payment records
                    orderPaidToday = order.paidTotal;
                    paymentMethods.cash += order.paidTotal;
                }
            } catch (e) {
                if (order.paidTotal > 0 && new Date(order.createdAt) >= startOfTodayInUTC) {
                    orderPaidToday = order.paidTotal;
                    paymentMethods.cash += order.paidTotal;
                }
            }

            if (orderPaidToday > 0) {
                todayRevenue += orderPaidToday;
                todaysOrdersSet.add(order.id);
            }
        });

        const todaysOrders = recentOrders.filter((o: any) => todaysOrdersSet.has(o.id));
        const todayCount = todaysOrders.length;
        const averageOrder = todayCount > 0 ? todayRevenue / todayCount : 0;

        const discountMap: Record<string, { name: string, count: number, totalDiscount: number }> = {};
        todaysOrders.forEach((order: any) => {
            try {
                // Parse paidItems or items
                const orderItems = JSON.parse(order.paidItems || order.items || '[]');
                if (Array.isArray(orderItems)) {
                    orderItems.forEach((item: any) => {
                        const originalPrice = item.originalPrice !== undefined ? item.originalPrice : item.price;
                        let isIkram = item.price === 0 && originalPrice > 0;
                        if (item.name && item.name.includes('(İkram)')) isIkram = true;

                        if (originalPrice > item.price || isIkram) {
                            const discountAmount = (originalPrice - item.price) * (item.quantity || 1);
                            if (discountAmount > 0) {
                                // Clean name for display if it has (İkram) appended
                                const cleanName = item.name.replace(' (İkram)', '');
                                if (!discountMap[cleanName]) {
                                    discountMap[cleanName] = { name: cleanName, count: 0, totalDiscount: 0 };
                                }
                                discountMap[cleanName].count += (item.quantity || 1);
                                discountMap[cleanName].totalDiscount += discountAmount;
                            }
                        }
                    });
                }
            } catch (e) {
                // ignore parsing errors
            }
        });

        const topDiscountedProducts = Object.values(discountMap)
            .sort((a, b) => b.totalDiscount - a.totalDiscount)
            .slice(0, 10);

        res.json({
            totalOrders: todayCount,
            totalRevenue: todayRevenue,
            averageOrder: averageOrder,
            allTimeRevenue: totalRevenue,
            allTimeOrders: totalOrders,
            topProducts: [], // Existing logic doesn't calculate topProducts robustly yet unless needed elsewhere
            topDiscountedProducts: topDiscountedProducts,
            dailyStats: [],
            paymentMethods: paymentMethods
        });
    } catch (error) {
        console.error(error);
        res.json({
            totalOrders: 0,
            totalRevenue: 0,
            averageOrder: 0,
            allTimeRevenue: 0,
            allTimeOrders: 0,
            topProducts: [],
            topDiscountedProducts: [],
            dailyStats: [],
            paymentMethods: { cash: 0, credit: 0, debit: 0 }
        });
    }
});

router.post('/analytics/recommendations', async (req, res) => {
    try {
        const { itemIds } = req.body;
        if (!Array.isArray(itemIds) || itemIds.length === 0) {
            // Return random suggestions if cart empty
            const random = await prisma.product.findMany({ take: 5 });
            return res.json(random);
        }

        // fetch categories of items in cart
        const cartItems = await prisma.product.findMany({
            where: { id: { in: itemIds } },
            select: { category: true }
        });

        const liquidCategories = ['Kahve', 'Soğuk İçecekler', 'Çay', 'İçecek', 'Smoothie', 'Milkshake'];
        const solidCategories = ['Tatlı', 'Sandviç', 'Pastane', 'Yiyecek', 'Atıştırmalık', 'Tost'];

        let hasLiquid = false;
        let hasSolid = false;

        cartItems.forEach(item => {
            if (liquidCategories.includes(item.category)) hasLiquid = true;
            if (solidCategories.includes(item.category)) hasSolid = true;
        });

        let targetCategories: string[] = [];

        if (hasLiquid && !hasSolid) {
            targetCategories = solidCategories;
        } else if (hasSolid && !hasLiquid) {
            targetCategories = liquidCategories;
        } else {
            targetCategories = [...solidCategories, ...liquidCategories];
        }

        const recommendations = await prisma.product.findMany({
            where: {
                category: { in: targetCategories },
                id: { notIn: itemIds }
            }
        });

        const shuffled = recommendations.sort(() => 0.5 - Math.random()).slice(0, 5);

        // Fallback if not enough
        if (shuffled.length < 3) {
            const extra = await prisma.product.findMany({
                where: { id: { notIn: [...itemIds, ...shuffled.map(r => r.id)] } },
                take: 5 - shuffled.length
            });
            res.json([...shuffled, ...extra]);
        } else {
            res.json(shuffled);
        }

    } catch (error) {
        console.error('Recommendation Error:', error);
        res.status(500).json([]);
    }
});


// ============ AUTH (Basic Implementation) ============
router.post('/auth/login', async (req, res) => {
    const { username, password } = req.body;
    console.log('[LOGIN] Request received for:', username);
    try {
        console.log('[LOGIN] Querying DB...');
        const user = await prisma.user.findUnique({ where: { username } });
        console.log('[LOGIN] DB Query done. User:', user ? 'found' : 'not found');

        if (!user || !bcrypt.compareSync(password, user.password)) {
            console.log('[LOGIN] Invalid credentials');
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        console.log('[LOGIN] Signing JWT...');
        const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '1d' });
        console.log('[LOGIN] JWT Signed. Sending response.');

        // Attempt to find a synchronized name from Customer table if user name is missing
        let displayName = user.name;
        if (!displayName) {
            const customer = await prisma.customer.findFirst({
                where: { OR: [{ email: user.email || 'xxx' }, { name: user.username }] }
            });
            if (customer) {
                displayName = customer.name;
                // Sync back to User if possible
                await prisma.user.update({ where: { id: user.id }, data: { name: customer.name } }).catch(() => { });
            }
        }

        let parsedPermissions = null;
        if (user.permissions) {
            try {
                parsedPermissions = typeof user.permissions === 'string' ? JSON.parse(user.permissions) : user.permissions;
            } catch (e) {
                console.error('Failed to parse permissions:', e);
            }
        }

        res.json({
            token,
            user: {
                id: user.id,
                username: user.username,
                name: getCleanName(displayName, user.username),
                email: user.email,
                role: user.role,
                permissions: parsedPermissions
            }
        });
    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: 'Login failed', error: String(error) });
    }
});

router.post('/auth/register', async (req, res) => {
    const { username, password, email, name, phone } = req.body;
    try {
        const existingUser = await prisma.user.findUnique({ where: { username } });
        if (existingUser) return res.status(400).json({ message: 'User exists' });

        const hashedPassword = bcrypt.hashSync(password, 10);
        const user = await prisma.user.create({
            data: { username, password: hashedPassword, email, name: name || username }
        });

        // Create Customer Record for Admin Panel Visibility
        await getOrCreateUser({
            name: name || username,
            email: email,
            phone: phone,
            source: 'Manual'
        });

        const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '1d' });

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                name: getCleanName(name, username),
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Registration failed' });
    }
});

router.get('/auth/me', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: 'No token' });
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
        const user = await prisma.user.findUnique({ where: { id: decoded.id } });
        if (!user) return res.status(404).json({ message: 'User not found' });

        let displayName = user.name;
        if (!displayName || displayName.includes('@')) {
            const customer = await prisma.customer.findFirst({
                where: { OR: [{ email: user.email || 'xxx' }, { name: user.username }] }
            });
            if (customer) displayName = customer.name;
        }

        res.json({
            id: user.id,
            username: user.username,
            name: getCleanName(displayName, user.username),
            email: user.email,
            role: user.role
        });
    } catch (e) {
        res.status(401).json({ message: 'Invalid token' });
    }
});


router.post('/debug/finalize-attendance', async (req, res) => {
    try {
        const { finalizeAttendance } = await import('./cron');
        await finalizeAttendance();
        res.json({ success: true, message: 'Attendance finalization triggered' });
    } catch (e) {
        console.error('[DEBUG] Finalization error:', e);
        res.status(500).json({ error: 'Failed to finalize' });
    }
});
router.get('/customer-categories', async (req, res) => {
    try {
        const categories = await prisma.customerCategory.findMany({
            orderBy: { name: 'asc' }
        });
        res.json(categories);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch customer categories' });
    }
});

router.post('/customer-categories', async (req, res) => {
    try {
        const { name } = req.body;
        const category = await prisma.customerCategory.create({ data: { name } });
        res.json(category);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create customer category' });
    }
});

router.patch('/customer-categories/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name } = req.body;
        const category = await prisma.customerCategory.update({
            where: { id: parseInt(id) },
            data: { name }
        });
        res.json(category);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update customer category' });
    }
});

router.delete('/customer-categories/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        await prisma.customerCategory.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete customer category' });
    }
});

// ============ CUSTOMERS ============
router.get('/customers', async (req, res) => {
    try {
        const baseInclude = {
            orders: {
                select: { id: true, total: true, paidTotal: true, status: true }
            },
            registrations: {
                include: {
                    workshop: { select: { date: true, price: true, title: true } }
                }
            },
            category: true
        };

        let customers: any[];
        try {
            customers = await prisma.customer.findMany({
                include: { ...baseInclude, tokens: { select: { id: true, status: true } } }
            });
        } catch {
            // Fallback: tokens relation not available in this Prisma client version
            customers = await prisma.customer.findMany({ include: baseInclude });
        }

        const enhanced = customers.map((c: any) => {
            const ordersCount = c.orders.length;
            const workshopsAttended = c.registrations.filter((r: any) => r.attended).length;

            const ordersTotal = c.orders.reduce((sum: number, o: any) => sum + (Number(o.paidTotal) || 0), 0);

            const workshopsTotal = c.registrations.reduce((sum: number, r: any) => {
                if (r.paid && r.workshop?.price) {
                    return sum + (Number(r.workshop.price) * (r.guestCount || 1));
                }
                return sum;
            }, 0);

            const totalSpent = ordersTotal + workshopsTotal;

            const hasDebt = c.orders.some((o: any) => o.paidTotal < o.total);

            const hasAbsenteeism = c.registrations.some((r: any) => {
                if (!r.workshop?.date) return false;
                const workshopDate = new Date(r.workshop.date);
                const now = new Date();
                return workshopDate < now && !r.attended;
            });

            // Token archiving: check if customer has any remaining active tokens
            const totalTokens = (c.tokens || []).length;
            const activeTokens = (c.tokens || []).filter((t: any) => t.status === 'active' || t.status === 'frozen').length;
            const debtTokens = (c.tokens || []).filter((t: any) => t.status === 'debt').length;
            const remainingTokens = activeTokens - debtTokens;
            const hasActiveTokens = activeTokens > 0;

            const { orders, registrations, tokens, ...rest } = c;
            return {
                ...rest,
                totalSpent,
                ordersCount,
                workshopsAttended,
                hasDebt,
                hasAbsenteeism,
                hasActiveTokens,
                remainingTokens,
                totalTokens
            };
        });

        res.json(enhanced);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch customers' });
    }
});

router.post('/customers', async (req, res) => {
    try {
        const customer = await prisma.customer.create({ data: req.body });
        res.json(customer);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create customer' });
    }
});

router.patch('/customers/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const customer = await prisma.customer.update({
            where: { id },
            data: req.body
        });
        res.json(customer);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update customer' });
    }
});

router.delete('/customers/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.customer.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete customer' });
    }
});

router.get('/customers/:id/orders', async (req, res) => {
    try {
        const { id } = req.params;
        const orders = await prisma.order.findMany({
            where: { customerId: id },
            orderBy: { createdAt: 'desc' }
        });

        // Parse items JSON
        const parsedOrders = orders.map(o => ({
            ...o,
            items: typeof o.items === 'string' ? JSON.parse(o.items) : o.items
        }));

        res.json(parsedOrders);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch customer orders' });
    }
});

router.get('/customers/:id/workshops', async (req, res) => {
    try {
        const { id } = req.params;
        const registrations = await prisma.workshopRegistration.findMany({
            where: { customerId: id },
            include: { workshop: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(registrations);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch customer workshops' });
    }
});

// ============ CUSTOMER TOKENS (CRM) ============

router.get('/customers/:id/tokens', async (req, res) => {
    try {
        const { id } = req.params;
        const tokens = await prisma.token.findMany({
            where: { customerId: id },
            include: { definition: true },
            orderBy: { validDate: 'asc' }
        });

        // Group by definition
        const grouped: Record<string, any> = {};

        tokens.forEach(token => {
            const defId = token.definitionId || 'generic';
            if (!grouped[defId]) {
                grouped[defId] = {
                    definitionId: defId,
                    definitionName: token.definition?.name || 'Genel Hak',
                    totalTokens: 0,
                    usedTokens: 0,
                    remainingTokens: 0,
                    pendingTokens: 0,
                    status: 'active', // Default
                    tokens: [] // Optional: send tokens details?
                };
            }

            grouped[defId].totalTokens++;
            grouped[defId].tokens.push(token);
            // Check status
            if (token.status === 'used') {
                grouped[defId].usedTokens++;
            } else if (token.status === 'active' || token.status === 'frozen') {
                grouped[defId].remainingTokens++;
                if (grouped[defId].status !== 'frozen' && token.status === 'frozen') { // Only set to frozen if not already
                    grouped[defId].status = 'frozen';
                }
            } else if (token.status === 'debt') {
                grouped[defId].remainingTokens--;
            } else if (token.status === 'pending_approval') {
                grouped[defId].pendingTokens++;
                // If the entire group is pending, we can mark the top status as pending
                if (grouped[defId].remainingTokens === 0) grouped[defId].status = 'pending_approval';
            }
        });

        res.json(Object.values(grouped));
    } catch (error) {
        console.error('Error fetching tokens:', error);
        res.status(500).json({ error: 'Failed to fetch customer tokens' });
    }
});

router.post('/customers/:id/tokens/:tokenId/approve', async (req, res) => {
    try {
        const { id, tokenId } = req.params;
        const token = await prisma.token.update({
            where: { id: tokenId, customerId: id },
            data: { status: 'active' }
        });
        res.json({ success: true, token });
    } catch (error) {
        console.error('Approve error:', error);
        res.status(500).json({ error: 'Failed to approve token' });
    }
});

router.post('/customers/:id/tokens/:tokenId/deduct', async (req, res) => {
    try {
        const { id, tokenId } = req.params;
        const token = await prisma.token.update({
            where: { id: tokenId, customerId: id },
            data: { status: 'used', usedAt: new Date() }
        });
        res.json({ success: true, token });
    } catch (error) {
        console.error('Deduct error:', error);
        res.status(500).json({ error: 'Failed to deduct token' });
    }
});

router.delete('/customers/:id/tokens/:tokenId', async (req, res) => {
    try {
        const { id, tokenId } = req.params;
        await prisma.token.delete({
            where: { id: tokenId, customerId: id }
        });
        res.json({ success: true });
    } catch (error) {
        console.error('Delete token error:', error);
        res.status(500).json({ error: 'Failed to delete token' });
    }
});

router.post('/customers/:id/tokens/debt', async (req, res) => {
    try {
        const { id } = req.params;
        const { count, definitionId } = req.body;

        const newTokens = [];
        for (let i = 0; i < count; i++) {
            const token = await prisma.token.create({
                data: {
                    customerId: id,
                    definitionId: definitionId || null,
                    status: 'debt',
                    validDate: new Date() // Assign current date conceptually
                }
            });
            newTokens.push(token);
        }
        res.json({ success: true, count, tokens: newTokens });
    } catch (error) {
        console.error('Debt token error:', error);
        res.status(500).json({ error: 'Failed to create debt tokens' });
    }
});

router.post('/customers/:id/tokens/freeze', async (req, res) => {
    try {
        const { id } = req.params;
        const { definitionId } = req.body;

        // 1. Get tokens to freeze (active ones)
        const tokens = await prisma.token.findMany({
            where: {
                customerId: id,
                definitionId,
                status: 'active'
            }
        });

        if (tokens.length === 0) {
            return res.json({ success: true, message: 'No active tokens to freeze' });
        }

        // 2. Update status to frozen
        await prisma.token.updateMany({
            where: { id: { in: tokens.map(t => t.id) } },
            data: { status: 'frozen' }
        });

        // 3. Cancel/Delete future registrations linked to these tokens
        // Check for tokens that have a registrationId
        const registrationIds = tokens
            .filter(t => t.registrationId)
            .map(t => t.registrationId) as number[];

        if (registrationIds.length > 0) {
            // First clear token references to registrations
            await prisma.token.updateMany({
                where: { id: { in: tokens.map(t => t.id) } },
                data: { registrationId: null }
            });

            // Then delete registrations
            await prisma.workshopRegistration.deleteMany({
                where: { id: { in: registrationIds } }
            });
        }

        res.json({ success: true, frozenCount: tokens.length });
    } catch (error) {
        console.error('Freeze error:', error);
        res.status(500).json({ error: 'Failed to freeze tokens' });
    }
});

router.post('/customers/:id/tokens/unfreeze', async (req, res) => {
    try {
        const { id } = req.params;
        const { definitionId } = req.body;

        // 1. Get frozen tokens
        const tokens = await prisma.token.findMany({
            where: {
                customerId: id,
                definitionId,
                status: 'frozen'
            },
            orderBy: { validDate: 'asc' }
        });

        if (tokens.length === 0) {
            return res.json({ success: true, message: 'No frozen tokens to unfreeze' });
        }

        // 2. Get Definition Schedule
        const definition = await prisma.workshopDefinition.findUnique({
            where: { id: definitionId },
            include: { schedules: true }
        });

        if (!definition || definition.schedules.length === 0) {
            return res.status(400).json({ error: 'Definition or schedule not found' });
        }

        // 3. Unfreeze (Update status)
        await prisma.token.updateMany({
            where: { id: { in: tokens.map(t => t.id) } },
            data: { status: 'active' }
        });

        // 4. Auto-Schedule (Calculate new dates)
        // Start from NOW
        const start = new Date();
        const newDates = calculateTokenDates(start, tokens.length, definition.schedules);

        // 5. Update Tokens with New Dates & Create Registrations
        await prisma.$transaction(async (tx) => {
            for (let i = 0; i < tokens.length; i++) {
                const token = tokens[i];
                const newDateInfo = newDates[i];
                if (!newDateInfo) break; // Should match count

                // Fetch Customer Name
                const customerRecord = await tx.customer.findUnique({ where: { id } });

                // Try to Register
                const dateStr = newDateInfo.date.toISOString().split('T')[0];
                const workshop = await tx.workshop.findFirst({
                    where: {
                        definitionId,
                        date: { startsWith: dateStr }
                    }
                });

                let registrationIdToLink = null;

                if (workshop) {
                    const reg = await tx.workshopRegistration.create({
                        data: {
                            workshopId: workshop.id,
                            customerId: id,
                            userName: customerRecord?.name || 'Customer',
                            guestCount: 1,
                            attended: false,
                            paid: true,
                            paymentMethod: 'Package'
                        }
                    });

                    registrationIdToLink = reg.id;

                    // Increment enrollment
                    await tx.workshop.update({
                        where: { id: workshop.id },
                        data: { enrolled: { increment: 1 } }
                    });
                }

                // Update Token Date and Registration Link
                await tx.token.update({
                    where: { id: token.id },
                    data: {
                        validDate: newDateInfo.date,
                        registrationId: registrationIdToLink
                    }
                });

            }
        });

        res.json({ success: true, unfrozenCount: tokens.length });
    } catch (error) {
        console.error('Unfreeze error:', error);
        res.status(500).json({ error: 'Failed to unfreeze tokens' });
    }
});


// ============ PLACEHOLDERS (Prevent 404s) ============
// ============ ORDERS ============
router.get('/orders', async (req, res) => {
    try {
        const orders = await prisma.order.findMany();
        res.json(orders);
    } catch (e) { res.json([]) }
});

router.post('/orders', async (req, res) => {
    const { tableNumber, items, total, customerId, customerName, sessionId, deliveryStatus, status } = req.body;
    // items is expected to be an array of objects here, or a JSON string.
    // Normalized input:
    let orderItems: any[] = [];
    if (typeof items === 'string') {
        try { orderItems = JSON.parse(items); } catch (e) { }
    } else {
        orderItems = items || [];
    }

    try {
        const result = await prisma.$transaction(async (tx) => {
            // 1. Create Order
            const order = await tx.order.create({
                data: {
                    tableNumber,
                    items: JSON.stringify(orderItems), // Store with isTreat flags
                    total, // Frontend should have calculated this correctly with isTreat=0
                    status: status || 'pending',
                    deliveryStatus: deliveryStatus || 'pending',
                    customerId,
                    customerName,
                    sessionId
                }
            });

            // 2. Inventory is updated ONLY upon payment (Siparis Yonetimi -> Pay)

            // 3. Customer stats will be updated ONLY upon payment (Phase 7 requirement)
            if (customerId) {
                await tx.customer.update({
                    where: { id: customerId },
                    data: {
                        lastVisit: new Date().toISOString()
                    }
                });
            }

            return order;
        });

        res.json(result);
    } catch (error) {
        console.error("Create Order Error:", error);
        res.status(500).json({ error: 'Failed to create order' });
    }
});

router.patch('/orders/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const order = await prisma.order.update({
            where: { id: parseInt(id) },
            data: req.body
        });
        res.json(order);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update order' });
    }
});

router.delete('/orders/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.order.delete({
            where: { id: parseInt(id) }
        });
        res.json({ success: true });
    } catch (error) {
        console.error("Delete Order Error:", error);
        res.status(500).json({ error: 'Failed to delete order' });
    }
});

router.delete('/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const requestingUser = (req as any).user;

        if (requestingUser.id === id) {
            return res.status(400).json({ error: 'You cannot delete yourself' });
        }

        await prisma.user.delete({
            where: { id }
        });
        res.json({ success: true });
    } catch (error) {
        console.error('Delete User Error:', error);
        res.status(500).json({ error: 'Failed to delete user' });
    }
});


// ----------------------------------------------------------------------
// AI Admin Assistant Chatbot
// ----------------------------------------------------------------------
router.post('/admin-chat', async (req, res) => {
    try {
        const { message } = req.body;
        if (!message) return res.status(400).json({ error: 'No message provided' });

        const apiKey = process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;
        if (!apiKey) {
            return res.json({
                reply: "AI entegrasyonu için lütfen `.env` dosyasına `GEMINI_API_KEY` ekleyin."
            });
        }

        const ai = new GoogleGenAI({ apiKey });

        const systemInstruction = `
You are a highly capable AI assistant for a CRM & Workshop booking platform called Modart, located in Turkey.
You have access to a Prisma database containing Workshops, Customers, and Registrations.
The user (an admin) will ask you a question in natural language (usually Turkish).

Modart is an art and workshop studio. As an assistant, your goal is to help the admin manage the studio, find information about customers, check revenues, and answer general questions about the system or studio.

Your task: output a JSON object describing the action to take. Return ONLY valid JSON, no markdown blocks.
Available actions:
1. "get_absentees": Find out who did not attend a particular workshop. 
   Requires parameter: "workshopName"
2. "get_revenue": Calculate total revenue for a given month or overall.
   Requires parameter "month" (optional, format YYYY-MM)
3. "get_user_tokens": Check how many active tokens/rights a user has.
   Requires parameter: "userName"
4. "get_all_workshops": List all upcoming or past workshops.
   Requires parameter: "timeframe" (optional, "upcoming" or "past" or "all")
5. "get_total_users": Calculate the total number of registered customers/users.
   No parameters required.
6. "get_analytics_summary": Get an overall summary of the database: total revenue, total orders, and active workshops.
   No parameters required.
7. "get_popular_workshops": List the topmost popular workshops by enrollment.
   No parameters required.
8. "get_average_spending": Calculate the average spending per registered customer.
   No parameters required.
9. "general_chat": Provide a conversational reply to general questions about Modart, greetings, or help requests.
   Requires parameter: "reply" (Your Turkish response)

If the user asks a general question about Modart, how to use the system, or just says hello, use the "general_chat" action and put your answer in the "reply" parameter.
If the user asks about general analytics or database metrics, use the corresponding get_* actions.

If you need a db action, format: {"action": "ACTION_NAME", "parameters": {...}}
Example for "Kimler katılmadı 001 Test workshopuna": 
{"action": "get_absentees", "parameters": {"workshopName": "001 Test"}}
Example for "Modart nedir?": 
{"action": "general_chat", "parameters": {"reply": "Modart, Türkiye'de bulunan bir sanat ve atölye stüdyosudur..."}}
`;

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: message,
            config: {
                responseMimeType: "application/json",
                systemInstruction: systemInstruction
            }
        });

        const textOutput = response.text || "{}";
        let parsed = { action: 'general_chat', parameters: { reply: "Üzgünüm, anlayamadım." } };
        try {
            parsed = JSON.parse(textOutput);
        } catch (e) {
            console.error("AI JSON Parse error:", textOutput);
        }

        const action = parsed.action;
        const params = parsed.parameters || {};

        if (action === 'get_absentees') {
            const wName = params.workshopName;
            if (!wName) return res.json({ reply: "Hangi atölye olduğunu anlayamadım." });

            const workshops = await prisma.workshop.findMany({
                where: { title: { contains: wName } },
                include: { registrations: true } // registrations implicitly include customers if needed, or we query them specifically
            });

            if (workshops.length === 0) return res.json({ reply: `"${wName}" adlı bir atölye bulamadım.` });

            // Just take the first match for simplicity
            const targetWorkshop = workshops[0];
            const absentees = await prisma.workshopRegistration.findMany({
                where: { workshopId: targetWorkshop.id, attended: false }
            });

            if (absentees.length === 0) {
                return res.json({ reply: `"${targetWorkshop.title}" atölyesine kaydolup da gelmeyen kimse yok (veya hiç kayıt yok).` });
            }

            const names = absentees.map(a => a.userName).join(', ');
            return res.json({ reply: `"${targetWorkshop.title}" atölyesine katılmayanlar:\n${names}` });
        }

        if (action === 'get_user_tokens') {
            const uName = params.userName;
            const users = await prisma.customer.findMany({
                where: { name: { contains: uName } },
                include: { tokens: { where: { status: 'active' } } }
            });

            if (users.length === 0) return res.json({ reply: `"${uName}" adında bir müşteri bulamadım.` });

            const u = users[0];
            return res.json({ reply: `${u.name} adlı müşterinin şu an ${u.tokens.length} adet aktif hakkı bulunmaktadır.` });
        }

        if (action === 'get_all_workshops') {
            const timeframe = params.timeframe || 'all';
            const now = new Date();

            let dateFilter = {};
            if (timeframe === 'upcoming') {
                dateFilter = { gte: now };
            } else if (timeframe === 'past') {
                dateFilter = { lt: now };
            }

            const workshopsList = await prisma.workshop.findMany({
                where: Object.keys(dateFilter).length > 0 ? {
                    startDate: dateFilter
                } : {},
                orderBy: { startDate: 'asc' },
                take: 10
            });

            if (workshopsList.length === 0) return res.json({ reply: "Sistemde istenilen kritere uygun atölye bulunamadı." });

            const wNames = workshopsList.map(w => {
                const dateStr = w.startDate ? new Date(w.startDate).toLocaleDateString('tr-TR') : 'Tarihsiz';
                return `- ${w.title} (${dateStr})`;
            }).join('\n');
            const prefix = timeframe === 'upcoming' ? "Gelecek" : timeframe === 'past' ? "Geçmiş" : "Mevcut";
            return res.json({ reply: `İşte ${prefix} atölyeler:\n${wNames}` });
        }

        if (action === 'get_revenue') {
            const orders = await prisma.order.findMany({
                where: { status: 'tamamlandı' } // Assuming 'tamamlandı' means paid
            });
            const total = orders.reduce((sum, o) => sum + (o.paidTotal || 0), 0);
            return res.json({ reply: `Şu ana kadarki toplam onaylanmış sipariş geliriniz: ₺${total}` });
        }

        if (action === 'get_total_users') {
            const count = await prisma.customer.count();
            return res.json({ reply: `Sistemde şu an toplam ${count} kayıtlı müşteri/kullanıcı bulunmaktadır.` });
        }

        if (action === 'get_analytics_summary') {
            const userCount = await prisma.customer.count();
            const orderCount = await prisma.order.count();
            const activeWorkshops = await prisma.workshop.count({ where: { status: 'active' } });

            const orders = await prisma.order.findMany({ where: { status: 'tamamlandı' } });
            const totalRevenue = orders.reduce((sum, o) => sum + (o.paidTotal || 0), 0);

            return res.json({ reply: `İşte Modart sisteminizin genel özeti:\n- Toplam Müşteri: ${userCount}\n- Toplam Sipariş: ${orderCount}\n- Toplam Gelir (Tamamlananlar): ₺${totalRevenue}\n- Aktif Atölye Sayısı: ${activeWorkshops}` });
        }

        if (action === 'get_popular_workshops') {
            const popular = await prisma.workshop.findMany({
                orderBy: { enrolled: 'desc' },
                take: 3
            });
            if (popular.length === 0) return res.json({ reply: "Henüz popüler atölyeniz bulunmamaktadır." });

            const wNames = popular.map(w => `- ${w.title} (${w.enrolled} kayıt)`).join('\n');
            return res.json({ reply: `Sistemdeki en popüler/en çok kayıt alan atölyeleriniz:\n${wNames}` });
        }

        if (action === 'get_average_spending') {
            const userCount = await prisma.customer.count();
            if (userCount === 0) return res.json({ reply: "Sistemde hiç müşteri bulunmadığından ortalama hesaplanamıyor." });

            const orders = await prisma.order.findMany({ where: { status: 'tamamlandı' } });
            const totalRevenue = orders.reduce((sum, o) => sum + (o.paidTotal || 0), 0);

            const average = (totalRevenue / userCount).toFixed(2);
            return res.json({ reply: `Müşterilerinizin sistemdeki kişi başı ortalama harcaması: ₺${average}` });
        }

        // Default or general chat
        return res.json({ reply: params.reply || "Nasıl yardımcı olabilirim?" });

    } catch (error: any) {
        console.error('Admin Chat Error:', error);
        res.status(500).json({ error: 'Chatbot error', details: error.message });
    }
});

router.post('/orders/:id/pay-selected', async (req, res) => {
    const { id } = req.params;
    const { selectedItems, paymentMethod } = req.body; // [{ id: string, quantity: number }], string

    try {
        console.log(`[BACKEND] pay-selected for order ${id}. Payload:`, JSON.stringify(selectedItems));
        const order = await prisma.order.findUnique({ where: { id: parseInt(id) } });
        if (!order) return res.status(404).json({ error: 'Order not found' });

        let currentItems = JSON.parse(order.items) as any[];
        let paidItems: any[] = [];
        try {
            paidItems = JSON.parse(order.paidItems || '[]');
        } catch (e) { }

        let paymentAmount = 0;

        // Process each selected item
        for (const selection of selectedItems) {
            const itemIndex = currentItems.findIndex(i => i.id === selection.id);
            if (itemIndex === -1) continue;

            const item = currentItems[itemIndex];

            // Validate: can't pay more than available
            if (selection.quantity > item.quantity) {
                return res.status(400).json({
                    error: `Cannot pay ${selection.quantity} for ${item.name}, only ${item.quantity} available`
                });
            }

            // Calculate payment amount for this item
            const itemPayment = (item.isIkram ? 0 : item.price) * selection.quantity;
            paymentAmount += itemPayment;

            // Add to paid items record
            let paidRecord = paidItems.find(p => p.id === selection.id);
            if (!paidRecord) {
                paidRecord = { ...item, quantity: 0, paidAt: new Date().toISOString() };
                paidItems.push(paidRecord);
            }
            paidRecord.quantity += selection.quantity;
            paidRecord.paidAt = new Date().toISOString();

            // SUBTRACT from order items
            item.quantity -= selection.quantity;

            // Remove item from order if quantity is 0
            if (item.quantity <= 0) {
                currentItems.splice(itemIndex, 1);
            }
        }

        // Recalculate order total (for remaining unpaid items)
        const newTotal = currentItems.reduce((sum: number, i: any) =>
            sum + ((i.isIkram ? 0 : i.price) * i.quantity), 0);

        // Calculate total paid so far
        const totalPaidAmount = (order.paidTotal || 0) + paymentAmount;

        // Check if fully paid (no items left)
        const isFullyPaid = currentItems.length === 0;

        // Auto Stock Deduction (Phase 8 Task 1)
        console.log(`[STOCK] Starting deduction for ${selectedItems.length} selected items`);
        for (const selection of selectedItems) {
            // Extract base productId if it's a composite ID (ID-timestamp-random) from client
            let baseId = selection.id;
            if (baseId && typeof baseId === 'string' && baseId.length > 36) {
                baseId = baseId.substring(0, 36);
            }

            const product = await prisma.product.findUnique({ where: { id: baseId } });
            console.log(`[STOCK] Processing item ${selection.id} (baseId: ${baseId}): product found=${!!product}, quantity=${selection.quantity}`);
            if (product) {
                let targetStockId = product.stockId;
                if (!targetStockId) {
                    // Fallback to name match like the frontend does
                    const stockByName = await prisma.stock.findFirst({
                        where: { name: { equals: product.name, mode: 'insensitive' } }
                    });
                    console.log(`[STOCK] Fallback match for "${product.name}": found=${!!stockByName}`);
                    if (stockByName) {
                        targetStockId = stockByName.id;
                    }
                }

                if (targetStockId) {
                    console.log(`[STOCK] Decrementing stock ID ${targetStockId} by ${selection.quantity}`);
                    await prisma.stock.update({
                        where: { id: targetStockId },
                        data: {
                            stock: { decrement: selection.quantity }
                        }
                    });
                } else {
                    console.log(`[STOCK] No stock mapping found for "${product.name}"`);
                }
            }
        }

        // Update Payment History
        let payments = [];
        try {
            payments = JSON.parse(order.payments || '[]');
        } catch (e) { }
        payments.push({
            amount: paymentAmount,
            method: paymentMethod || 'Nakit',
            timestamp: new Date().toISOString()
        });

        // Update Order
        const finalOrder = await prisma.order.update({
            where: { id: parseInt(id) },
            data: {
                items: JSON.stringify(currentItems),
                paidItems: JSON.stringify(paidItems),
                paidTotal: totalPaidAmount,
                total: newTotal,
                status: isFullyPaid ? 'tamamlandı' : order.status,
                deliveryStatus: isFullyPaid ? 'completed' : order.deliveryStatus,
                payments: JSON.stringify(payments)
            }
        });

        // Phase 7: Update Customer Stats upon payment
        if (finalOrder.customerId) {
            await prisma.customer.update({
                where: { id: finalOrder.customerId },
                data: {
                    totalSpent: { increment: paymentAmount },
                    ordersCount: isFullyPaid ? { increment: 1 } : undefined,
                    lastVisit: new Date().toISOString()
                }
            });

            // Token Allocation Logic for Workshops
            for (const selection of selectedItems) {
                const item = currentItems.find(i => i.id === selection.id) || paidItems.find(p => p.id === selection.id);
                if (item && item.category) {
                    let tokensToAllocate = 0;
                    if (item.category === 'Aylık Atölye' || item.category === 'Aylik Atolye') {
                        tokensToAllocate = 4 * selection.quantity;
                    } else if (item.category === 'Özel Etkinlik' || item.category === 'Ozel Etkinlik') {
                        tokensToAllocate = 1 * selection.quantity;
                    }

                    if (tokensToAllocate > 0) {
                        try {
                            // Find the definition id based on product name/category. 
                            // Since POS items don't have a strict definitionId link, we try to match by name or fallback.
                            // For a robust system, products table should have a `definitionId` column, but for now we create generic active tokens.
                            const defaultDef = await prisma.workshopDefinition.findFirst({
                                where: { name: item.name }
                            });

                            const defId = defaultDef ? defaultDef.id : (await prisma.workshopDefinition.findFirst())?.id;

                            if (defId) {
                                const newTokens = Array.from({ length: tokensToAllocate }).map(() => ({
                                    customerId: finalOrder.customerId!,
                                    definitionId: defId,
                                    validDate: new Date(), // They have to be mapped later or by unfreeze
                                    status: 'active'
                                }));

                                await prisma.token.createMany({
                                    data: newTokens
                                });
                                console.log(`Allocated ${tokensToAllocate} tokens for ${item.name} to customer ${finalOrder.customerId}`);
                            }
                        } catch (e) {
                            console.error('Failed to allocate tokens for POS order:', e);
                        }
                    }
                }
            }
        }

        res.json(finalOrder);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Payment failed' });
    }
});

router.post('/orders/:id/pay-all', async (req, res) => {
    const { id } = req.params;
    try {
        const order = await prisma.order.findUnique({ where: { id: parseInt(id) } });
        if (!order) return res.status(404).json({ error: 'Order not found' });

        const { paymentMethod } = req.body;
        // Mark all remaining items as paid, preserving previously paid items from pay-selected
        const items = JSON.parse(order.items);
        let existingPaidItems: any[] = [];
        try { existingPaidItems = JSON.parse(order.paidItems || '[]'); } catch (e) { }
        const newlyPaidItems = items.map((i: any) => ({
            ...i,
            paidAt: new Date().toISOString()
        }));
        const paidItems = [...existingPaidItems, ...newlyPaidItems];

        let payments = [];
        try {
            payments = JSON.parse(order.payments || '[]');
        } catch (e) { }

        // order.total already reflects only remaining unpaid items (pay-selected reduces it)
        // so we should NOT subtract paidTotal again
        const amountToPay = order.total;
        payments.push({
            amount: amountToPay,
            method: paymentMethod || 'Nakit',
            timestamp: new Date().toISOString()
        });

        const updatedOrder = await prisma.order.update({
            where: { id: parseInt(id) },
            data: {
                items: '[]',
                total: 0,
                paidItems: JSON.stringify(paidItems),
                paidTotal: (order.paidTotal || 0) + order.total,
                status: 'tamamlandı',
                deliveryStatus: 'completed',
                payments: JSON.stringify(payments)
            }
        });

        // Auto Stock Deduction (Phase 8 Task 1)
        console.log(`[STOCK] Starting deduction for all items: ${items.length}`);
        for (const item of items) {
            // Extract base productId if it's a composite ID (ID-timestamp-random) from client
            let baseId = item.id;
            if (baseId && typeof baseId === 'string' && baseId.length > 36) {
                baseId = baseId.substring(0, 36);
            }

            const product = await prisma.product.findUnique({ where: { id: baseId } });
            console.log(`[STOCK] Processing item ${item.id} (baseId: ${baseId}): product found=${!!product}, quantity=${item.quantity}`);
            if (product) {
                let targetStockId = product.stockId;
                if (!targetStockId) {
                    // Fallback to name match
                    const stockByName = await prisma.stock.findFirst({
                        where: { name: { equals: product.name, mode: 'insensitive' } }
                    });
                    console.log(`[STOCK] Fallback match for "${product.name}": found=${!!stockByName}`);
                    if (stockByName) {
                        targetStockId = stockByName.id;
                    }
                }

                if (targetStockId) {
                    console.log(`[STOCK] Decrementing stock ID ${targetStockId} by ${item.quantity}`);
                    await prisma.stock.update({
                        where: { id: targetStockId },
                        data: {
                            stock: { decrement: item.quantity }
                        }
                    });
                } else {
                    console.log(`[STOCK] No stock mapping found for "${product.name}"`);
                }
            }
        }

        // Phase 7: Update Customer Stats upon payment
        if (updatedOrder.customerId) {
            await prisma.customer.update({
                where: { id: updatedOrder.customerId },
                data: {
                    totalSpent: { increment: amountToPay },
                    ordersCount: { increment: 1 }, // pay-all always completes the order
                    lastVisit: new Date().toISOString()
                }
            });

            // Token Allocation Logic for Workshops
            for (const item of items) {
                if (item.category) {
                    let tokensToAllocate = 0;
                    if (item.category === 'Aylık Atölye' || item.category === 'Aylik Atolye') {
                        tokensToAllocate = 4 * item.quantity;
                    } else if (item.category === 'Özel Etkinlik' || item.category === 'Ozel Etkinlik') {
                        tokensToAllocate = 1 * item.quantity;
                    }

                    if (tokensToAllocate > 0) {
                        try {
                            const defaultDef = await prisma.workshopDefinition.findFirst({
                                where: { name: item.name }
                            });

                            const defId = defaultDef ? defaultDef.id : (await prisma.workshopDefinition.findFirst())?.id;

                            if (defId) {
                                const newTokens = Array.from({ length: tokensToAllocate }).map(() => ({
                                    customerId: updatedOrder.customerId!,
                                    definitionId: defId,
                                    validDate: new Date(),
                                    status: 'active'
                                }));

                                await prisma.token.createMany({
                                    data: newTokens
                                });
                                console.log(`Allocated ${tokensToAllocate} tokens for ${item.name} to customer ${updatedOrder.customerId}`);
                            }
                        } catch (e) {
                            console.error('Failed to allocate tokens for POS order:', e);
                        }
                    }
                }
            }
        }

        res.json(updatedOrder);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Failed to pay all' })
    }
});

router.patch('/orders/:id/confirm-delivery', async (req, res) => {
    const { id } = req.params;
    try {
        const order = await prisma.order.update({
            where: { id: parseInt(id) },
            data: {
                deliveryStatus: 'confirmed',
                confirmedAt: new Date().toISOString()
            }
        });
        res.json(order);
    } catch (error) {
        res.status(500).json({ error: 'Failed to confirm delivery' });
    }
});

// ============ REQUESTS ============
router.get('/requests', async (req, res) => {
    try {
        const requests = await prisma.request.findMany();
        res.json(requests);
    } catch (e) { res.json([]) }
});

router.post('/requests', async (req, res) => {
    try {
        let requestData = { ...req.body };
        if (requestData.items && typeof requestData.items !== 'string') {
            requestData.items = JSON.stringify(requestData.items);
        }

        // Fix: Resolve Customer ID if it's an email/username (sent by cart.tsx)
        if (requestData.customerId && typeof requestData.customerId === 'string') {
            // Check if it's NOT a UUID (simple length check or regex, UUID is 36 chars)
            if (requestData.customerId.length !== 36) {
                // Try to find customer by email
                const customer = await prisma.customer.findUnique({
                    where: { email: requestData.customerId }
                });
                if (customer) {
                    requestData.customerId = customer.id;
                    requestData.customerName = customer.name; // Update name as well for better display
                } else {
                    // Start of auto-link/create logic if needed, but for now just clear invalid ID
                    // so it doesn't break things, or leave it if we want to store the email for later manual link
                    // Better to leave it as null if we can't resolve it to a UUID, 
                    // BUT Request.customerId is String?, so we can store the email if we want.
                    // However, we want Order to have the FK.
                    // Let's try to create if missing?
                    try {
                        const newC = await getOrCreateUser({
                            email: requestData.customerId,
                            name: requestData.customerName || 'Guest'
                        });
                        if (newC) {
                            requestData.customerId = newC.id;
                        }
                    } catch (e) { console.log('Auto-create failed', e) }
                }
            }
        }

        const request = await prisma.request.create({ data: requestData });
        res.json(request);
    } catch (e) {
        console.error("FAILED TO CREATE REQUEST:", e);
        res.status(500).json({ error: 'Failed to create request: ' + (e as Error).message });
    }
});

router.patch('/requests/:id/acknowledge', async (req, res) => {
    try {
        const requestId = parseInt(req.params.id);
        const request = await prisma.request.findUnique({ where: { id: requestId } });
        if (!request) return res.status(404).json({ error: 'Request not found' });

        // Update request status
        const updatedRequest = await prisma.request.update({
            where: { id: requestId },
            data: { status: 'acknowledged', acknowledgedAt: new Date().toISOString() }
        });

        // Parse items from request
        let requestItems = [];
        try {
            requestItems = JSON.parse(request.items);
            if (!Array.isArray(requestItems)) throw new Error('Not an array');
        } catch (e) {
            // Fallback for string-wrapped-string issues or bad json
            console.error("Failed to parse request items", request.items);
            return res.json({ request, order: null });
        }

        // Find existing active order for this table
        const activeOrder = await prisma.order.findFirst({
            where: {
                tableNumber: request.tableNumber,
                status: { not: 'tamamlandı' }
            }
        });

        let updatedOrder;

        if (activeOrder) {
            // Merge items
            let existingItems = [];
            try { existingItems = JSON.parse(activeOrder.items); } catch (e) { }

            // Allow duplicates separately or merge quantities?
            // Usually we append. If we merge quantities, we lose distinct item notes (if any).
            // Let's standardise: if same ID and Price, merge quantity.
            requestItems.forEach((newItem: any) => {
                // Ensure uniqueId exists for persistence
                if (!newItem.uniqueId) {
                    newItem.uniqueId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
                }

                // Attach User Name to Item if Request has it
                if (request.customerName && (!newItem.addedBy || newItem.addedBy === 'Misafir')) {
                    newItem.addedBy = request.customerName;
                }

                const existingIdx = existingItems.findIndex((i: any) => i.id === newItem.id && i.price === newItem.price && i.addedBy === newItem.addedBy && !newItem.uniqueId);
                // Note: if multiple with same ID/Price and NO uniqueId, we merge. 
                // But generally we should preserve distinct items now.
                // If it HAS a uniqueId (from POS), don't merge.
                if (existingIdx !== -1 && !newItem.uniqueId) {
                    existingItems[existingIdx].quantity += newItem.quantity;
                } else {
                    existingItems.push(newItem);
                }
            });

            const newTotal = existingItems.reduce((sum: number, i: any) => sum + (i.price * i.quantity), 0);

            updatedOrder = await prisma.order.update({
                where: { id: activeOrder.id },
                data: {
                    items: JSON.stringify(existingItems),
                    total: newTotal
                }
            });
        } else {
            // Create new Order

            // Attach User Name & UniqueID to Items Loop
            requestItems = requestItems.map((item: any) => ({
                ...item,
                uniqueId: item.uniqueId || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36)),
                addedBy: request.customerName
            }));

            const total = requestItems.reduce((sum: number, i: any) => sum + (i.price * i.quantity), 0);

            // Validate Customer ID to prevent FK 500 errors
            let validCustomerId = request.customerId;
            if (validCustomerId) {
                const customerExists = await prisma.customer.findUnique({ where: { id: validCustomerId } });
                if (!customerExists) {
                    // console.warn(`Invalid Customer ID ${validCustomerId} in request ${requestId}, ignoring.`);
                    validCustomerId = null;
                }
            }

            updatedOrder = await prisma.order.create({
                data: {
                    tableNumber: request.tableNumber,
                    items: JSON.stringify(requestItems), // Use modified items
                    total: total,
                    status: 'hazırlanıyor', // Preparing
                    customerId: validCustomerId,
                    customerName: request.customerName,
                    sessionId: request.sessionId
                }
            });
        }

        res.json({ request: updatedRequest, order: updatedOrder });
    } catch (e) {
        console.error("Acknowledge Error:", e);
        res.status(500).json({ error: 'Failed to acknowledge: ' + (e as Error).message });
    }
});

router.patch('/requests/:id/decline', async (req, res) => {
    try {
        const request = await prisma.request.update({
            where: { id: parseInt(req.params.id) },
            data: { status: 'declined' }
        });
        res.json(request);
    } catch (e) { res.status(500).json({ error: 'Failed to decline' }) }
});

router.get('/tables', async (req, res) => {
    try {
        const tables = await prisma.table.findMany();
        res.json(tables);
    } catch (e) { res.json([]) }
});

router.post('/tables/:number/activate', async (req, res) => {
    try {
        const number = parseInt(req.params.number);
        // Upsert table if not exists, or update status
        const table = await prisma.table.upsert({
            where: { number },
            update: { status: 'active', lastActive: new Date() },
            create: { number, status: 'active', lastActive: new Date() }
        });
        res.json(table);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: 'Failed to activate table' });
    }
});

router.post('/tables/:number/deactivate', async (req, res) => {
    try {
        const number = parseInt(req.params.number);
        const table = await prisma.table.update({
            where: { number },
            data: { status: 'available' }
        });
        res.json(table);
    } catch (e) { res.status(500).json({ error: 'Failed to deactivate' }) }
});

// ============ BACKUPS ============
router.get('/backups', (req, res) => {
    const backupDir = path.join(process.cwd(), 'prisma/backup');
    if (!fs.existsSync(backupDir)) {
        return res.json([]);
    }
    const files = fs.readdirSync(backupDir).filter(f =>
        f.endsWith('.sql') ||
        f.endsWith('.db') ||
        f.endsWith('.sqlite') ||
        f.endsWith('.gz')
    );
    const backups = files.map(f => {
        const stats = fs.statSync(path.join(backupDir, f));
        return {
            filename: f,
            size: stats.size,
            sizeFormatted: (stats.size / 1024 / 1024).toFixed(2) + ' MB',
            date: stats.mtime.toISOString(),
            dateFormatted: stats.mtime.toLocaleString()
        };
    });
    res.json(backups);
});

router.post('/backups/create', async (req, res) => {
    try {
        const { exec } = await import('child_process');
        const backupDir = path.join(process.cwd(), 'prisma/backup');
        if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

        const filename = `backup-${Date.now()}.sql`;
        const filepath = path.join(backupDir, filename);

        // Docker Exec Postgres dump
        const dbUrl = process.env.DATABASE_URL;
        if (!dbUrl) return res.status(500).json({ error: 'No DB URL' });

        try {
            const parsed = new URL(dbUrl);
            const user = parsed.username;
            const password = parsed.password;
            const dbName = parsed.pathname.slice(1);
            const containerName = 'modart_postgres';

            // Redirect stdout from docker exec to file on host
            const cmd = `docker exec -e PGPASSWORD="${password}" ${containerName} pg_dump -U ${user} ${dbName} > "${filepath}"`;

            exec(cmd, (error, stdout, stderr) => {
                if (error) {
                    console.error(`Backup error: ${error}`);
                    return res.status(500).json({ error: 'Backup failed' });
                }
                res.json({ success: true, filename, message: 'Backup created' });
            });
        } catch (e) {
            console.error('URL Parse Error:', e);
            return res.status(500).json({ error: 'Invalid DB URL' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to create backup' });
    }
});

router.post('/backups/restore', async (req, res) => {
    try {
        const { filename } = req.body;
        const backupDir = path.join(process.cwd(), 'prisma/backup');
        const filepath = path.join(backupDir, filename);

        if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'File not found' });

        if (filename.includes('sqlite')) {
            // SQLite to Postgres Migration
            const { restoreSqliteBackup } = await import('./app/services/migration');
            await restoreSqliteBackup(filepath);
            return res.json({ success: true, message: 'SQLite backup migrated to PostgreSQL successfully.' });
        }

        const { exec } = await import('child_process');
        const dbUrl = process.env.DATABASE_URL;

        if (!dbUrl) return res.status(500).json({ error: 'No DB URL' });

        try {
            const parsed = new URL(dbUrl);
            const user = parsed.username;
            const password = parsed.password;
            const dbName = parsed.pathname.slice(1);
            const containerName = 'modart_postgres';

            let cmd = '';
            // Using -i for docker exec to accept input stream
            if (filename.endsWith('.gz')) {
                cmd = `zcat "${filepath}" | docker exec -i -e PGPASSWORD="${password}" ${containerName} psql -U ${user} -d ${dbName}`;
            } else {
                cmd = `cat "${filepath}" | docker exec -i -e PGPASSWORD="${password}" ${containerName} psql -U ${user} -d ${dbName}`;
            }

            console.log(`[RESTORE] Executing restore on container ${containerName}`);

            exec(cmd, (error, stdout, stderr) => {
                if (error) {
                    console.error(`Restore error: ${error}`);
                    console.error(`Restore Stderr: ${stderr}`);
                    return res.status(500).json({ error: 'Restore failed', details: stderr });
                }
                res.json({ success: true, message: 'Restored successfully' });
            });
        } catch (e) {
            console.error('URL Parse Error:', e);
            return res.status(500).json({ error: 'Invalid DB URL' });
        }

    } catch (error) {
        console.error("Restore Exception:", error);
        res.status(500).json({ error: 'Restore failed' });
    }
});

router.get('/api/users', async (req, res) => {
    try {
        const users = await prisma.user.findMany({ select: { id: true, username: true, email: true, role: true, permissions: true } });
        res.json(users);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

router.post('/api/users', async (req, res) => {
    try {
        const { username, password, role, permissions } = req.body;
        // Check if user exists
        const existing = await prisma.user.findUnique({ where: { username } });
        if (existing) return res.status(400).json({ error: 'User already exists' });

        const hashedPassword = bcrypt.hashSync(password, 10);
        const user = await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                role: role || 'admin',
                permissions: permissions ? JSON.stringify(permissions) : null
            }
        });
        console.log(`[BACKEND] User created successfully: ${user.username}`);
        res.json({ success: true, user: { id: user.id, username: user.username } });
    } catch (e) {
        console.error("Create User Error:", e);
        res.status(500).json({ error: 'Failed to create user' });
    }
});

export default router;
