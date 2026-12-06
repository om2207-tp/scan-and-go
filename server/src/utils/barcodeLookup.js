const TIMEOUT_MS = 5500;

const FX_TO_INR = {
  INR: 1,
  USD: 84,
  EUR: 91,
  GBP: 106,
  CAD: 61,
  AUD: 55,
  AED: 23,
  SGD: 63,
};

function cleanStr(val, maxLen) {
  return String(val || '').trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function toInr(amount, currency = 'USD') {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return null;
  const rate = FX_TO_INR[String(currency || 'USD').toUpperCase()] || 84;
  return Math.max(1, Math.round(num * rate * 100) / 100);
}

function pickCategory(tags = []) {
  if (!Array.isArray(tags) || tags.length === 0) return 'General';
  const raw = String(tags[tags.length - 1] || tags[0] || 'General');
  const label = raw.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
  return cleanStr(label.charAt(0).toUpperCase() + label.slice(1), 60) || 'General';
}

function estimatePriceRupees(barcode, category = '') {
  let hash = 0;
  for (let i = 0; i < barcode.length; i++) {
    hash = (hash * 31 + barcode.charCodeAt(i)) % 10000;
  }
  const lower = category.toLowerCase();
  const base = lower.includes('beverage') || lower.includes('snack') || lower.includes('dairy') ? 25 : 60;
  const span = lower.includes('electronic') || lower.includes('cosmetic') ? 350 : 180;
  const raw = base + (hash % span);
  return Math.max(10, Math.round(raw / 5) * 5);
}

async function fetchOpenPrices(barcode) {
  try {
    const url = `https://prices.openfoodfacts.org/api/v1/prices?product_code=${encodeURIComponent(barcode)}&order_by=-date&size=5`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ScanAndGo/1.0 (barcode-lookup)' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    const inrHit = items.find((i) => String(i.currency).toUpperCase() === 'INR' && Number(i.price) > 0);
    const hit = inrHit || items.find((i) => Number(i.price) > 0);
    if (!hit) return null;

    const price = toInr(hit.price, hit.currency);
    if (!price) return null;
    return {
      price,
      currency: String(hit.currency || 'INR').toUpperCase(),
      originalPrice: Number(hit.price),
      priceSource: 'real',
    };
  } catch {
    return null;
  }
}

async function fetchOpenFactsHost(host, sourceName, barcode) {
  try {
    const fields = [
      'product_name',
      'brands',
      'quantity',
      'categories_tags',
      'generic_name',
      'image_front_url',
      'image_front_small_url',
      'ingredients_text',
      'allergens_tags',
      'countries',
      'origins',
      'manufacturing_places',
      'packaging',
      'labels',
      'nutriscore_grade',
      'nutriments',
    ].join(',');
    const url = `https://${host}/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ScanAndGo/1.0 (barcode-lookup)' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.status !== 1 || !data.product?.product_name) return null;

    const p = data.product;
    const n = p.nutriments || {};
    const nutritionParts = [];
    if (p.nutriscore_grade) nutritionParts.push(`Nutri-Score ${String(p.nutriscore_grade).toUpperCase()}`);
    if (n['energy-kcal_100g'] != null) nutritionParts.push(`${Math.round(n['energy-kcal_100g'])} kcal / 100g`);
    if (n.proteins_100g != null) nutritionParts.push(`Protein ${n.proteins_100g}g`);
    if (n.carbohydrates_100g != null) nutritionParts.push(`Carbs ${n.carbohydrates_100g}g`);
    if (n.fat_100g != null) nutritionParts.push(`Fat ${n.fat_100g}g`);
    if (n.sugars_100g != null) nutritionParts.push(`Sugar ${n.sugars_100g}g`);

    const allergens = Array.isArray(p.allergens_tags)
      ? p.allergens_tags.map((t) => String(t).replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')).join(', ')
      : '';

    return {
      barcode,
      name: cleanStr(p.product_name, 120),
      brand: cleanStr(String(p.brands || '').split(',')[0], 60),
      category: pickCategory(p.categories_tags),
      unit: cleanStr(p.quantity, 30),
      description: cleanStr(p.generic_name || p.labels, 500),
      imageUrl: cleanStr(p.image_front_url || p.image_front_small_url, 300),
      source: sourceName,
      details: {
        madeBy: cleanStr([p.brands, p.manufacturing_places].filter(Boolean).join(' · '), 140),
        ingredients: cleanStr(p.ingredients_text, 600),
        nutrition: cleanStr(nutritionParts.join(' · '), 250),
        allergens: cleanStr(allergens, 200),
        origin: cleanStr(p.origins || p.countries, 120),
        packaging: cleanStr(p.packaging, 120),
        labels: cleanStr(p.labels, 160),
      },
    };
  } catch {
    return null;
  }
}

async function fetchUpcItemDb(barcode) {
  try {
    const url = `https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(barcode)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.items?.[0];
    if (!item?.title) return null;

    const offer = Array.isArray(item.offers)
      ? item.offers.find((o) => Number(o.price) > 0)
      : null;
    const rawPrice = Number(offer?.price) || Number(item.lowest_recorded_price) || 0;
    const currency = offer?.currency || 'USD';
    const realPrice = toInr(rawPrice, currency);
    const highPrice = toInr(item.highest_recorded_price, currency);

    return {
      barcode,
      name: cleanStr(item.title, 120),
      brand: cleanStr(item.brand, 60),
      category: cleanStr(String(item.category || 'General').split('>').pop(), 60) || 'General',
      unit: cleanStr(item.size || item.weight, 30),
      description: cleanStr(item.description, 500),
      imageUrl: cleanStr(item.images?.[0], 300),
      source: 'upcitemdb',
      realPrice,
      mrp: highPrice && realPrice && highPrice > realPrice ? highPrice : undefined,
      details: {
        ingredients: '',
        nutrition: '',
        allergens: '',
        origin: '',
        packaging: cleanStr([item.color, item.dimension, item.weight].filter(Boolean).join(' · '), 120),
        labels: cleanStr(item.model ? `Model ${item.model}` : '', 120),
      },
    };
  } catch {
    return null;
  }
}

/**
 * Looks up a real-world barcode across Open Food/Beauty/Products Facts,
 * Open Prices, and UPCitemdb to resolve both real product info and real price.
 */
export async function lookupExternalBarcode(barcode) {
  const [openPrice, offFood, upcItem] = await Promise.all([
    fetchOpenPrices(barcode),
    fetchOpenFactsHost('world.openfoodfacts.org', 'openfoodfacts', barcode),
    fetchUpcItemDb(barcode),
  ]);

  let product = offFood;
  if (!product && !upcItem) {
    product =
      (await fetchOpenFactsHost('world.openbeautyfacts.org', 'openbeautyfacts', barcode)) ||
      (await fetchOpenFactsHost('world.openproductsfacts.org', 'openproductsfacts', barcode));
  }

  const base = product || upcItem;
  if (!base) return null;

  const realPrice = openPrice?.price || upcItem?.realPrice || null;
  const price = realPrice || estimatePriceRupees(barcode, base.category);
  const mrp = upcItem?.mrp || (realPrice ? undefined : Math.round((price * 1.1) / 5) * 5);

  return {
    barcode,
    name: base.name,
    brand: base.brand || '',
    category: base.category || 'General',
    unit: base.unit || '',
    description: base.description || '',
    price,
    mrp: mrp && mrp > price ? mrp : undefined,
    gstRate: base.source === 'upcitemdb' ? 12 : 5,
    stock: 20,
    isActive: true,
    imageUrl: base.imageUrl || '',
    source: base.source,
    priceSource: realPrice ? 'real' : 'estimated',
    details: base.details || {},
  };
}
