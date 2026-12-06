import { Router } from 'express';
import { Visit } from '../models/Visit.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

function parseClient(ua = '', screenWidth = 0) {
  const s = String(ua);
  const lower = s.toLowerCase();

  let os = 'Other';
  if (/iphone|ipad|ipod/.test(lower)) os = 'iOS';
  else if (/android/.test(lower)) os = 'Android';
  else if (/windows/.test(lower)) os = 'Windows';
  else if (/mac os x|macintosh/.test(lower)) os = 'macOS';
  else if (/linux/.test(lower)) os = 'Linux';

  let browser = 'Other';
  if (/edg\//.test(lower)) browser = 'Edge';
  else if (/opr\/|opera/.test(lower)) browser = 'Opera';
  else if (/chrome|crios/.test(lower)) browser = 'Chrome';
  else if (/safari/.test(lower) && !/chrome|crios/.test(lower)) browser = 'Safari';
  else if (/firefox|fxios/.test(lower)) browser = 'Firefox';

  let platform = 'Desktop';
  if (/ipad|tablet/.test(lower) || (screenWidth >= 600 && screenWidth < 1024 && /mobile|android/.test(lower))) {
    platform = 'Tablet';
  } else if (/mobi|iphone|ipod|android/.test(lower) || (screenWidth > 0 && screenWidth < 600)) {
    platform = 'Mobile';
  }

  return { platform, os, browser };
}

/* ---------- Public (record visit) ---------- */
router.post('/visit', async (req, res) => {
  const visitorId = String(req.body?.visitorId || '').trim().slice(0, 64);
  const path = String(req.body?.path || '/').trim().slice(0, 160) || '/';
  const screenWidth = Number(req.body?.screenWidth || 0);
  if (!visitorId) return res.status(400).json({ message: 'visitorId required' });

  const ua = String(req.headers['user-agent'] || '').slice(0, 300);
  const { platform, os, browser } = parseClient(ua, screenWidth);

  await Visit.create({ visitorId, path, platform, os, browser, userAgent: ua });
  res.status(201).json({ ok: true });
});

/* ---------- Admin (traffic & platform summary) ---------- */
router.get('/summary', requireAdmin, async (req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date(startOfDay);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    totalVisits,
    uniqueVisitorsList,
    visitsToday,
    uniqueTodayList,
    byPlatformAgg,
    byOsAgg,
    byBrowserAgg,
    topPagesAgg,
    weekVisits,
    recentVisits,
  ] = await Promise.all([
    Visit.countDocuments(),
    Visit.distinct('visitorId'),
    Visit.countDocuments({ createdAt: { $gte: startOfDay } }),
    Visit.distinct('visitorId', { createdAt: { $gte: startOfDay } }),
    Visit.aggregate([{ $group: { _id: '$platform', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Visit.aggregate([{ $group: { _id: '$os', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Visit.aggregate([{ $group: { _id: '$browser', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Visit.aggregate([{ $group: { _id: '$path', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
    Visit.find({ createdAt: { $gte: sevenDaysAgo } }).select('visitorId createdAt').lean(),
    Visit.find().sort({ createdAt: -1 }).limit(20).select('path platform os browser createdAt').lean(),
  ]);

  const dayMap = new Map();
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, {
      date: key,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      visits: 0,
      visitors: new Set(),
    });
  }
  for (const v of weekVisits) {
    const key = new Date(v.createdAt).toISOString().slice(0, 10);
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.visits += 1;
      bucket.visitors.add(v.visitorId);
    }
  }

  const dailyVisits = Array.from(dayMap.values()).map((b) => ({
    date: b.date,
    label: b.label,
    visits: b.visits,
    unique: b.visitors.size,
  }));

  const mapRows = (arr) => arr.map((r) => ({ name: r._id || 'Other', count: r.count }));

  res.json({
    totalVisits,
    uniqueVisitors: uniqueVisitorsList.length,
    visitsToday,
    uniqueToday: uniqueTodayList.length,
    byPlatform: mapRows(byPlatformAgg),
    byOs: mapRows(byOsAgg),
    byBrowser: mapRows(byBrowserAgg),
    topPages: topPagesAgg.map((r) => ({ path: r._id || '/', count: r.count })),
    dailyVisits,
    recentVisits,
  });
});

export default router;
