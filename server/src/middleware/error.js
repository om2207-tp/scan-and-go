import mongoose from 'mongoose';

// Which field caused a MongoDB duplicate key error (code 11000)
export function duplicateField(err) {
  const fromKeys = Object.keys(err?.keyPattern || err?.keyValue || {})[0];
  if (fromKeys) return fromKeys;
  const match = /index:\s*([\w.]+?)_\d/.exec(err?.message || '');
  return match ? match[1] : '';
}

export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof mongoose.Error.ValidationError) {
    const message = Object.values(err.errors).map((e) => e.message).join(', ');
    return res.status(400).json({ message });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Invalid ${err.path}` });
  }
  if (err?.code === 11000) {
    const field = duplicateField(err);
    const label = field === 'barcode' ? 'A product with this barcode' : field === 'phone' ? 'This mobile number' : 'This value';
    return res.status(409).json({ message: `${label} already exists` });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON body' });
  }
  if (err?.expose) {
    return res.status(err.status || 400).json({ message: err.message });
  }

  console.error(err);
  res.status(err.status || 500).json({ message: err.expose ? err.message : 'Something went wrong on the server' });
}
