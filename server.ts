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

// Ping endpoint for health check
app.get('/ping', (req, res) => res.send('pong'));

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
