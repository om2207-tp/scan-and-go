import { Router } from 'express';
import { Feedback } from '../models/Feedback.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

/* ---------- Public (About page email box) ---------- */
router.post('/', async (req, res) => {
  const { name, email, type, subject, message } = req.body || {};
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanMsg = String(message || '').trim();

  if (cleanName.length < 2) return res.status(400).json({ message: 'Please enter your name' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ message: 'Please enter a valid email address' });
  }
  if (cleanMsg.length < 5) {
    return res.status(400).json({ message: 'Please write a message (at least 5 characters)' });
  }

  const entry = await Feedback.create({
    name: cleanName,
    email: cleanEmail,
    type: type === 'COMPLAINT' ? 'COMPLAINT' : 'REVIEW',
    subject: String(subject || '').trim(),
    message: cleanMsg,
  });

  res.status(201).json({ message: 'Thank you! Your message has been sent.', id: entry._id });
});

/* ---------- Admin ---------- */
router.get('/', requireAdmin, async (req, res) => {
  const list = await Feedback.find().sort({ createdAt: -1 }).limit(200);
  res.json(list);
});

router.patch('/:id/read', requireAdmin, async (req, res) => {
  const entry = await Feedback.findById(req.params.id);
  if (!entry) return res.status(404).json({ message: 'Mail not found' });
  entry.isRead = !entry.isRead;
  await entry.save();
  res.json(entry);
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const entry = await Feedback.findByIdAndDelete(req.params.id);
  if (!entry) return res.status(404).json({ message: 'Mail not found' });
  res.json({ message: 'Mail deleted', id: entry._id });
});

export default router;
