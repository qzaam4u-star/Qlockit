\set ON_ERROR_STOP 1
create schema t; grant usage on schema t to authenticated, service_role;
create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if; raise notice 'ok  %', label; end $$;
create function t.fails(label text, q text, msg text) returns void language plpgsql as $$
begin execute q; raise exception 'FAIL %: no error', label;
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
  if sqlerrm not like '%' || msg || '%' then raise exception 'FAIL %: wrong error %', label, sqlerrm; end if;
  raise notice 'ok  % (%)', label, sqlerrm; end $$;
grant execute on all functions in schema t to authenticated, service_role;
create function t.as_user(u uuid) returns void language sql as $$ select set_config('request.jwt.uid', u::text, false) $$;
grant execute on function t.as_user(uuid) to authenticated, service_role;
create function t.item(r text) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('itemId', id, 'qty', 2)) from menu_items where restaurant_id = r and available order by price desc limit 1 $$;
grant execute on function t.item(text) to authenticated;

-- Users (sign-up creates the profile and the welcome cash)
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a', 'admin@x.in', '{"name":"Admin"}'),
 ('00000000-0000-0000-0000-00000000000b', 'riya@users.qlockit.in', '{"name":"Riya","username":"Riya_01"}'),
 ('00000000-0000-0000-0000-00000000000c', 'sam@x.in', '{"name":"Sam"}');
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';
insert into push_tokens (token, user_id) values ('ExpoTok', '00000000-0000-0000-0000-00000000000b');
select t.eq('username stored lower-case', (select username from profiles where name='Riya'), 'riya_01');
select t.eq('username taken', username_available('RIYA_01'), false);
select t.eq('username free', username_available('sam_k'), true);
select t.fails('duplicate username sign-up', $$insert into auth.users (email, raw_user_meta_data) values ('z@x.in', '{"username":"riya_01"}')$$, 'username is taken');
select t.eq('welcome cash for Riya', (select sum(amount) from user_rewards where user_id='00000000-0000-0000-0000-00000000000b' and reason='welcome'), 50.00);
select t.eq('welcome popup text', (select title from reward_notifications where user_id='00000000-0000-0000-0000-00000000000b'), 'Congratulations! ₹50 Qlockit Cash has been added to your account.');

set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000b');
select t.eq('summary available', (select available from my_qlockit_cash()), 50.00);
select t.eq('NEW badge count', (select new_count from my_qlockit_cash()), 1);
select mark_rewards_seen();
select t.eq('badge cleared', (select new_count from my_qlockit_cash()), 0);
-- customers cannot write balances or issue
select t.fails('customer cannot update reward', $$update user_rewards set remaining = 9999$$, 'permission denied');
select t.fails('customer cannot insert reward', $$insert into user_rewards (reward_id,user_id,amount,remaining,reason,expires_at) select reward_id,user_id,999,999,'x',now()+interval '1 day' from user_rewards limit 1$$, 'permission denied');
select t.fails('customer cannot issue', $$select admin_issue_cash(null, true, 10, 'festival', '', now()+interval '5 days')$$, 'Only the Qlockit team');
select t.fails('customer cannot change RBI flag', $$select admin_set_setting('qlockit_cash_multi_restaurant', 'true')$$, 'Only the Qlockit team');
select t.fails('no wallet top-up function', $$select wallet_topup_paid('00000000-0000-0000-0000-00000000000b', 100, 'x')$$, 'does not exist');
select t.eq('other users rewards hidden', (select count(*) from user_rewards where user_id <> auth.uid())::int, 0);

-- Admin issues ₹20 festival cash to Riya + Sam
select t.as_user('00000000-0000-0000-0000-00000000000a');
select t.eq('admin search', (select count(*) from admin_search_customers('riya'))::int, 1);
select t.fails('expiry must be future', $$select admin_issue_cash(array['00000000-0000-0000-0000-00000000000b'::uuid], false, 20, 'festival', '', now() - interval '1 day')$$, 'expiry date');
select t.fails('amount limit', $$select admin_issue_cash(array['00000000-0000-0000-0000-00000000000b'::uuid], false, 0, 'festival', '', now() + interval '3 days')$$, 'amount');
select t.eq('festival recipients', (select recipients from admin_issue_cash(array['00000000-0000-0000-0000-00000000000b'::uuid,'00000000-0000-0000-0000-00000000000c'::uuid], false, 20, 'festival', 'Diwali', now() + interval '3 days')), 2);
select t.eq('all customers', (select recipients from admin_issue_cash(null, true, 10, 'compensation', 'Sorry', now() + interval '60 days')), 2);
select t.eq('audit rows', (select count(*) from reward_audit_logs where action='issue')::int, 7);

-- Riya: 50 + 20 + 10 = 80. Order at r02 using cash, needs online payment.
select t.as_user('00000000-0000-0000-0000-00000000000b');
select t.eq('riya available 80', (select available from my_qlockit_cash()), 80.00);
create temp table o1 as select * from place_order('r02', t.item('r02'), null, true, null, '', 'UPI');
grant all on o1 to public;
select t.eq('o1 pending payment', (select status from o1), 'pending_payment');
select t.eq('o1 cash used 80', (select (bill->>'cashUsed')::numeric from o1), 80::numeric);
select t.eq('o1 payable = total - 80', (select (bill->>'payable')::numeric = (bill->>'total')::numeric - 80 from o1), true);
select t.eq('held 80, available 0', (select (held, available)::text from my_qlockit_cash()), '(80.00,0.00)');
select t.eq('soonest expiry used first', (select string_agg(r.reason || ':' || x.amount, ',' order by r.expires_at) from reward_redemptions x join user_rewards r on r.id = x.user_reward_id), 'festival:20.00,welcome:50.00,compensation:10.00');
-- duplicate redemption: second order cannot use the held cash
create temp table o2 as select * from place_order('r02', t.item('r02'), null, true, null, '', 'UPI');
grant all on o2 to public;
select t.eq('second order gets no cash', (select (bill->>'cashUsed')::numeric from o2), 0::numeric);
select cancel_order((select id from o2));
reset role;
-- payment confirmed by webhook (service role)
set role service_role;
select mark_order_paid((select id from o1), 'pay_1', 'plink_1', (select (bill->>'payable')::numeric from o1));
select mark_order_paid((select id from o1), 'pay_1', 'plink_1', (select (bill->>'payable')::numeric from o1)); -- webhook retry
reset role;
select t.eq('o1 placed after payment', (select status from orders where id=(select id from o1)), 'placed');
select t.eq('cash confirmed', (select string_agg(distinct status, ',') from reward_redemptions where order_id=(select id from o1)), 'confirmed');
select t.eq('redeemed 80', (select sum(redeemed) from user_rewards where user_id='00000000-0000-0000-0000-00000000000b'), 80.00);
select t.eq('rewards used', (select string_agg(distinct status, ',') from user_rewards where user_id='00000000-0000-0000-0000-00000000000b'), 'used');
-- vendor declines -> cash restored + money refunded to source
update restaurants set owner_id='00000000-0000-0000-0000-00000000000c' where id='r02';
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000c');
select vendor_reject((select id from o1), 'Out of stock', '');
reset role;
select t.eq('o1 rejected', (select status from orders where id=(select id from o1)), 'rejected');
select t.eq('o1 refund cash 80', (select (refund->>'cash')::numeric from orders where id=(select id from o1)), 80::numeric);
select t.eq('o1 source refund queued', (select (amount = (select (bill->>'payable')::numeric from o1))::text || status from payment_refunds where order_id=(select id from o1)), 'truepending');
select t.eq('riya cash back to 80', (select sum(remaining) from user_rewards where user_id='00000000-0000-0000-0000-00000000000b' and status='active'), 80.00);
select t.eq('restored redemptions', (select string_agg(distinct status, ',') from reward_redemptions where order_id=(select id from o1)), 'restored');
select t.eq('push mentions original method', (select count(*) from net.calls where body::text like '%original payment method%')::int > 0, true);
select t.eq('no wallet credit', (select count(*) from wallet_txns)::int, 0);
select t.eq('o2 unpaid, cash released', (select status from orders where id=(select id from o2)), 'unpaid');

-- RBI lock: platform-wide cash used at r02 is now locked? (restored -> unlocked)
select t.eq('lock freed after restore', (select count(*) from user_rewards where locked_restaurant_id is not null)::int, 0);
set role authenticated;
select t.as_user('00000000-0000-0000-0000-00000000000b');
create temp table o3 as select * from place_order('r02', t.item('r02'), null, true, null, '', 'UPI', 30);
grant all on o3 to public;
select t.eq('partial cash 30', (select (bill->>'cashUsed')::numeric from o3), 30::numeric);
reset role; set role service_role;
select mark_order_paid((select id from o3), 'pay_3', 'plink_3', (select (bill->>'payable')::numeric from o3));
reset role; set role authenticated;
select t.eq('festival reward locked to r02', (select locked_restaurant_id from user_rewards where user_id=auth.uid() and reason='festival'), 'r02');
select t.eq('at r01 only unlocked cash usable', usable_qlockit_cash('r01'), 10.00);
select t.eq('at r02 all usable', usable_qlockit_cash('r02'), 50.00 + 0);
reset role;
select set_config('request.jwt.uid', '00000000-0000-0000-0000-00000000000a', false);
select admin_set_setting('qlockit_cash_multi_restaurant', 'true');
set role authenticated; select t.as_user('00000000-0000-0000-0000-00000000000b');
select t.eq('RBI switch on: all usable at r01', usable_qlockit_cash('r01'), 50.00);
reset role; select t.as_user('00000000-0000-0000-0000-00000000000a'); select admin_set_setting('qlockit_cash_multi_restaurant', 'false');

-- Customer cancels a paid order -> restored + source refund
set role authenticated; select t.as_user('00000000-0000-0000-0000-00000000000b');
select cancel_order((select id from o3));
select t.eq('o3 cancelled refund', (select (refund->>'cash')::numeric || '/' || (refund->>'sourceStatus') from orders where id=(select id from o3)), '30.00/pending');

-- Order fully paid by cash (cheap item) -> placed immediately, confirmed
create temp table o4 as select * from place_order('r01', jsonb_build_array(jsonb_build_object('itemId', (select id from menu_items where restaurant_id='r01' order by price limit 1), 'qty', 1)), null, true, null, '', 'UPI');
grant all on o4 to public;
select t.eq('o4 placed (cash only or ₹1 min)', (select status in ('placed','pending_payment') from o4), true);
select t.eq('o4 payable 0 or 1', (select (bill->>'payable')::numeric in (0,1) from o4), true);
reset role;

-- Timer: placed order not accepted in 10 min -> expired, cash restored
update orders set placed_at = placed_at - 700000 where id = (select id from o4) and status='placed';
update orders set created_at = now() - interval '31 minutes' where id = (select id from o4) and status='pending_payment';
select expire_orders();
select t.eq('o4 closed by timer', (select status in ('expired','unpaid') from orders where id=(select id from o4)), true);
select t.eq('o4 cash returned', (select string_agg(distinct status, ',') from reward_redemptions where order_id=(select id from o4)) in ('restored','released'), true);

-- Expiry
update user_rewards set expires_at = now() - interval '1 minute' where reason = 'festival';
select expire_orders();
select t.eq('festival expired', (select string_agg(distinct status, ',') from user_rewards where reason='festival'), 'expired');
select t.eq('expired amount 40', (select sum(expired_amount) from user_rewards where reason='festival'), 40.00);

-- Admin cancels Sam's unused compensation
select t.as_user('00000000-0000-0000-0000-00000000000a');
select admin_cancel_reward((select id from user_rewards where user_id='00000000-0000-0000-0000-00000000000c' and reason='compensation'), 'test');
select t.fails('cannot cancel twice', $$select admin_cancel_reward((select id from user_rewards where user_id='00000000-0000-0000-0000-00000000000c' and reason='compensation'))$$, 'Nothing left');
select t.eq('summary issued', (select issued from admin_cash_summary()), 50*3+20+20+10+10+2000.00 - 2000);
select t.eq('summary adds up', (select issued = redeemed + held + expired + cancelled + available from admin_cash_summary()), true);

-- My Coupons: issued-only coupon
insert into coupons (restaurant_id, code, title, type, value, min_order, issued_only, per_customer) values (null, 'VIP40', '₹40 off', 'flat', 40, 100, true, 1);
select t.eq('coupon issued', admin_issue_coupon('vip40', array['00000000-0000-0000-0000-00000000000b'::uuid], false), 1);
select t.eq('coupon issued twice = 0', admin_issue_coupon('vip40', array['00000000-0000-0000-0000-00000000000b'::uuid], false), 0);
set role authenticated; select t.as_user('00000000-0000-0000-0000-00000000000c');
select t.fails('sam has no VIP40', $$select place_order('r02', t.item('r02'), 'VIP40', false, null, '', 'UPI')$$, 'not in My Coupons');
select t.as_user('00000000-0000-0000-0000-00000000000b');
create temp table o5 as select * from place_order('r02', t.item('r02'), 'VIP40', false, null, '', 'UPI');
grant all on o5 to public;
select t.eq('coupon discount', (select (bill->>'discount')::numeric from o5), 40::numeric);
select t.eq('user coupon used', (select status from user_coupons where user_id=auth.uid()), 'used');
select cancel_order((select id from o5));
select t.eq('user coupon back', (select status from user_coupons where user_id=auth.uid()), 'available');
reset role;

-- Late payment after the order closed -> refund to source, not wallet
set role service_role;
select mark_order_paid((select id from o5), 'pay_late', 'plink_5', 100);
select t.eq('late payment refund queued', (select count(*) from payment_refunds where payment_id='pay_late')::int, 1);
select t.eq('claim refunds', (select count(*) from claim_refunds(10))::int, 3);
select finish_refund((select id from payment_refunds where payment_id='pay_1'), true, 'rfnd_1', null);
reset role;
select t.eq('refund processed on order', (select refund->>'sourceStatus' from orders where id=(select id from o1)), 'processed');

-- Referral -> Qlockit Cash
insert into restaurant_referrals (user_id, your_name, your_phone, restaurant_name, status) values ('00000000-0000-0000-0000-00000000000b','Riya','9','Dosa Den','onboarding');
select t.as_user('00000000-0000-0000-0000-00000000000a');
select admin_advance_referral((select id from restaurant_referrals));
select t.eq('referral cash 2000', (select amount from user_rewards where reason='referral'), 2000.00);
select t.eq('balance invariant holds everywhere', (select bool_and(remaining+held+redeemed+expired_amount+cancelled_amount = amount) from user_rewards), true);
\echo ALL CASH TESTS PASSED
