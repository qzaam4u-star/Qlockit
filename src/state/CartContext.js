import { createContext, useContext, useMemo, useState } from 'react';

// In-memory cart and orders for local testing. Later this connects to the
// existing Qlockit ordering, payment and wallet modules (PRD section 14).
const CartContext = createContext(null);

export function CartProvider({ children }) {
  // A cart holds items from one restaurant at a time, since each order is one pickup.
  const [cart, setCart] = useState({ restaurant: null, items: {} });
  const [orders, setOrders] = useState([]);

  const value = useMemo(() => {
    const lines = Object.values(cart.items);
    const itemCount = lines.reduce((n, l) => n + l.qty, 0);
    const total = lines.reduce((n, l) => n + l.qty * l.item.price, 0);

    function add(restaurant, item) {
      setCart((c) => {
        const sameRestaurant = c.restaurant?.restaurant_id === restaurant.restaurant_id;
        const items = sameRestaurant ? { ...c.items } : {};
        const qty = (items[item.id]?.qty ?? 0) + 1;
        items[item.id] = { item, qty };
        return { restaurant, items };
      });
    }

    function remove(item) {
      setCart((c) => {
        const items = { ...c.items };
        const qty = (items[item.id]?.qty ?? 0) - 1;
        if (qty <= 0) delete items[item.id];
        else items[item.id] = { item, qty };
        return { restaurant: Object.keys(items).length ? c.restaurant : null, items };
      });
    }

    function placeOrder(pickupInMinutes) {
      const order = {
        id: `QL${Date.now().toString().slice(-6)}`,
        restaurant: cart.restaurant,
        lines,
        total,
        pickupInMinutes,
        placedAt: new Date().toISOString(),
        status: 'Preparing',
      };
      setOrders((o) => [order, ...o]);
      setCart({ restaurant: null, items: {} });
      return order;
    }

    return { cart, lines, itemCount, total, orders, add, remove, placeOrder };
  }, [cart, orders]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
