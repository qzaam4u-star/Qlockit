// SAMPLE DATA for local testing only. These restaurants are made up.
// Later this will come from the Qlockit backend (Supabase, GET /restaurants/nearby).
// Fields follow PRD section 6.2. Hours are in IST, 24h "HH:MM".

const menu = {
  southIndian: [
    { id: 'm1', name: 'Masala Dosa', price: 90, veg: true, category: 'Breakfast' },
    { id: 'm2', name: 'Idli Vada', price: 70, veg: true, category: 'Breakfast' },
    { id: 'm3', name: 'Filter Coffee', price: 30, veg: true, category: 'Beverages' },
    { id: 'm4', name: 'Bisi Bele Bath', price: 85, veg: true, category: 'Meals' },
  ],
  northIndian: [
    { id: 'm1', name: 'Paneer Butter Masala', price: 220, veg: true, category: 'Curries' },
    { id: 'm2', name: 'Butter Chicken', price: 280, veg: false, category: 'Curries' },
    { id: 'm3', name: 'Butter Naan', price: 45, veg: true, category: 'Breads' },
    { id: 'm4', name: 'Dal Makhani', price: 190, veg: true, category: 'Curries' },
  ],
  biryani: [
    { id: 'm1', name: 'Chicken Dum Biryani', price: 260, veg: false, category: 'Biryani' },
    { id: 'm2', name: 'Veg Biryani', price: 200, veg: true, category: 'Biryani' },
    { id: 'm3', name: 'Chicken 65', price: 210, veg: false, category: 'Starters' },
    { id: 'm4', name: 'Raita', price: 40, veg: true, category: 'Sides' },
  ],
  cafe: [
    { id: 'm1', name: 'Cappuccino', price: 150, veg: true, category: 'Coffee' },
    { id: 'm2', name: 'Veg Club Sandwich', price: 180, veg: true, category: 'Snacks' },
    { id: 'm3', name: 'Chicken Wrap', price: 210, veg: false, category: 'Snacks' },
    { id: 'm4', name: 'Brownie', price: 120, veg: true, category: 'Desserts' },
  ],
  chinese: [
    { id: 'm1', name: 'Veg Hakka Noodles', price: 170, veg: true, category: 'Noodles' },
    { id: 'm2', name: 'Chilli Chicken', price: 230, veg: false, category: 'Starters' },
    { id: 'm3', name: 'Veg Fried Rice', price: 160, veg: true, category: 'Rice' },
    { id: 'm4', name: 'Veg Manchurian', price: 180, veg: true, category: 'Starters' },
  ],
};

export const restaurants = [
  {
    restaurant_id: 'r01', restaurant_name: 'Dosa Junction', cuisine: 'South Indian', pureVeg: true,
    address: '100 Feet Road, Indiranagar', latitude: 12.9784, longitude: 77.6408,
    opens: '07:00', closes: '22:30', is_active: true, is_approved: true,
    color: '#F4A261', emoji: '🥞', rating: 4.5, offer: '10% off on pre-orders', menu: menu.southIndian,
  },
  {
    restaurant_id: 'r02', restaurant_name: 'Tandoor Tales', cuisine: 'North Indian', pureVeg: false,
    address: '5th Block, Koramangala', latitude: 12.9348, longitude: 77.6189,
    opens: '12:00', closes: '23:00', is_active: true, is_approved: true,
    color: '#E76F51', emoji: '🍛', rating: 4.3, offer: 'Free naan above ₹500', menu: menu.northIndian,
  },
  {
    restaurant_id: 'r03', restaurant_name: 'Biryani Bay', cuisine: 'Biryani', pureVeg: false,
    address: 'Church Street, MG Road', latitude: 12.9752, longitude: 77.6036,
    opens: '11:30', closes: '23:30', is_active: true, is_approved: true,
    color: '#2A9D8F', emoji: '🍚', rating: 4.6, offer: null, menu: menu.biryani,
  },
  {
    restaurant_id: 'r04', restaurant_name: 'Brew & Bite', cuisine: 'Cafe', pureVeg: false,
    address: 'ITPL Main Road, Whitefield', latitude: 12.9856, longitude: 77.7368,
    opens: '08:00', closes: '22:00', is_active: true, is_approved: true,
    color: '#8D6E63', emoji: '☕', rating: 4.2, offer: 'Double points today', menu: menu.cafe,
  },
  {
    restaurant_id: 'r05', restaurant_name: 'Wok Street', cuisine: 'Chinese', pureVeg: false,
    address: '27th Main, HSR Layout', latitude: 12.9121, longitude: 77.6446,
    opens: '12:00', closes: '22:30', is_active: true, is_approved: true,
    color: '#C0392B', emoji: '🥡', rating: 4.1, offer: null, menu: menu.chinese,
  },
  {
    restaurant_id: 'r06', restaurant_name: 'Udupi Corner', cuisine: 'South Indian', pureVeg: true,
    address: '4th Block, Jayanagar', latitude: 12.9279, longitude: 77.5831,
    opens: '06:30', closes: '21:30', is_active: true, is_approved: true,
    color: '#E9C46A', emoji: '🍽️', rating: 4.7, offer: 'Streak bonus: 3rd order free coffee', menu: menu.southIndian,
  },
  {
    restaurant_id: 'r07', restaurant_name: 'Tech Park Tiffins', cuisine: 'South Indian', pureVeg: true,
    address: 'Hosur Road, Electronic City', latitude: 12.8456, longitude: 77.6636,
    opens: '07:00', closes: '21:00', is_active: true, is_approved: true,
    color: '#6A994E', emoji: '🥥', rating: 4.0, offer: null, menu: menu.southIndian,
  },
  {
    restaurant_id: 'r08', restaurant_name: 'Highway Dhaba', cuisine: 'North Indian', pureVeg: false,
    address: 'Silk Board Junction', latitude: 12.9172, longitude: 77.6229,
    opens: '11:00', closes: '23:59', is_active: true, is_approved: true,
    color: '#BC6C25', emoji: '🫓', rating: 4.2, offer: '₹50 off first pre-order', menu: menu.northIndian,
  },
  {
    restaurant_id: 'r09', restaurant_name: 'Marathahalli Biryani House', cuisine: 'Biryani', pureVeg: false,
    address: 'Outer Ring Road, Marathahalli', latitude: 12.9569, longitude: 77.7011,
    opens: '11:00', closes: '23:00', is_active: true, is_approved: true,
    color: '#287271', emoji: '🍗', rating: 4.4, offer: null, menu: menu.biryani,
  },
  {
    restaurant_id: 'r10', restaurant_name: 'Bellandur Bakes & Coffee', cuisine: 'Cafe', pureVeg: true,
    address: 'Sarjapur Road, Bellandur', latitude: 12.9258, longitude: 77.6763,
    opens: '07:30', closes: '22:00', is_active: true, is_approved: true,
    color: '#A47148', emoji: '🥐', rating: 4.3, offer: '15% off before 10 AM', menu: menu.cafe,
  },
  {
    restaurant_id: 'r11', restaurant_name: 'BTM Noodle Bar', cuisine: 'Chinese', pureVeg: false,
    address: '2nd Stage, BTM Layout', latitude: 12.9166, longitude: 77.6101,
    opens: '12:00', closes: '23:00', is_active: true, is_approved: true,
    color: '#9B2226', emoji: '🍜', rating: 3.9, offer: null, menu: menu.chinese,
  },
  {
    restaurant_id: 'r15', restaurant_name: 'ORR Express Meals', cuisine: 'North Indian', pureVeg: false,
    address: 'Outer Ring Road, Kadubeesanahalli', latitude: 12.9376, longitude: 77.6962,
    opens: '08:00', closes: '23:00', is_active: true, is_approved: true,
    color: '#7B2CBF', emoji: '🍲', rating: 4.1, offer: 'Pre-order & skip the queue: 5% off', menu: menu.northIndian,
  },
  {
    restaurant_id: 'r16', restaurant_name: 'Bommanahalli Bites', cuisine: 'Chinese', pureVeg: false,
    address: 'Hosur Road, Bommanahalli', latitude: 12.9003, longitude: 77.6290,
    opens: '11:30', closes: '23:00', is_active: true, is_approved: true,
    color: '#D62828', emoji: '🥟', rating: 4.0, offer: null, menu: menu.chinese,
  },
  {
    restaurant_id: 'r17', restaurant_name: 'Kudlu Gate Coffee House', cuisine: 'Cafe', pureVeg: true,
    address: 'Hosur Road, Kudlu Gate', latitude: 12.8893, longitude: 77.6402,
    opens: '07:00', closes: '22:00', is_active: true, is_approved: true,
    color: '#6F4E37', emoji: '🧋', rating: 4.4, offer: 'Free cookie with any coffee', menu: menu.cafe,
  },
  // The next three must NEVER be shown (PRD NEAR-10 and section 5.3):
  {
    restaurant_id: 'r12', restaurant_name: 'Closed Kitchen (inactive)', cuisine: 'Cafe', pureVeg: true,
    address: 'Indiranagar', latitude: 12.9701, longitude: 77.6399,
    opens: '08:00', closes: '22:00', is_active: false, is_approved: true,
    color: '#999999', emoji: '🚫', rating: 0, offer: null, menu: menu.cafe,
  },
  {
    restaurant_id: 'r13', restaurant_name: 'Pending Partner (unapproved)', cuisine: 'Biryani', pureVeg: false,
    address: 'Koramangala', latitude: 12.9361, longitude: 77.6261,
    opens: '11:00', closes: '23:00', is_active: true, is_approved: false,
    color: '#999999', emoji: '⏳', rating: 0, offer: null, menu: menu.biryani,
  },
  {
    restaurant_id: 'r14', restaurant_name: 'No Pin Eatery (missing coordinates)', cuisine: 'South Indian', pureVeg: true,
    address: 'Somewhere in Bengaluru', latitude: null, longitude: null,
    opens: '07:00', closes: '22:00', is_active: true, is_approved: true,
    color: '#999999', emoji: '📍', rating: 0, offer: null, menu: menu.southIndian,
  },
];

export function getRestaurant(id) {
  return restaurants.find((r) => r.restaurant_id === id);
}
