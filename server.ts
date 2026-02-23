import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import passport from 'passport';

dotenv.config();

// Important: Import router AFTER dotenv.config() so routes can access process.env
import router from './routes';
import { initScheduler } from './cron';

// Initialize Cron Jobs
initScheduler();

const app = express();
const PORT = process.env.BACKEND_PORT || process.env.PORT || 2804;

app.use(cors({
  origin: true, // Reflect request origin
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
}));
app.set('trust proxy', 1); // Trust first proxy (Apache/Nginx)
app.use(express.json());
app.use(passport.initialize());
// Log all requests
app.use((req, res, next) => {
  console.log(`[BACKEND] ${req.method} ${req.url}`);
  next();
});
app.use('/uploads', express.static(path.join(process.cwd(), 'public/uploads')));

import { prisma } from './db';

// Ping endpoint for health check
app.get('/ping', (req, res) => res.send('pong'));

// WORKAROUND: Workshop Definitions Handler moved here due to persistent crash in routes.ts
// Standard Prisma Client usage in routes.ts causes "Connection reset by peer"
app.get('/api/workshop-definitions', async (req, res) => {
  try {
    console.log('Fetching workshop definitions via server.ts workaround');
    const definitions: any[] = await prisma.$queryRaw`SELECT * FROM "WorkshopDefinition" ORDER BY "createdAt" DESC`;
    const schedules: any[] = await prisma.$queryRaw`SELECT * FROM "WorkshopSchedule"`;

    const result = definitions.map(def => ({
      ...def,
      schedules: schedules.filter(s => s.definitionId === def.id).map(s => ({
        ...s,
        dayOfWeek: Number(s.dayOfWeek)
      }))
    }));

    res.json(result);
  } catch (error) {
    console.error('Server GET Handler Error:', error);
    res.status(500).json({ error: 'Failed', details: (error as Error).message });
  }
});

app.post('/api/workshop-definitions', async (req, res) => {
  try {
    const { name, description, price, image, schedules } = req.body;
    console.log('[SERVER] Creating definition:', { name, price });

    // 1. Create Definition
    const definition = await prisma.workshopDefinition.create({
      data: {
        name,
        slug: name.toLowerCase().replace(/ /g, '-') + '-' + Date.now(),
        description,
        price: parseFloat(price),
        image,
        schedules: {
          create: (schedules || []).map((s: any) => {
            const sch: any = {
              time: s.time,
              endTime: s.endTime || null
            };
            if (s.dayOfWeek !== undefined && s.dayOfWeek !== null && s.dayOfWeek !== "") {
              const dow = parseInt(s.dayOfWeek);
              if (!isNaN(dow)) sch.dayOfWeek = dow;
            }
            if (s.date) {
              sch.date = new Date(s.date);
            }
            return sch;
          })
        }
      },
      include: { schedules: true }
    });

    console.log('[SERVER] Definition created:', definition.id);

    // 2. Generate content
    const workshopsToCreate: any[] = [];
    const dateSchedules = ((definition.schedules || []) as any[]).filter(s => s.date !== null);

    if (dateSchedules.length > 0) {
      for (const schedule of dateSchedules) {
        if (!(schedule as any).date) continue;
        const schDate = new Date((schedule as any).date);
        workshopsToCreate.push({
          title: definition.name,
          date: schDate.toISOString(),
          time: schedule.time,
          endTime: schedule.endTime,
          type: 'monthly',
          capacity: 10,
          price: definition.price,
          description: definition.description,
          image: definition.image,
          definitionId: definition.id,
          status: 'active',
          groupId: `monthly_${definition.id}_${schDate.getFullYear()}_${schDate.getMonth()}`
        });
      }
    }

    if (workshopsToCreate.length > 0) {
      console.log('[SERVER] Creating workshops:', workshopsToCreate.length);
      await prisma.workshop.createMany({
        data: workshopsToCreate
      });
    }

    res.json(definition);
  } catch (error) {
    console.error('[SERVER] Workshop Create Error:', error);
    res.status(500).json({
      error: 'Failed to create workshop definition',
      details: (error as Error).message
    });
  }
});

app.patch('/api/workshop-definitions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, image, schedules } = req.body;
    console.log('[SERVER] Updating definition:', id);

    const definition = await prisma.workshopDefinition.update({
      where: { id },
      data: {
        name,
        description,
        price: parseFloat(price),
        image,
        schedules: {
          deleteMany: {},
          create: (schedules || []).map((s: any) => {
            const sch: any = {
              time: s.time,
              endTime: s.endTime || null
            };
            if (s.dayOfWeek !== undefined && s.dayOfWeek !== null && s.dayOfWeek !== "") {
              const dow = parseInt(s.dayOfWeek);
              if (!isNaN(dow)) sch.dayOfWeek = dow;
            }
            if (s.date) {
              sch.date = new Date(s.date);
            }
            return sch;
          })
        }
      },
      include: { schedules: true }
    });

    res.json(definition);
  } catch (error) {
    console.error('[SERVER] Workshop Update Error:', error);
    res.status(500).json({ error: 'Failed to update workshop definition', details: (error as Error).message });
  }
});

app.delete('/api/workshop-definitions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log('[SERVER] Deleting definition:', id);
    await prisma.workshopDefinition.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error('[SERVER] Workshop Delete Error:', error);
    res.status(500).json({ error: 'Failed to delete workshop definition', details: (error as Error).message });
  }
});

// STABILITY HELPERS FOR PURCHASE
const calculateTokenDates = (startDate: Date, count: number, schedules: any[]) => {
  const dates: { date: Date; schedule: any }[] = [];

  // 1. Check for specific Date-based schedules first (e.g. Special Events or manually dated Monthlies)
  const dateSchedules = (schedules || [])
    .filter(s => s.date)
    .map(s => {
      const d = new Date(s.date);
      const [h, m] = (s.time || "00:00").split(':').map(Number);
      d.setHours(h, m, 0, 0);
      return { date: d, schedule: s };
    })
    .filter(item => item.date > startDate)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (dateSchedules.length > 0) {
    // Return up to 'count' tokens from the defined dates
    const take = Math.min(count, dateSchedules.length);
    for (let i = 0; i < take; i++) {
      dates.push(dateSchedules[i]);
    }
    return dates;
  }

  // 2. Fallback: Repeating DayOfWeek logic (standard Monthly packages)
  let currentDate = new Date(startDate);
  let firstSessionDate: Date | null = null;
  let selectedSchedule: any = null;

  for (let i = 0; i < 14; i++) {
    const day = currentDate.getDay(); // 0=Sun
    const dbDay = day === 0 ? 7 : day;

    const schedule = schedules.find((s: any) => s.dayOfWeek === dbDay);
    if (schedule) {
      const potentialDate = new Date(currentDate);
      const [hours, mins] = schedule.time.split(':').map(Number);
      potentialDate.setHours(hours, mins, 0, 0);

      if (potentialDate > startDate) {
        firstSessionDate = potentialDate;
        selectedSchedule = schedule;
        break;
      }
    }
    currentDate.setDate(currentDate.getDate() + 1);
  }

  if (firstSessionDate && selectedSchedule) {
    for (let i = 0; i < count; i++) {
      const tokenDate = new Date(firstSessionDate);
      tokenDate.setDate(tokenDate.getDate() + (i * 7));
      dates.push({ date: tokenDate, schedule: selectedSchedule });
    }
  }

  return dates;
};

async function getOrCreateUser(userData: { name?: string; phone?: string; email?: string; source?: string }) {
  const { name, phone, email, source = 'Manual' } = userData;
  if (!phone && !email) return null;

  if (phone) {
    const existing = await prisma.customer.findFirst({ where: { phone } });
    if (existing) {
      const updateData: any = {};
      if (email && !existing.email) updateData.email = email;
      if (source !== 'Manual' && existing.source === 'Manual') updateData.source = source;
      if (Object.keys(updateData).length > 0) {
        return await prisma.customer.update({ where: { id: existing.id }, data: updateData });
      }
      return existing;
    }
  }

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

  return await prisma.customer.create({
    data: {
      name: name || 'Guest',
      email: email || `guest_${Date.now()}@modart.com`,
      phone,
      source,
      lastVisit: new Date().toISOString()
    }
  });
}

app.post('/api/workshop-definitions/:id/purchase', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, purchaseDate, ...userData } = req.body;
    console.log('[SERVER] Purchasing package:', id);

    let customerId = userData.customerId;
    if (!customerId) {
      if (userId) {
        const customer = await prisma.customer.findUnique({ where: { id: userId } });
        if (customer) customerId = customer.id;
        else {
          const user = await prisma.user.findUnique({ where: { username: userId } });
          if (user && user.email) {
            const c = await prisma.customer.findUnique({ where: { email: user.email } });
            if (c) customerId = c.id;
          }
        }
      }

      if (!customerId && (userData.email || userData.phone)) {
        const linked = await getOrCreateUser({
          name: userData.userName || 'Guest',
          email: userData.email,
          phone: userData.phone
        });
        if (linked) customerId = linked.id;
      }
    }

    if (!customerId) return res.status(400).json({ error: 'Customer identification failed' });

    if (id === 'generic') {
      const packageCount = userData.packageCount || 1;
      const totalTokens = userData.tokenCount !== undefined ? userData.tokenCount : packageCount;
      const validDate = new Date();
      validDate.setFullYear(validDate.getFullYear() + 1);

      const tokensData = Array.from({ length: totalTokens }, () => ({
        customerId,
        // definitionId left null implicitly or undefined
        validDate,
        status: 'active'
      }));

      await prisma.token.createMany({ data: tokensData as any });
      return res.json({ success: true, count: totalTokens });
    }

    const definition = await prisma.workshopDefinition.findUnique({
      where: { id },
      include: { schedules: true }
    });

    if (!definition || (definition.schedules || []).length === 0) {
      return res.status(404).json({ error: 'Workshop definition or schedule not found' });
    }

    const start = purchaseDate ? new Date(purchaseDate) : new Date();
    const packageCount = userData.packageCount || 1;
    let tokensToCreate: { date: Date; schedule: any }[] = [];

    let totalTokens = 0;
    if (userData.tokenCount !== undefined && userData.tokenCount !== null) {
      totalTokens = userData.tokenCount;
    } else {
      totalTokens = (definition.type === 'event' ? 1 : 4) * packageCount;
    }

    tokensToCreate = calculateTokenDates(start, totalTokens, definition.schedules);

    if (tokensToCreate.length === 0) return res.status(400).json({ error: 'No upcoming schedule found' });

    const results: any[] = [];
    await prisma.$transaction(async (tx) => {
      for (const item of tokensToCreate) {
        const dateStr = item.date.toISOString().split('T')[0];
        const workshop = await tx.workshop.findFirst({
          where: {
            definitionId: id,
            date: { startsWith: dateStr }
          }
        });

        let registrationId: number | null = null;
        if (workshop) {
          const reg = await tx.workshopRegistration.create({
            data: {
              workshopId: workshop.id,
              customerId,
              userName: userData.userName || 'Monthly User',
              guestCount: 1,
              attended: false,
              paid: true,
              paymentMethod: 'Package',
              email: userData.email,
              phone: userData.phone
            }
          });
          registrationId = reg.id;

          await tx.workshop.update({
            where: { id: workshop.id },
            data: { enrolled: { increment: 1 } }
          });
        }

        const token = await tx.token.create({
          data: {
            customerId,
            definitionId: id,
            validDate: item.date,
            status: 'pending_approval',
            registrationId
          }
        });
        results.push(token);
      }
    });

    res.json({ success: true, tokens: results });
  } catch (error) {
    console.error('[SERVER] Purchase Error:', error);
    res.status(500).json({ error: 'Purchase failed', details: (error as Error).message });
  }
});


// API Routes
app.use('/api', router);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
});

// Force keep-alive to debug why process exits (optional, keeping for safety)
setInterval(() => {
  // console.log('Heartbeat');
}, 10000);
