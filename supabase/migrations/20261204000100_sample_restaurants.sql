-- Sample restaurants and menus (the same data the app shows in demo mode).
-- Safe to run again: existing rows are left alone.

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r01', 'Dosa Junction', 'South Indian', true, 'Indiranagar', '100 Feet Road, Indiranagar', 12.9784, 77.6408, '07:00', '22:30', true, true, 10, '#F4A261', '🥞', 4.5, '2.1K', '10% off on pre-orders')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r01', 'Masala Dosa', 90::numeric, 110::numeric, true, 'Breakfast', '🥞', true, 'Crisp rice-lentil crepe with spiced potato, coconut chutney and sambar.', '[{"id":"extra","title":"Make it special","max":3,"options":[{"id":"ghee","name":"Ghee roast","price":20,"veg":true},{"id":"cheese","name":"Extra cheese","price":30,"veg":true},{"id":"chutney","name":"Extra chutney","price":10,"veg":true}]}]'::jsonb, 0),
  ('r01', 'Idli Vada', 70::numeric, null::numeric, true, 'Breakfast', '🍘', false, '2 soft idlis and 1 crispy medu vada with chutney and sambar.', '[]'::jsonb, 1),
  ('r01', 'Bisi Bele Bath', 85::numeric, null::numeric, true, 'Meals', '🍛', false, 'Karnataka-style rice, lentils and vegetables with boondi.', '[]'::jsonb, 2),
  ('r01', 'Mini Meals', 140::numeric, 160::numeric, true, 'Meals', '🍱', false, 'Rice, sambar, rasam, poriyal, curd and payasam.', '[]'::jsonb, 3),
  ('r01', 'Filter Coffee', 30::numeric, null::numeric, true, 'Beverages', '☕', true, 'Strong South Indian decoction coffee with frothy milk.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r01');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r02', 'Tandoor Tales', 'North Indian', false, 'Koramangala', '5th Block, Koramangala', 12.9348, 77.6189, '12:00', '23:00', true, true, 20, '#E76F51', '🍛', 4.3, '980', 'Free naan above ₹500')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r02', 'Paneer Butter Masala', 220::numeric, 260::numeric, true, 'Curries', '🧈', true, 'Cottage cheese in a rich tomato-butter gravy. Serves 1-2.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 0),
  ('r02', 'Butter Chicken', 280::numeric, null::numeric, false, 'Curries', '🍗', true, 'Tandoori chicken simmered in creamy makhani gravy.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 1),
  ('r02', 'Dal Makhani', 190::numeric, null::numeric, true, 'Curries', '🥘', false, 'Black lentils slow-cooked overnight with butter and cream.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 2),
  ('r02', 'Butter Naan', 45::numeric, null::numeric, true, 'Breads', '🫓', false, 'Soft tandoor-baked bread brushed with butter.', '[]'::jsonb, 3),
  ('r02', 'Gulab Jamun (2 pcs)', 60::numeric, null::numeric, true, 'Desserts', '🍮', false, 'Warm milk dumplings in cardamom syrup.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r02');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r03', 'Biryani Bay', 'Biryani', false, 'MG Road', 'Church Street, MG Road', 12.9752, 77.6036, '11:30', '23:30', true, true, 15, '#2A9D8F', '🍚', 4.6, '5.4K', 'Items starting at ₹199')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r03', 'Hyderabadi Chicken Dum Biryani', 249::numeric, 299::numeric, false, 'Biryani', '🍚', true, '550 g | serves 1 | Aged basmati and tender chicken slow-cooked on dum.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 0),
  ('r03', 'Egg Biryani Bowl', 199::numeric, 249::numeric, false, 'Biryani', '🥚', false, '450 g | serves 1 | Fragrant rice with masala-tossed boiled eggs.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 1),
  ('r03', 'Mushroom Biryani Bowl', 219::numeric, null::numeric, true, 'Biryani', '🍄', false, '450 g | serves 1 | Basmati rice with spiced mushrooms.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 2),
  ('r03', 'Chicken 65', 210::numeric, null::numeric, false, 'Starters', '🌶️', true, 'Crispy, fiery fried chicken with curry leaves.', '[]'::jsonb, 3),
  ('r03', 'Double Ka Meetha', 115::numeric, null::numeric, true, 'Desserts', '🍞', false, 'Hyderabadi bread pudding with saffron and nuts.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r03');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r04', 'Brew & Bite', 'Cafe', false, 'Whitefield', 'ITPL Main Road, Whitefield', 12.9856, 77.7368, '08:00', '22:00', true, true, 8, '#8D6E63', '☕', 4.2, '640', 'Double points today')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r04', 'Cappuccino', 150::numeric, null::numeric, true, 'Coffee', '☕', true, 'Double espresso with steamed milk and foam.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 0),
  ('r04', 'Cold Brew', 180::numeric, null::numeric, true, 'Coffee', '🧋', false, '18-hour steeped cold coffee, smooth and bold.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 1),
  ('r04', 'Veg Club Sandwich', 180::numeric, 210::numeric, true, 'Snacks', '🥪', false, 'Triple-decker with veggies, cheese and mint mayo.', '[]'::jsonb, 2),
  ('r04', 'Chicken Wrap', 210::numeric, null::numeric, false, 'Snacks', '🌯', false, 'Grilled chicken, peppers and chipotle sauce.', '[]'::jsonb, 3),
  ('r04', 'Chocolate Brownie', 120::numeric, null::numeric, true, 'Desserts', '🍫', true, 'Fudgy brownie, served warm.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r04');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r05', 'Wok Street', 'Chinese', false, 'HSR Layout', '27th Main, HSR Layout', 12.9121, 77.6446, '12:00', '22:30', true, true, 15, '#C0392B', '🥡', 4.1, '720', null)
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r05', 'Veg Hakka Noodles', 170::numeric, null::numeric, true, 'Noodles', '🍜', true, 'Wok-tossed noodles with crunchy vegetables.', '[]'::jsonb, 0),
  ('r05', 'Chilli Chicken', 230::numeric, 260::numeric, false, 'Starters', '🌶️', true, 'Indo-Chinese classic, dry or gravy.', '[]'::jsonb, 1),
  ('r05', 'Veg Fried Rice', 160::numeric, null::numeric, true, 'Rice', '🍚', false, 'Smoky wok fried rice with spring onions.', '[]'::jsonb, 2),
  ('r05', 'Veg Manchurian', 180::numeric, null::numeric, true, 'Starters', '🥟', false, 'Vegetable dumplings in tangy Manchurian sauce.', '[]'::jsonb, 3)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r05');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r06', 'Udupi Corner', 'South Indian', true, 'Jayanagar', '4th Block, Jayanagar', 12.9279, 77.5831, '06:30', '21:30', true, true, 10, '#E9C46A', '🍽️', 4.7, '8.9K', 'Streak bonus: 3rd order free coffee')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r06', 'Masala Dosa', 90::numeric, 110::numeric, true, 'Breakfast', '🥞', true, 'Crisp rice-lentil crepe with spiced potato, coconut chutney and sambar.', '[{"id":"extra","title":"Make it special","max":3,"options":[{"id":"ghee","name":"Ghee roast","price":20,"veg":true},{"id":"cheese","name":"Extra cheese","price":30,"veg":true},{"id":"chutney","name":"Extra chutney","price":10,"veg":true}]}]'::jsonb, 0),
  ('r06', 'Idli Vada', 70::numeric, null::numeric, true, 'Breakfast', '🍘', false, '2 soft idlis and 1 crispy medu vada with chutney and sambar.', '[]'::jsonb, 1),
  ('r06', 'Bisi Bele Bath', 85::numeric, null::numeric, true, 'Meals', '🍛', false, 'Karnataka-style rice, lentils and vegetables with boondi.', '[]'::jsonb, 2),
  ('r06', 'Mini Meals', 140::numeric, 160::numeric, true, 'Meals', '🍱', false, 'Rice, sambar, rasam, poriyal, curd and payasam.', '[]'::jsonb, 3),
  ('r06', 'Filter Coffee', 30::numeric, null::numeric, true, 'Beverages', '☕', true, 'Strong South Indian decoction coffee with frothy milk.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r06');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r07', 'Tech Park Tiffins', 'South Indian', true, 'Electronic City', 'Hosur Road, Electronic City', 12.8456, 77.6636, '07:00', '21:00', true, true, 10, '#6A994E', '🥥', 4, '410', null)
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r07', 'Masala Dosa', 90::numeric, 110::numeric, true, 'Breakfast', '🥞', true, 'Crisp rice-lentil crepe with spiced potato, coconut chutney and sambar.', '[{"id":"extra","title":"Make it special","max":3,"options":[{"id":"ghee","name":"Ghee roast","price":20,"veg":true},{"id":"cheese","name":"Extra cheese","price":30,"veg":true},{"id":"chutney","name":"Extra chutney","price":10,"veg":true}]}]'::jsonb, 0),
  ('r07', 'Idli Vada', 70::numeric, null::numeric, true, 'Breakfast', '🍘', false, '2 soft idlis and 1 crispy medu vada with chutney and sambar.', '[]'::jsonb, 1),
  ('r07', 'Bisi Bele Bath', 85::numeric, null::numeric, true, 'Meals', '🍛', false, 'Karnataka-style rice, lentils and vegetables with boondi.', '[]'::jsonb, 2),
  ('r07', 'Mini Meals', 140::numeric, 160::numeric, true, 'Meals', '🍱', false, 'Rice, sambar, rasam, poriyal, curd and payasam.', '[]'::jsonb, 3),
  ('r07', 'Filter Coffee', 30::numeric, null::numeric, true, 'Beverages', '☕', true, 'Strong South Indian decoction coffee with frothy milk.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r07');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r08', 'Highway Dhaba', 'North Indian', false, 'Silk Board', 'Silk Board Junction', 12.9172, 77.6229, '00:00', '00:00', true, true, 15, '#BC6C25', '🫓', 4.2, '1.3K', '₹50 off first pre-order')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r08', 'Paneer Butter Masala', 220::numeric, 260::numeric, true, 'Curries', '🧈', true, 'Cottage cheese in a rich tomato-butter gravy. Serves 1-2.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 0),
  ('r08', 'Butter Chicken', 280::numeric, null::numeric, false, 'Curries', '🍗', true, 'Tandoori chicken simmered in creamy makhani gravy.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 1),
  ('r08', 'Dal Makhani', 190::numeric, null::numeric, true, 'Curries', '🥘', false, 'Black lentils slow-cooked overnight with butter and cream.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 2),
  ('r08', 'Butter Naan', 45::numeric, null::numeric, true, 'Breads', '🫓', false, 'Soft tandoor-baked bread brushed with butter.', '[]'::jsonb, 3),
  ('r08', 'Gulab Jamun (2 pcs)', 60::numeric, null::numeric, true, 'Desserts', '🍮', false, 'Warm milk dumplings in cardamom syrup.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r08');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r09', 'Marathahalli Biryani House', 'Biryani', false, 'Marathahalli', 'Outer Ring Road, Marathahalli', 12.9569, 77.7011, '00:00', '00:00', true, true, 15, '#287271', '🍗', 4.4, '3.2K', 'Items starting at ₹199')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r09', 'Hyderabadi Chicken Dum Biryani', 249::numeric, 299::numeric, false, 'Biryani', '🍚', true, '550 g | serves 1 | Aged basmati and tender chicken slow-cooked on dum.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 0),
  ('r09', 'Egg Biryani Bowl', 199::numeric, 249::numeric, false, 'Biryani', '🥚', false, '450 g | serves 1 | Fragrant rice with masala-tossed boiled eggs.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 1),
  ('r09', 'Mushroom Biryani Bowl', 219::numeric, null::numeric, true, 'Biryani', '🍄', false, '450 g | serves 1 | Basmati rice with spiced mushrooms.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 2),
  ('r09', 'Chicken 65', 210::numeric, null::numeric, false, 'Starters', '🌶️', true, 'Crispy, fiery fried chicken with curry leaves.', '[]'::jsonb, 3),
  ('r09', 'Double Ka Meetha', 115::numeric, null::numeric, true, 'Desserts', '🍞', false, 'Hyderabadi bread pudding with saffron and nuts.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r09');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r10', 'Bellandur Bakes & Coffee', 'Cafe', true, 'Bellandur', 'Sarjapur Road, Bellandur', 12.9258, 77.6763, '07:30', '22:00', true, true, 8, '#A47148', '🥐', 4.3, '870', '15% off before 10 AM')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r10', 'Cappuccino', 150::numeric, null::numeric, true, 'Coffee', '☕', true, 'Double espresso with steamed milk and foam.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 0),
  ('r10', 'Cold Brew', 180::numeric, null::numeric, true, 'Coffee', '🧋', false, '18-hour steeped cold coffee, smooth and bold.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 1),
  ('r10', 'Veg Club Sandwich', 180::numeric, 210::numeric, true, 'Snacks', '🥪', false, 'Triple-decker with veggies, cheese and mint mayo.', '[]'::jsonb, 2),
  ('r10', 'Chicken Wrap', 210::numeric, null::numeric, false, 'Snacks', '🌯', false, 'Grilled chicken, peppers and chipotle sauce.', '[]'::jsonb, 3),
  ('r10', 'Chocolate Brownie', 120::numeric, null::numeric, true, 'Desserts', '🍫', true, 'Fudgy brownie, served warm.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r10');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r11', 'BTM Noodle Bar', 'Chinese', false, 'BTM Layout', '2nd Stage, BTM Layout', 12.9166, 77.6101, '12:00', '23:00', true, true, 15, '#9B2226', '🍜', 3.9, '300', null)
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r11', 'Veg Hakka Noodles', 170::numeric, null::numeric, true, 'Noodles', '🍜', true, 'Wok-tossed noodles with crunchy vegetables.', '[]'::jsonb, 0),
  ('r11', 'Chilli Chicken', 230::numeric, 260::numeric, false, 'Starters', '🌶️', true, 'Indo-Chinese classic, dry or gravy.', '[]'::jsonb, 1),
  ('r11', 'Veg Fried Rice', 160::numeric, null::numeric, true, 'Rice', '🍚', false, 'Smoky wok fried rice with spring onions.', '[]'::jsonb, 2),
  ('r11', 'Veg Manchurian', 180::numeric, null::numeric, true, 'Starters', '🥟', false, 'Vegetable dumplings in tangy Manchurian sauce.', '[]'::jsonb, 3)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r11');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r15', 'ORR Express Meals', 'North Indian', false, 'Kadubeesanahalli', 'Outer Ring Road, Kadubeesanahalli', 12.9376, 77.6962, '08:00', '23:00', true, true, 12, '#7B2CBF', '🍲', 4.1, '520', 'Pre-order & skip the queue: 5% off')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r15', 'Paneer Butter Masala', 220::numeric, 260::numeric, true, 'Curries', '🧈', true, 'Cottage cheese in a rich tomato-butter gravy. Serves 1-2.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 0),
  ('r15', 'Butter Chicken', 280::numeric, null::numeric, false, 'Curries', '🍗', true, 'Tandoori chicken simmered in creamy makhani gravy.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 1),
  ('r15', 'Dal Makhani', 190::numeric, null::numeric, true, 'Curries', '🥘', false, 'Black lentils slow-cooked overnight with butter and cream.', '[{"id":"bread","title":"Add breads","max":2,"options":[{"id":"naan","name":"Butter naan","price":45,"veg":true},{"id":"roti","name":"Tandoori roti","price":30,"veg":true}]}]'::jsonb, 2),
  ('r15', 'Butter Naan', 45::numeric, null::numeric, true, 'Breads', '🫓', false, 'Soft tandoor-baked bread brushed with butter.', '[]'::jsonb, 3),
  ('r15', 'Gulab Jamun (2 pcs)', 60::numeric, null::numeric, true, 'Desserts', '🍮', false, 'Warm milk dumplings in cardamom syrup.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r15');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r16', 'Bommanahalli Bites', 'Chinese', false, 'Bommanahalli', 'Hosur Road, Bommanahalli', 12.9003, 77.629, '11:30', '23:00', true, true, 15, '#D62828', '🥟', 4, '260', null)
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r16', 'Veg Hakka Noodles', 170::numeric, null::numeric, true, 'Noodles', '🍜', true, 'Wok-tossed noodles with crunchy vegetables.', '[]'::jsonb, 0),
  ('r16', 'Chilli Chicken', 230::numeric, 260::numeric, false, 'Starters', '🌶️', true, 'Indo-Chinese classic, dry or gravy.', '[]'::jsonb, 1),
  ('r16', 'Veg Fried Rice', 160::numeric, null::numeric, true, 'Rice', '🍚', false, 'Smoky wok fried rice with spring onions.', '[]'::jsonb, 2),
  ('r16', 'Veg Manchurian', 180::numeric, null::numeric, true, 'Starters', '🥟', false, 'Vegetable dumplings in tangy Manchurian sauce.', '[]'::jsonb, 3)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r16');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r17', 'Kudlu Gate Coffee House', 'Cafe', true, 'Kudlu Gate', 'Hosur Road, Kudlu Gate', 12.8893, 77.6402, '07:00', '22:00', true, true, 8, '#6F4E37', '🧋', 4.4, '1.1K', 'Free cookie with any coffee')
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r17', 'Cappuccino', 150::numeric, null::numeric, true, 'Coffee', '☕', true, 'Double espresso with steamed milk and foam.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 0),
  ('r17', 'Cold Brew', 180::numeric, null::numeric, true, 'Coffee', '🧋', false, '18-hour steeped cold coffee, smooth and bold.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 1),
  ('r17', 'Veg Club Sandwich', 180::numeric, 210::numeric, true, 'Snacks', '🥪', false, 'Triple-decker with veggies, cheese and mint mayo.', '[]'::jsonb, 2),
  ('r17', 'Chicken Wrap', 210::numeric, null::numeric, false, 'Snacks', '🌯', false, 'Grilled chicken, peppers and chipotle sauce.', '[]'::jsonb, 3),
  ('r17', 'Chocolate Brownie', 120::numeric, null::numeric, true, 'Desserts', '🍫', true, 'Fudgy brownie, served warm.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r17');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r12', 'Closed Kitchen (inactive)', 'Cafe', true, 'Indiranagar', 'Indiranagar', 12.9701, 77.6399, '08:00', '22:00', false, true, 10, '#999999', '🚫', 0, '0', null)
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r12', 'Cappuccino', 150::numeric, null::numeric, true, 'Coffee', '☕', true, 'Double espresso with steamed milk and foam.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 0),
  ('r12', 'Cold Brew', 180::numeric, null::numeric, true, 'Coffee', '🧋', false, '18-hour steeped cold coffee, smooth and bold.', '[{"id":"milk","title":"Choose your milk","max":1,"options":[{"id":"regular","name":"Regular milk","price":0,"veg":true},{"id":"oat","name":"Oat milk","price":40,"veg":true}]},{"id":"shot","title":"Extras","max":2,"options":[{"id":"shot","name":"Extra espresso shot","price":50,"veg":true},{"id":"syrup","name":"Hazelnut syrup","price":30,"veg":true}]}]'::jsonb, 1),
  ('r12', 'Veg Club Sandwich', 180::numeric, 210::numeric, true, 'Snacks', '🥪', false, 'Triple-decker with veggies, cheese and mint mayo.', '[]'::jsonb, 2),
  ('r12', 'Chicken Wrap', 210::numeric, null::numeric, false, 'Snacks', '🌯', false, 'Grilled chicken, peppers and chipotle sauce.', '[]'::jsonb, 3),
  ('r12', 'Chocolate Brownie', 120::numeric, null::numeric, true, 'Desserts', '🍫', true, 'Fudgy brownie, served warm.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r12');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r13', 'Pending Partner (unapproved)', 'Biryani', false, 'Koramangala', 'Koramangala', 12.9361, 77.6261, '11:00', '23:00', true, false, 10, '#999999', '⏳', 0, '0', null)
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r13', 'Hyderabadi Chicken Dum Biryani', 249::numeric, 299::numeric, false, 'Biryani', '🍚', true, '550 g | serves 1 | Aged basmati and tender chicken slow-cooked on dum.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 0),
  ('r13', 'Egg Biryani Bowl', 199::numeric, 249::numeric, false, 'Biryani', '🥚', false, '450 g | serves 1 | Fragrant rice with masala-tossed boiled eggs.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 1),
  ('r13', 'Mushroom Biryani Bowl', 219::numeric, null::numeric, true, 'Biryani', '🍄', false, '450 g | serves 1 | Basmati rice with spiced mushrooms.', '[{"id":"acc","title":"Accompaniments for your biryani","max":3,"options":[{"id":"raita","name":"Raita 100 ml","price":15,"veg":true},{"id":"salad","name":"Mixed salad","price":40,"veg":true},{"id":"salan","name":"Mirchi salan 100 ml","price":15,"veg":true}]},{"id":"starter","title":"Add-on starters","max":2,"options":[{"id":"c65","name":"Chicken 65 (half)","price":180,"veg":false},{"id":"gobi","name":"Gobi 65 (half)","price":120,"veg":true}]}]'::jsonb, 2),
  ('r13', 'Chicken 65', 210::numeric, null::numeric, false, 'Starters', '🌶️', true, 'Crispy, fiery fried chicken with curry leaves.', '[]'::jsonb, 3),
  ('r13', 'Double Ka Meetha', 115::numeric, null::numeric, true, 'Desserts', '🍞', false, 'Hyderabadi bread pudding with saffron and nuts.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r13');

insert into public.restaurants (id, name, cuisine, pure_veg, area, address, latitude, longitude, opens, closes, is_active, is_approved, prep_mins, color, emoji, rating, rating_count, offer)
values ('r14', 'No Pin Eatery (missing coordinates)', 'South Indian', true, 'Bengaluru', 'Somewhere in Bengaluru', null, null, '07:00', '22:00', true, true, 10, '#999999', '📍', 0, '0', null)
on conflict (id) do nothing;
insert into public.menu_items (restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
select * from (values
  ('r14', 'Masala Dosa', 90::numeric, 110::numeric, true, 'Breakfast', '🥞', true, 'Crisp rice-lentil crepe with spiced potato, coconut chutney and sambar.', '[{"id":"extra","title":"Make it special","max":3,"options":[{"id":"ghee","name":"Ghee roast","price":20,"veg":true},{"id":"cheese","name":"Extra cheese","price":30,"veg":true},{"id":"chutney","name":"Extra chutney","price":10,"veg":true}]}]'::jsonb, 0),
  ('r14', 'Idli Vada', 70::numeric, null::numeric, true, 'Breakfast', '🍘', false, '2 soft idlis and 1 crispy medu vada with chutney and sambar.', '[]'::jsonb, 1),
  ('r14', 'Bisi Bele Bath', 85::numeric, null::numeric, true, 'Meals', '🍛', false, 'Karnataka-style rice, lentils and vegetables with boondi.', '[]'::jsonb, 2),
  ('r14', 'Mini Meals', 140::numeric, 160::numeric, true, 'Meals', '🍱', false, 'Rice, sambar, rasam, poriyal, curd and payasam.', '[]'::jsonb, 3),
  ('r14', 'Filter Coffee', 30::numeric, null::numeric, true, 'Beverages', '☕', true, 'Strong South Indian decoction coffee with frothy milk.', '[]'::jsonb, 4)
) as v(restaurant_id, name, price, mrp, veg, category, emoji, bestseller, description, custom, sort)
where not exists (select 1 from public.menu_items x where x.restaurant_id = 'r14');

