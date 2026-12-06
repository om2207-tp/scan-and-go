/**
 * Adds sample products to the database.
 *   npm run seed          -> replaces all products
 *   npm run seed -- --all -> also deletes all orders
 *   --if-empty            -> only adds products if there are none yet
 */
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Product } from './models/Product.js';
import { Order } from './models/Order.js';

// Makes a valid EAN-13 barcode from a 12-digit number by adding the check digit
function ean13(first12) {
  const sum = first12
    .split('')
    .reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return first12 + ((10 - (sum % 10)) % 10);
}

// 890 = GS1 India prefix. These are demo barcodes, not real products.
const code = (n) => ean13(`8906001${String(n).padStart(5, '0')}`);

const products = [
  { name: 'Toned Milk', brand: 'Gokul Dairy', category: 'Dairy', unit: '500 ml', price: 28, mrp: 28, gstRate: 0, stock: 60, description: 'Pasteurised toned milk, 3% fat. Keep refrigerated.' },
  { name: 'Fresh Paneer', brand: 'Gokul Dairy', category: 'Dairy', unit: '200 g', price: 90, mrp: 95, gstRate: 5, stock: 25, description: 'Soft malai paneer made from cow milk.' },
  { name: 'Salted Butter', brand: 'Gokul Dairy', category: 'Dairy', unit: '100 g', price: 58, mrp: 60, gstRate: 5, stock: 30, description: 'Creamy table butter.' },
  { name: 'Masala Dahi', brand: 'Gokul Dairy', category: 'Dairy', unit: '400 g', price: 45, mrp: 50, gstRate: 5, stock: 4, description: 'Thick set curd with a hint of spices.' },
  { name: 'Whole Wheat Atta', brand: 'Khet Fresh', category: 'Staples', unit: '5 kg', price: 265, mrp: 299, gstRate: 5, stock: 20, description: 'Stone-ground chakki atta for soft rotis.' },
  { name: 'Basmati Rice', brand: 'Khet Fresh', category: 'Staples', unit: '1 kg', price: 139, mrp: 165, gstRate: 5, stock: 35, description: 'Long grain aged basmati rice.' },
  { name: 'Toor Dal', brand: 'Khet Fresh', category: 'Staples', unit: '1 kg', price: 168, mrp: 180, gstRate: 0, stock: 40, description: 'Unpolished arhar dal.' },
  { name: 'Groundnut Oil', brand: 'Saurashtra Gold', category: 'Staples', unit: '1 L', price: 189, mrp: 210, gstRate: 5, stock: 18, description: 'Filtered groundnut oil, cold pressed.' },
  { name: 'Iodised Salt', brand: 'Sagar', category: 'Staples', unit: '1 kg', price: 25, mrp: 28, gstRate: 0, stock: 80, description: 'Free-flowing iodised salt.' },
  { name: 'Glucose Biscuits', brand: 'Crunchies', category: 'Snacks', unit: '250 g', price: 30, mrp: 30, gstRate: 5, stock: 100, description: 'Classic tea-time glucose biscuits.' },
  { name: 'Khakhra - Methi', brand: 'Gujju Bites', category: 'Snacks', unit: '200 g', price: 75, mrp: 80, gstRate: 5, stock: 22, description: 'Roasted, crispy methi khakhra.' },
  { name: 'Aloo Bhujia', brand: 'Gujju Bites', category: 'Snacks', unit: '400 g', price: 99, mrp: 110, gstRate: 5, stock: 3, description: 'Spicy potato noodle namkeen.' },
  { name: 'Masala Tea', brand: 'Chai Point', category: 'Beverages', unit: '250 g', price: 145, mrp: 160, gstRate: 5, stock: 28, description: 'Assam CTC tea blended with cardamom and ginger.' },
  { name: 'Instant Coffee', brand: 'Bean Bros', category: 'Beverages', unit: '50 g', price: 165, mrp: 185, gstRate: 5, stock: 15, description: 'Pure instant coffee powder.' },
  { name: 'Mango Drink', brand: 'Tropico', category: 'Beverages', unit: '1.2 L', price: 70, mrp: 75, gstRate: 18, stock: 30, description: 'Alphonso mango fruit drink.' },
  { name: 'Bathing Soap (Pack of 4)', brand: 'Neem Leaf', category: 'Personal Care', unit: '4 x 100 g', price: 160, mrp: 196, gstRate: 18, stock: 24, description: 'Neem and tulsi soap for daily use.' },
  { name: 'Herbal Toothpaste', brand: 'Dant Care', category: 'Personal Care', unit: '150 g', price: 95, mrp: 105, gstRate: 18, stock: 26, description: 'Clove and neem toothpaste.' },
  { name: 'Dishwash Liquid', brand: 'Sparkle', category: 'Home Care', unit: '500 ml', price: 105, mrp: 115, gstRate: 18, stock: 0, description: 'Lemon dishwash gel. Currently out of stock.' },
].map((p, i) => ({ ...p, barcode: code(i + 1) }));

await connectDB();

// Used by the start scripts: only add samples the first time
if (process.argv.includes('--if-empty')) {
  const count = await Product.countDocuments();
  if (count > 0) {
    console.log(`📦 ${count} products already in the database`);
    await mongoose.disconnect();
    process.exit(0);
  }
}

const clearOrders = process.argv.includes('--all');
await Product.deleteMany({});
if (clearOrders) await Order.deleteMany({});
await Product.insertMany(products);

console.log(`\n🌱 Added ${products.length} products${clearOrders ? ' (orders cleared)' : ''}\n`);
console.table(products.map((p) => ({ barcode: p.barcode, name: `${p.name} ${p.unit}`, price: `₹${p.price}`, stock: p.stock })));

await mongoose.disconnect();
