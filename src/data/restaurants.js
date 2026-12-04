// SAMPLE DATA for local testing only. These restaurants and dishes are made up.
// Later this will come from the Qlockit backend (Supabase, GET /restaurants/nearby).
// Fields follow PRD section 6.2. Hours are in IST, 24h "HH:MM";
// the same opening and closing time ("00:00"-"00:00") means open 24 hours.

// Customisation groups (like "Accompaniments: select up to 3").
const biryaniExtras = [
  {
    id: 'acc', title: 'Accompaniments for your biryani', max: 3,
    options: [
      { id: 'raita', name: 'Raita 100 ml', price: 15, veg: true },
      { id: 'salad', name: 'Mixed salad', price: 40, veg: true },
      { id: 'salan', name: 'Mirchi salan 100 ml', price: 15, veg: true },
    ],
  },
  {
    id: 'starter', title: 'Add-on starters', max: 2,
    options: [
      { id: 'c65', name: 'Chicken 65 (half)', price: 180, veg: false },
      { id: 'gobi', name: 'Gobi 65 (half)', price: 120, veg: true },
    ],
  },
];
const dosaExtras = [
  {
    id: 'extra', title: 'Make it special', max: 3,
    options: [
      { id: 'ghee', name: 'Ghee roast', price: 20, veg: true },
      { id: 'cheese', name: 'Extra cheese', price: 30, veg: true },
      { id: 'chutney', name: 'Extra chutney', price: 10, veg: true },
    ],
  },
];
const curryExtras = [
  {
    id: 'bread', title: 'Add breads', max: 2,
    options: [
      { id: 'naan', name: 'Butter naan', price: 45, veg: true },
      { id: 'roti', name: 'Tandoori roti', price: 30, veg: true },
    ],
  },
];
const coffeeExtras = [
  {
    id: 'milk', title: 'Choose your milk', max: 1,
    options: [
      { id: 'regular', name: 'Regular milk', price: 0, veg: true },
      { id: 'oat', name: 'Oat milk', price: 40, veg: true },
    ],
  },
  {
    id: 'shot', title: 'Extras', max: 2,
    options: [
      { id: 'shot', name: 'Extra espresso shot', price: 50, veg: true },
      { id: 'syrup', name: 'Hazelnut syrup', price: 30, veg: true },
    ],
  },
];

const menu = {
  southIndian: [
    { id: 'm1', name: 'Masala Dosa', price: 90, mrp: 110, veg: true, category: 'Breakfast', emoji: '🥞', bestseller: true, desc: 'Crisp rice-lentil crepe with spiced potato, coconut chutney and sambar.', custom: dosaExtras },
    { id: 'm2', name: 'Idli Vada', price: 70, veg: true, category: 'Breakfast', emoji: '🍘', desc: '2 soft idlis and 1 crispy medu vada with chutney and sambar.' },
    { id: 'm4', name: 'Bisi Bele Bath', price: 85, veg: true, category: 'Meals', emoji: '🍛', desc: 'Karnataka-style rice, lentils and vegetables with boondi.' },
    { id: 'm5', name: 'Mini Meals', price: 140, mrp: 160, veg: true, category: 'Meals', emoji: '🍱', desc: 'Rice, sambar, rasam, poriyal, curd and payasam.' },
    { id: 'm3', name: 'Filter Coffee', price: 30, veg: true, category: 'Beverages', emoji: '☕', bestseller: true, desc: 'Strong South Indian decoction coffee with frothy milk.' },
  ],
  northIndian: [
    { id: 'm1', name: 'Paneer Butter Masala', price: 220, mrp: 260, veg: true, category: 'Curries', emoji: '🧈', bestseller: true, desc: 'Cottage cheese in a rich tomato-butter gravy. Serves 1-2.', custom: curryExtras },
    { id: 'm2', name: 'Butter Chicken', price: 280, veg: false, category: 'Curries', emoji: '🍗', bestseller: true, desc: 'Tandoori chicken simmered in creamy makhani gravy.', custom: curryExtras },
    { id: 'm4', name: 'Dal Makhani', price: 190, veg: true, category: 'Curries', emoji: '🥘', desc: 'Black lentils slow-cooked overnight with butter and cream.', custom: curryExtras },
    { id: 'm3', name: 'Butter Naan', price: 45, veg: true, category: 'Breads', emoji: '🫓', desc: 'Soft tandoor-baked bread brushed with butter.' },
    { id: 'm5', name: 'Gulab Jamun (2 pcs)', price: 60, veg: true, category: 'Desserts', emoji: '🍮', desc: 'Warm milk dumplings in cardamom syrup.' },
  ],
  biryani: [
    { id: 'm1', name: 'Hyderabadi Chicken Dum Biryani', price: 249, mrp: 299, veg: false, category: 'Biryani', emoji: '🍚', bestseller: true, desc: '550 g | serves 1 | Aged basmati and tender chicken slow-cooked on dum.', custom: biryaniExtras },
    { id: 'm2', name: 'Egg Biryani Bowl', price: 199, mrp: 249, veg: false, category: 'Biryani', emoji: '🥚', desc: '450 g | serves 1 | Fragrant rice with masala-tossed boiled eggs.', custom: biryaniExtras },
    { id: 'm3', name: 'Mushroom Biryani Bowl', price: 219, veg: true, category: 'Biryani', emoji: '🍄', desc: '450 g | serves 1 | Basmati rice with spiced mushrooms.', custom: biryaniExtras },
    { id: 'm4', name: 'Chicken 65', price: 210, veg: false, category: 'Starters', emoji: '🌶️', bestseller: true, desc: 'Crispy, fiery fried chicken with curry leaves.' },
    { id: 'm5', name: 'Double Ka Meetha', price: 115, veg: true, category: 'Desserts', emoji: '🍞', desc: 'Hyderabadi bread pudding with saffron and nuts.' },
  ],
  cafe: [
    { id: 'm1', name: 'Cappuccino', price: 150, veg: true, category: 'Coffee', emoji: '☕', bestseller: true, desc: 'Double espresso with steamed milk and foam.', custom: coffeeExtras },
    { id: 'm2', name: 'Cold Brew', price: 180, veg: true, category: 'Coffee', emoji: '🧋', desc: '18-hour steeped cold coffee, smooth and bold.', custom: coffeeExtras },
    { id: 'm3', name: 'Veg Club Sandwich', price: 180, mrp: 210, veg: true, category: 'Snacks', emoji: '🥪', desc: 'Triple-decker with veggies, cheese and mint mayo.' },
    { id: 'm4', name: 'Chicken Wrap', price: 210, veg: false, category: 'Snacks', emoji: '🌯', desc: 'Grilled chicken, peppers and chipotle sauce.' },
    { id: 'm5', name: 'Chocolate Brownie', price: 120, veg: true, category: 'Desserts', emoji: '🍫', bestseller: true, desc: 'Fudgy brownie, served warm.' },
  ],
  chinese: [
    { id: 'm1', name: 'Veg Hakka Noodles', price: 170, veg: true, category: 'Noodles', emoji: '🍜', bestseller: true, desc: 'Wok-tossed noodles with crunchy vegetables.' },
    { id: 'm2', name: 'Chilli Chicken', price: 230, mrp: 260, veg: false, category: 'Starters', emoji: '🌶️', bestseller: true, desc: 'Indo-Chinese classic, dry or gravy.' },
    { id: 'm3', name: 'Veg Fried Rice', price: 160, veg: true, category: 'Rice', emoji: '🍚', desc: 'Smoky wok fried rice with spring onions.' },
    { id: 'm4', name: 'Veg Manchurian', price: 180, veg: true, category: 'Starters', emoji: '🥟', desc: 'Vegetable dumplings in tangy Manchurian sauce.' },
  ],
};

export const restaurants = [
  {
    restaurant_id: 'r01', restaurant_name: 'Dosa Junction', cuisine: 'South Indian', pureVeg: true,
    area: 'Indiranagar', address: '100 Feet Road, Indiranagar', latitude: 12.9784, longitude: 77.6408,
    opens: '07:00', closes: '22:30', is_active: true, is_approved: true, prepMins: 10,
    color: '#F4A261', emoji: '🥞', rating: 4.5, ratingCount: '2.1K', offer: '10% off on pre-orders', menu: menu.southIndian,
  },
  {
    restaurant_id: 'r02', restaurant_name: 'Tandoor Tales', cuisine: 'North Indian', pureVeg: false,
    area: 'Koramangala', address: '5th Block, Koramangala', latitude: 12.9348, longitude: 77.6189,
    opens: '12:00', closes: '23:00', is_active: true, is_approved: true, prepMins: 20,
    color: '#E76F51', emoji: '🍛', rating: 4.3, ratingCount: '980', offer: 'Free naan above ₹500', menu: menu.northIndian,
  },
  {
    restaurant_id: 'r03', restaurant_name: 'Biryani Bay', cuisine: 'Biryani', pureVeg: false,
    area: 'MG Road', address: 'Church Street, MG Road', latitude: 12.9752, longitude: 77.6036,
    opens: '11:30', closes: '23:30', is_active: true, is_approved: true, prepMins: 15,
    color: '#2A9D8F', emoji: '🍚', rating: 4.6, ratingCount: '5.4K', offer: 'Items starting at ₹199', menu: menu.biryani,
  },
  {
    restaurant_id: 'r04', restaurant_name: 'Brew & Bite', cuisine: 'Cafe', pureVeg: false,
    area: 'Whitefield', address: 'ITPL Main Road, Whitefield', latitude: 12.9856, longitude: 77.7368,
    opens: '08:00', closes: '22:00', is_active: true, is_approved: true, prepMins: 8,
    color: '#8D6E63', emoji: '☕', rating: 4.2, ratingCount: '640', offer: 'Double points today', menu: menu.cafe,
  },
  {
    restaurant_id: 'r05', restaurant_name: 'Wok Street', cuisine: 'Chinese', pureVeg: false,
    area: 'HSR Layout', address: '27th Main, HSR Layout', latitude: 12.9121, longitude: 77.6446,
    opens: '12:00', closes: '22:30', is_active: true, is_approved: true, prepMins: 15,
    color: '#C0392B', emoji: '🥡', rating: 4.1, ratingCount: '720', offer: null, menu: menu.chinese,
  },
  {
    restaurant_id: 'r06', restaurant_name: 'Udupi Corner', cuisine: 'South Indian', pureVeg: true,
    area: 'Jayanagar', address: '4th Block, Jayanagar', latitude: 12.9279, longitude: 77.5831,
    opens: '06:30', closes: '21:30', is_active: true, is_approved: true, prepMins: 10,
    color: '#E9C46A', emoji: '🍽️', rating: 4.7, ratingCount: '8.9K', offer: 'Streak bonus: 3rd order free coffee', menu: menu.southIndian,
  },
  {
    restaurant_id: 'r07', restaurant_name: 'Tech Park Tiffins', cuisine: 'South Indian', pureVeg: true,
    area: 'Electronic City', address: 'Hosur Road, Electronic City', latitude: 12.8456, longitude: 77.6636,
    opens: '07:00', closes: '21:00', is_active: true, is_approved: true, prepMins: 10,
    color: '#6A994E', emoji: '🥥', rating: 4.0, ratingCount: '410', offer: null, menu: menu.southIndian,
  },
  {
    restaurant_id: 'r08', restaurant_name: 'Highway Dhaba', cuisine: 'North Indian', pureVeg: false,
    area: 'Silk Board', address: 'Silk Board Junction', latitude: 12.9172, longitude: 77.6229,
    opens: '00:00', closes: '00:00', is_active: true, is_approved: true, prepMins: 15,
    color: '#BC6C25', emoji: '🫓', rating: 4.2, ratingCount: '1.3K', offer: '₹50 off first pre-order', menu: menu.northIndian,
  },
  {
    restaurant_id: 'r09', restaurant_name: 'Marathahalli Biryani House', cuisine: 'Biryani', pureVeg: false,
    area: 'Marathahalli', address: 'Outer Ring Road, Marathahalli', latitude: 12.9569, longitude: 77.7011,
    opens: '00:00', closes: '00:00', is_active: true, is_approved: true, prepMins: 15,
    color: '#287271', emoji: '🍗', rating: 4.4, ratingCount: '3.2K', offer: 'Items starting at ₹199', menu: menu.biryani,
  },
  {
    restaurant_id: 'r10', restaurant_name: 'Bellandur Bakes & Coffee', cuisine: 'Cafe', pureVeg: true,
    area: 'Bellandur', address: 'Sarjapur Road, Bellandur', latitude: 12.9258, longitude: 77.6763,
    opens: '07:30', closes: '22:00', is_active: true, is_approved: true, prepMins: 8,
    color: '#A47148', emoji: '🥐', rating: 4.3, ratingCount: '870', offer: '15% off before 10 AM', menu: menu.cafe,
  },
  {
    restaurant_id: 'r11', restaurant_name: 'BTM Noodle Bar', cuisine: 'Chinese', pureVeg: false,
    area: 'BTM Layout', address: '2nd Stage, BTM Layout', latitude: 12.9166, longitude: 77.6101,
    opens: '12:00', closes: '23:00', is_active: true, is_approved: true, prepMins: 15,
    color: '#9B2226', emoji: '🍜', rating: 3.9, ratingCount: '300', offer: null, menu: menu.chinese,
  },
  {
    restaurant_id: 'r15', restaurant_name: 'ORR Express Meals', cuisine: 'North Indian', pureVeg: false,
    area: 'Kadubeesanahalli', address: 'Outer Ring Road, Kadubeesanahalli', latitude: 12.9376, longitude: 77.6962,
    opens: '08:00', closes: '23:00', is_active: true, is_approved: true, prepMins: 12,
    color: '#7B2CBF', emoji: '🍲', rating: 4.1, ratingCount: '520', offer: 'Pre-order & skip the queue: 5% off', menu: menu.northIndian,
  },
  {
    restaurant_id: 'r16', restaurant_name: 'Bommanahalli Bites', cuisine: 'Chinese', pureVeg: false,
    area: 'Bommanahalli', address: 'Hosur Road, Bommanahalli', latitude: 12.9003, longitude: 77.6290,
    opens: '11:30', closes: '23:00', is_active: true, is_approved: true, prepMins: 15,
    color: '#D62828', emoji: '🥟', rating: 4.0, ratingCount: '260', offer: null, menu: menu.chinese,
  },
  {
    restaurant_id: 'r17', restaurant_name: 'Kudlu Gate Coffee House', cuisine: 'Cafe', pureVeg: true,
    area: 'Kudlu Gate', address: 'Hosur Road, Kudlu Gate', latitude: 12.8893, longitude: 77.6402,
    opens: '07:00', closes: '22:00', is_active: true, is_approved: true, prepMins: 8,
    color: '#6F4E37', emoji: '🧋', rating: 4.4, ratingCount: '1.1K', offer: 'Free cookie with any coffee', menu: menu.cafe,
  },
  // The next three must NEVER be shown (PRD NEAR-10 and section 5.3):
  {
    restaurant_id: 'r12', restaurant_name: 'Closed Kitchen (inactive)', cuisine: 'Cafe', pureVeg: true,
    area: 'Indiranagar', address: 'Indiranagar', latitude: 12.9701, longitude: 77.6399,
    opens: '08:00', closes: '22:00', is_active: false, is_approved: true, prepMins: 10,
    color: '#999999', emoji: '🚫', rating: 0, ratingCount: '0', offer: null, menu: menu.cafe,
  },
  {
    restaurant_id: 'r13', restaurant_name: 'Pending Partner (unapproved)', cuisine: 'Biryani', pureVeg: false,
    area: 'Koramangala', address: 'Koramangala', latitude: 12.9361, longitude: 77.6261,
    opens: '11:00', closes: '23:00', is_active: true, is_approved: false, prepMins: 10,
    color: '#999999', emoji: '⏳', rating: 0, ratingCount: '0', offer: null, menu: menu.biryani,
  },
  {
    restaurant_id: 'r14', restaurant_name: 'No Pin Eatery (missing coordinates)', cuisine: 'South Indian', pureVeg: true,
    area: 'Bengaluru', address: 'Somewhere in Bengaluru', latitude: null, longitude: null,
    opens: '07:00', closes: '22:00', is_active: true, is_approved: true, prepMins: 10,
    color: '#999999', emoji: '📍', rating: 0, ratingCount: '0', offer: null, menu: menu.southIndian,
  },
];

export function getRestaurant(id) {
  return restaurants.find((r) => r.restaurant_id === id);
}

export function getMenuItem(restaurant, itemId) {
  return restaurant?.menu.find((m) => m.id === itemId);
}

// Live mode: replace the sample list with restaurants from the Qlockit backend.
// The same array object is kept so every screen that imported it sees the new data.
export function setRestaurants(list) {
  restaurants.splice(0, restaurants.length, ...list);
}
