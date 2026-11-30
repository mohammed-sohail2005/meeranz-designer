// Shared definitions: shop info, garment types with their measurement fields, fits and order statuses.
// Served to the browser through /api/meta so the front end never hard-codes them.

export const SHOP = {
  name: 'Meeranz Design',
  tagline: 'Bespoke Suits, Sherwanis & Indo-Western · T. Nagar, Chennai',
  phone: '+91 95660 09478',
  whatsapp: '919566009478',
  pickupAddress: 'Shop No. 3 & 4, 2nd Floor, Fathima Plaza, Pondy Bazaar, T. Nagar, Chennai 600017',
  pickupShort: 'Fathima Plaza, Pondy Bazaar, T. Nagar',
  hours: '11.00 AM – 08.30 PM',
};

export const FABRIC_MATERIALS = ['Wool', 'Wool blend', 'Linen', 'Cotton', 'Silk', 'Raw silk', 'Velvet', 'Jacquard / Brocade', 'Polyester blend', 'Other'];

// Starter swatches so the fabric picker works on day one. The owner replaces them with photos of real stock.
export const SAMPLE_FABRICS = [
  { code: 'S-101', name: 'Midnight Navy Twill', material: 'Wool', color: 'Navy', price_per_meter: 1800, image: '/img/swatches/navy-twill.svg' },
  { code: 'S-102', name: 'Charcoal Pinstripe', material: 'Wool blend', color: 'Charcoal', price_per_meter: 1600, image: '/img/swatches/charcoal-pinstripe.svg' },
  { code: 'S-103', name: 'Stone Herringbone', material: 'Wool', color: 'Grey', price_per_meter: 2100, image: '/img/swatches/grey-herringbone.svg' },
  { code: 'S-104', name: 'Prince of Wales Check', material: 'Wool blend', color: 'Brown', price_per_meter: 1900, image: '/img/swatches/brown-check.svg' },
  { code: 'S-105', name: 'Sand Linen', material: 'Linen', color: 'Beige', price_per_meter: 950, image: '/img/swatches/beige-linen.svg' },
  { code: 'S-106', name: 'Sky Oxford', material: 'Cotton', color: 'Sky blue', price_per_meter: 650, image: '/img/swatches/sky-oxford.svg' },
  { code: 'S-107', name: 'Crisp White Poplin', material: 'Cotton', color: 'White', price_per_meter: 550, image: '/img/swatches/white-poplin.svg' },
  { code: 'S-108', name: 'Royal Maroon Velvet', material: 'Velvet', color: 'Maroon', price_per_meter: 2400, image: '/img/swatches/maroon-velvet.svg' },
  { code: 'S-109', name: 'Ivory Brocade', material: 'Jacquard / Brocade', color: 'Ivory', price_per_meter: 2800, image: '/img/swatches/ivory-brocade.svg' },
  { code: 'S-110', name: 'Wine Jacquard', material: 'Jacquard / Brocade', color: 'Wine', price_per_meter: 2600, image: '/img/swatches/wine-jacquard.svg' },
  { code: 'S-111', name: 'Bottle Green Raw Silk', material: 'Raw silk', color: 'Green', price_per_meter: 1700, image: '/img/swatches/green-rawsilk.svg' },
  { code: 'S-112', name: 'Champagne Silk', material: 'Silk', color: 'Champagne', price_per_meter: 2200, image: '/img/swatches/champagne-silk.svg' },
];

// Measurement fields per garment: [key, label, how to measure, type].
// type is omitted for body measurements in inches; 'text' marks a style choice (pleats, vent, buttons…).
// The same key means the same body measurement across garments, so a customer's saved values carry over.
const M = {
  neck: ['neck', 'Neck', 'Around the base of the neck'],
  chest: ['chest', 'Chest', 'Around the fullest part of the chest'],
  upper_chest: ['upper_chest', 'Upper chest', 'Around the chest, high under the arms'],
  waist: ['waist', 'Waist', 'Around the stomach / natural waist'],
  stomach: ['stomach', 'Stomach', 'Around the fullest part of the stomach'],
  hip: ['hip', 'Seat / Hip', 'Around the fullest part of the hips'],
  shoulder: ['shoulder', 'Shoulder', 'Shoulder tip to shoulder tip across the back'],
  sleeve: ['sleeve', 'Sleeve length', 'Shoulder point to wrist'],
  half_sleeve: ['half_sleeve', 'Half sleeve length', 'Shoulder point to desired sleeve end'],
  bicep: ['bicep', 'Biceps', 'Around the upper arm'],
  forearm: ['forearm', 'Forearm', 'Around the widest part of the forearm'],
  wrist: ['wrist', 'Wrist', 'Around the wrist'],
  armhole: ['armhole', 'Armhole', 'Around the shoulder and armpit area'],
  across_back: ['back', 'Across back', 'Width across the back, shoulder to shoulder area'],
  across_chest: ['across_chest', 'Across chest', 'Across the front chest'],
  front_length: ['front_length', 'Front length', 'From shoulder / neck down the front to desired length'],
  back_length: ['back_length', 'Back length', 'From back neck to bottom'],
  collar_height: ['collar_height', 'Collar height', 'Desired collar height'],
  bottom_width: ['bottom_width', 'Bottom width', 'Desired width at the bottom'],
  thigh: ['thigh', 'Thigh', 'Around the fullest part of the upper thigh'],
  knee: ['knee', 'Knee', 'Around the knee'],
  calf: ['calf', 'Calf', 'Around the fullest part of the calf'],
  inseam: ['inseam', 'Inseam', 'Crotch to ankle, inside leg'],
  outseam: ['outseam', 'Outseam', 'Waist to ankle, outside leg'],
};
const len = (label, hint) => ['length', label, hint];

export const GARMENTS = {
  shirt: {
    label: 'Shirt',
    note: 'Formal, casual, full-sleeve or half-sleeve shirt.',
    fields: [
      M.neck, M.chest, M.waist, M.hip, M.shoulder,
      len('Shirt length', 'From the back neck to desired bottom length'),
      M.sleeve, M.half_sleeve, M.bicep, M.forearm,
      ['cuff', 'Cuff / Wrist', 'Around the wrist'],
      M.armhole, M.front_length, M.back_length, M.across_back,
    ],
  },
  shortkurta: {
    label: 'Short kurta / Casual shirt',
    note: 'The basic shirt measurements are enough for short kurtas and casual shirts.',
    fields: [M.neck, M.chest, M.waist, M.hip, M.shoulder, len('Length', 'Shoulder / neck to desired bottom'), M.sleeve, M.bicep, M.armhole, M.wrist, M.bottom_width],
  },
  pant: {
    label: 'Pant / Trouser',
    note: 'Formal pants, casual trousers, jeans-style, dress and traditional pants.',
    fields: [
      ['waist', 'Waist', 'Around the waist where the pant will sit'],
      ['hip', 'Hip / Seat', 'Around the fullest part of the seat'],
      M.thigh, M.knee,
      ['bottom', 'Bottom / Ankle', 'Desired opening at the bottom of the pant'],
      len('Pant length', 'Waist to ankle / desired bottom point'),
      M.inseam, M.outseam,
      ['rise', 'Front rise', 'Waistband to crotch from the front'],
      ['back_rise', 'Back rise', 'Waistband to crotch from the back'],
      ['crotch', 'Crotch', 'Crotch depth / seat comfort'],
      M.calf,
      ['knee_length', 'Knee length', 'Waist (or upper reference) to knee'],
      ['pleat', 'Pleat', 'Number / style of pleats, if required', 'text'],
      ['waistband', 'Waistband', 'Waistband height / style', 'text'],
    ],
  },
  kurta: {
    label: 'Kurta',
    note: 'Normal, long, short, festive or wedding kurta.',
    fields: [
      M.neck, M.chest, M.waist, M.hip, M.shoulder,
      len('Kurta length', 'Shoulder / neck to desired bottom'),
      ['sleeve', 'Full sleeve', 'Shoulder to wrist'],
      ['half_sleeve', 'Half sleeve', 'Shoulder to desired sleeve end'],
      M.bicep,
      ['cuff', 'Cuff', 'Wrist measurement, if cuffed'],
      M.armhole,
      ['slit', 'Side slit length', 'Where the side slit should begin'],
      ['front_opening', 'Front opening', 'Button / placket length'],
      M.collar_height,
      ['bottom_width', 'Bottom width', 'Desired kurta width at the bottom'],
    ],
  },
  pyjama: {
    label: 'Pyjama / Churidar',
    fields: [
      M.waist, M.hip, M.thigh, M.knee, M.calf,
      ['bottom', 'Bottom / Ankle', 'Desired opening at the ankle'],
      len('Full length', 'Waist to ankle'),
    ],
  },
  coat: {
    label: 'Coat / Blazer / Suit jacket',
    note: 'Formal coats, blazers, suit jackets, wedding coats and office wear.',
    fields: [
      M.chest, M.waist, M.stomach,
      ['hip', 'Seat / Hip', 'Around the seat'],
      M.shoulder,
      len('Coat length', 'Back neck to desired coat length'),
      ['sleeve', 'Sleeve length', 'Shoulder to wrist'],
      M.bicep, M.forearm, M.wrist, M.armhole, M.across_back, M.across_chest, M.neck,
      ['front_length', 'Front length', 'Neck / shoulder area to bottom'],
      M.back_length,
      ['lapel_width', 'Lapel width', 'Desired lapel width'],
      ['coat_waist', 'Coat waist', 'Desired fitting around the waist'],
      ['vent', 'Vent', 'Single vent, double vent or no vent', 'text'],
      ['buttons', 'Button position', 'Button placement and number of buttons', 'text'],
    ],
  },
  waistcoat: {
    label: 'Waistcoat / Vest',
    fields: [
      M.chest, M.waist, M.stomach,
      ['shoulder', 'Shoulder', 'Shoulder width'],
      M.neck,
      ['front_length', 'Front length', 'Shoulder / neck to bottom'],
      M.back_length,
      ['armhole', 'Armhole', 'Armhole opening'],
      ['waistcoat_width', 'Waistcoat width', 'Desired fitting'],
      ['back_adjust', 'Back adjustment', 'Back strap / adjuster requirement', 'text'],
    ],
  },
  sherwani: {
    label: 'Sherwani',
    note: 'Longer and fitted like a structured coat, so it needs more precise measurements.',
    fields: [
      M.neck, M.chest, M.upper_chest, M.waist, M.stomach, M.hip, M.shoulder,
      len('Sherwani length', 'Back neck to desired bottom'),
      M.sleeve, M.bicep, M.forearm, M.wrist, M.armhole, M.across_back, M.across_chest,
      M.front_length, M.back_length, M.collar_height,
      ['waist_fitting', 'Waist fitting', 'Desired fitting around the waist'],
      ['bottom_width', 'Bottom flare / width', 'Desired flare or width at the bottom'],
    ],
  },
  indowestern: {
    label: 'Indo-Western / Jodhpuri',
    fields: [
      M.neck, M.chest, M.upper_chest, M.waist, M.stomach, M.hip, M.shoulder,
      len('Length', 'Back neck to desired bottom'),
      M.sleeve, M.bicep, M.wrist, M.armhole, M.across_back, M.across_chest, M.collar_height,
    ],
  },
  other: { label: 'Other (describe in notes)', fields: [] },
};

// Fabric needed for one adult garment of standard size, in metres of 58–60 inch wide fabric,
// and the standard length (inches) that amount assumes. The booking form scales it by size, length, age and qty.
// Adjust these numbers to match how the shop cuts.
export const FABRIC_METRES = {
  shirt: { metres: 1.6, halfSleeve: 1.4, length: 30 },
  shortkurta: { metres: 1.6, length: 29 },
  pant: { metres: 1.2, length: 40, lower: true },
  kurta: { metres: 2.25, length: 42 },
  pyjama: { metres: 2.25, length: 40, lower: true },
  coat: { metres: 1.75, length: 30 },
  waistcoat: { metres: 0.9, length: 25 },
  sherwani: { metres: 3, length: 44 },
  indowestern: { metres: 2.5, length: 34 },
};

// Default stitching (making) charge per piece, in rupees. The owner can change these on the Prices page;
// these are only the starting values.
export const STITCHING_DEFAULTS = {
  shirt: 600,
  shortkurta: 550,
  pant: 450,
  kurta: 800,
  pyjama: 400,
  coat: 3500,
  waistcoat: 1200,
  sherwani: 6000,
  indowestern: 4500,
  other: 0,
};

export const FITS = ['Slim fit', 'Regular fit', 'Relaxed / Comfort fit', 'Custom (see notes)'];

// Order of the normal flow. "dispatched" applies to home-delivery orders only.
export const STATUSES = [
  { key: 'booked', label: 'Booked' },
  { key: 'cutting', label: 'Cutting' },
  { key: 'stitching', label: 'Stitching' },
  { key: 'trial', label: 'Trial / Fitting' },
  { key: 'ready', label: 'Ready' },
  { key: 'dispatched', label: 'Dispatched', deliveryOnly: true },
  { key: 'completed', label: 'Delivered / Collected' },
  { key: 'cancelled', label: 'Cancelled' },
];

export const STATUS_KEYS = STATUSES.map((s) => s.key);
export const CLOSED = ['completed', 'cancelled'];

export function statusLabel(key, mode) {
  if (key === 'completed') return mode === 'pickup' ? 'Collected' : 'Delivered';
  if (key === 'ready') return mode === 'pickup' ? 'Ready for pickup' : 'Ready to dispatch';
  return STATUSES.find((s) => s.key === key)?.label ?? key;
}
