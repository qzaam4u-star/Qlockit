import { useState } from 'react';
import { Text, View } from 'react-native';
import { Chips, Empty, Panel, Stat, day, ui } from './ui';

// Customer Reviews: ratings customers give after "Mark as Completed".
const FILTERS = [
  { id: 'all', label: 'All Reviews' },
  { id: 'five', label: '5 Stars' },
  { id: 'low', label: '3 Stars & below' },
  { id: 'recent', label: 'Recent' },
];

export default function ReviewsSection({ orders }) {
  const [filter, setFilter] = useState('all');
  const rated = orders.filter((o) => o.rating).sort((a, b) => b.placedAt - a.placedAt);
  const avg = rated.length ? rated.reduce((s, o) => s + o.rating, 0) / rated.length : 0;
  const happy = rated.filter((o) => o.rating >= 4).length;
  const completed = orders.filter((o) => o.status === 'completed').length;
  const newest = rated[0]?.placedAt ?? 0;
  const list = rated.filter((o) =>
    filter === 'five' ? o.rating === 5 : filter === 'low' ? o.rating <= 3 : filter === 'recent' ? newest - o.placedAt < 7 * 86400000 : true
  );

  return (
    <Panel title="Customer Reviews" sub="What customers said after collecting their orders.">
      <View style={ui.stats}>
        <Stat label="AVG RATING" value={rated.length ? `${avg.toFixed(1)} ★` : '—'} tone="#B45309" />
        <Stat label="TOTAL RATINGS" value={rated.length} />
        <Stat label="SATISFACTION" value={rated.length ? `${Math.round((happy / rated.length) * 100)}%` : '—'} foot="4★ and above" />
        <Stat label="RATED ORDERS" value={`${rated.length}/${completed}`} foot="of completed orders" />
      </View>
      <Chips options={FILTERS} value={filter} onChange={setFilter} />
      {!list.length ? <Empty icon="star-outline" title="No reviews recorded yet." text="Customers can rate an order after they mark it completed." /> : null}
      {list.map((o) => (
        <View key={o.id} style={ui.card}>
          <View style={ui.rowBetween}>
            <Text style={{ fontSize: 18, color: '#F59E0B' }}>
              {'★'.repeat(o.rating)}
              <Text style={{ color: '#E4E4E7' }}>{'★'.repeat(5 - o.rating)}</Text>
            </Text>
            <Text style={ui.muted}>{day(o.placedAt)}</Text>
          </View>
          {o.review ? <Text style={ui.strong}>“{o.review}”</Text> : <Text style={ui.muted}>No comment</Text>}
          <Text style={ui.muted}>{o.customerName} · {o.token} · {o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}</Text>
        </View>
      ))}
    </Panel>
  );
}
