// Content of the Qlockit guides (website/guides/...). Edit here, then run:
//   node scripts/build-seo.mjs
//
// Rules for writing guides (keep these, they are what makes the pages rank and get quoted):
// - Only state facts that qlockit.in or the app's code back up. If a fact changes on
//   qlockit.in (fees, refund rules, contact hours), change it here too.
// - Start every guide with `answer`: a 40–70 word direct answer to the title question.
//   Google's featured snippets and AI assistants (ChatGPT, Perplexity, Gemini) quote it.
// - Use the questions people actually type as headings (h2). Answer in the first sentence
//   under each heading.
// - Every guide has FAQs; they are shown on the page AND sent as FAQPage structured data.

export const UPDATED = '2026-12-06';

const site = (path, text) => `<a href="https://qlockit.in${path}">${text}</a>`;
const guide = (slug, text) => `<a href="../${slug}/">${text}</a>`;

export const facts = {
  phone: '+91 63643 99738',
  phoneTel: '+916364399738',
  email: 'qlockitsupport@gmail.com',
  phoneHours: 'Monday to Sunday, 9:00 AM to 11:00 PM IST',
  fee: 'an online payment charge of 2% plus 18% GST on that charge, already included in the total',
};

export const groups = [
  { id: 'start', title: 'Getting started', intro: 'What Qlockit is and how ordering ahead works.' },
  { id: 'money', title: 'Payments, rewards & refunds', intro: 'Fees, payment methods, cancellations, Qlockit Cash and coupons.' },
  { id: 'business', title: 'For restaurants & food stalls', intro: 'Take prepaid pickup orders and shorten your queue.' },
  { id: 'local', title: 'Where to use Qlockit', intro: 'Partner stalls and the places where ordering ahead saves the most time.' },
];

export const guides = [
  /* ------------------------------------------------------------------ */
  {
    slug: 'what-is-qlockit',
    group: 'start',
    title: 'What is Qlockit? The order-ahead food pickup platform explained',
    short: 'What is Qlockit?',
    description: 'Qlockit is an order-ahead platform: order and pay online from restaurants, cafés and food courts, skip the queue and pick up fresh food on time. No delivery.',
    keywords: ['what is Qlockit', 'Qlockit', 'Qlockit app', 'qlockit.in', 'Qlockit order ahead', 'order ahead app India', 'skip the queue app'],
    answer: 'Qlockit (qlockit.in) is an order-ahead platform for food pickup in India. You order and pay online from restaurants, cafés and food courts, the kitchen prepares your food for your pickup time, and you collect it at the counter with a digital token instead of waiting in a queue. Qlockit is not a delivery app: you pick up your food yourself, so there is no delivery fee.',
    sections: [
      {
        h: 'What does Qlockit do?',
        html: `<p>Qlockit removes waiting in line. Instead of queuing at the counter to order, pay and then wait again for your food, you do all of that on your phone before you arrive:</p>
<ul>
<li><b>Order ahead</b> from the digital menu of a restaurant, café or food stall.</li>
<li><b>Pay online</b> with UPI or a debit or credit card, and use your Qlockit Cash rewards as a discount.</li>
<li><b>Track your order live</b> while the kitchen prepares it.</li>
<li><b>Show your digital token</b> at the counter and collect your food straight away.</li>
</ul>
<p>Qlockit describes itself as a time-based local quick-service operating system: software that connects customers and food vendors around a pickup time.</p>`,
      },
      {
        h: 'Is Qlockit a delivery app?',
        html: `<p>No. Qlockit is for <b>pickup and dine-in</b>. Customers go to the outlet and collect their order themselves. That is why there is no delivery fee and why your food reaches you fresh from the kitchen rather than after a ride across the city. See ${guide('pickup-vs-delivery', 'order-ahead pickup vs food delivery')} for a full comparison.</p>`,
      },
      {
        h: 'Who is Qlockit for?',
        html: `<p><b>Customers</b> who don't want to wait: office workers on a short lunch break, students between classes, families at a busy food court, or anyone picking up dinner on the way home.</p>
<p><b>Restaurants, cafés, food courts and food stalls</b> that get long queues at peak hours. They receive prepaid orders with a pickup time, so they can spread the rush and keep the counter calm. Qlockit's stated mission is to remove waiting from high-traffic places like tech parks, campuses and busy food stalls.</p>`,
      },
      {
        h: 'Where is Qlockit available?',
        html: `<p>Qlockit works in any web browser at <a href="https://qlockit.in">qlockit.in</a>. It is live in <b>Hyderabad</b>, with partner stalls including ${guide('order-ahead-chanda-nagar-hyderabad', 'Flavoria Chandanagar')} at Taste Buds Food Court in Chanda Nagar and ${guide('order-ahead-madhapur-hyderabad', 'Tokyo & Fusion')} in Madhapur, and more restaurants and stalls are being onboarded. The current list is always on the ${site('/menu/food', 'Qlockit restaurants page')}. Know a place that should be on it? You can ${guide('refer-a-restaurant', 'refer it and earn up to ₹2,000')}.</p>`,
      },
      {
        h: 'What Qlockit is not',
        html: `<ul>
<li><b>Not a delivery app</b>: customers pick up directly.</li>
<li><b>Not a food seller</b>: the restaurant prepares the food; Qlockit handles the order, the payment and the timing.</li>
<li><b>Not an ad network</b>: Qlockit says it shows no spammy ads.</li>
</ul>`,
      },
    ],
    faqs: [
      { q: 'Is Qlockit free to use?', a: 'Creating an account and browsing menus is free. When you order, you pay the restaurant’s menu price plus the online payment charge (2% plus 18% GST on that charge), already included in the total you see. There is no delivery fee because you pick up your food yourself.' },
      { q: 'What is the Qlockit website?', a: 'The official website is qlockit.in. You can order, log in, see your Qlockit Cash, refer restaurants and contact support there.' },
      { q: 'Does Qlockit deliver food?', a: 'No. Qlockit is an order-ahead pickup and dine-in platform. You order and pay online, then collect your food at the counter with your digital token.' },
      { q: 'How do I contact Qlockit?', a: 'Call +91 63643 99738 (Monday to Sunday, 9 AM to 11 PM IST), email qlockitsupport@gmail.com, or use the Help Desk and live chat on qlockit.in.' },
    ],
    related: ['how-to-order-ahead', 'pickup-vs-delivery', 'fees-and-payments'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'how-to-order-ahead',
    group: 'start',
    title: 'How to order food ahead on Qlockit and skip the queue (step by step)',
    short: 'How to order ahead on Qlockit',
    description: 'Step-by-step: pick a restaurant on qlockit.in, choose dishes and a pickup time, pay by UPI or card, then collect with your token. No queue, no delivery fee.',
    keywords: ['how to order ahead', 'pre-order food online for pickup', 'order food online and pick up', 'skip the queue at restaurants', 'Qlockit how it works', 'takeaway order online'],
    answer: 'To order ahead on Qlockit: open qlockit.in, pick a restaurant, café or food stall, add dishes to your cart and choose your pickup time, then pay online with UPI or card (Qlockit Cash rewards apply as a discount). You get a digital token and live status updates. When your order shows Ready, go to the counter, show your token and collect your food without queuing.',
    steps: [
      { name: 'Find a restaurant or stall', text: 'Open qlockit.in and browse restaurants, cafés and food stalls. Filter by category such as Restaurants & Dining, Cafés & Bakery or Quick Bites, then open a digital menu.' },
      { name: 'Add dishes and choose your pickup time', text: 'Add your favourite dishes to the cart and pick a pickup or dine-in slot that suits you. Each dish shows the preparation time the restaurant has set.' },
      { name: 'Sign in with your mobile number', text: 'Enter your name and 10-digit mobile number. Qlockit sends a 6-digit one-time code to your number on WhatsApp.' },
      { name: 'Pay online', text: 'Apply a coupon if you have one and use your Qlockit Cash, then pay the rest online with UPI or a debit or credit card. The total you see already includes the online payment charge, and that is the amount you pay.' },
      { name: 'Get your token and track your order', text: 'You instantly see a confirmation with your unique token code, your slot and a live status page: Scheduled, Preparing, Ready, Completed.' },
      { name: 'Show your token and collect', text: 'When your order is marked Ready, go to the counter, show your digital token and collect your fresh food. No queue, and nothing more to pay.' },
    ],
    sections: [
      {
        h: 'How long does it take?',
        html: `<p>Placing an order takes about a minute. How soon your food is ready depends on the restaurant's preparation time, which is shown on each dish (for example, dishes at Flavoria Chandanagar show 15 minutes). Order before you leave, and your food is being prepared while you travel.</p>`,
      },
      {
        h: 'Can I order for later in the day?',
        html: `<p>Yes. On Qlockit you choose your pickup slot, so you can order in the morning for lunch or during the afternoon for dinner. The restaurants page lets you filter by morning, afternoon and evening slots.</p>`,
      },
      {
        h: 'What if I am running late?',
        html: `<p>Try to arrive within your pickup window so your food is fresh. According to Qlockit's ${site('/refund', 'refund policy')}, orders that are not collected within the pickup or slot window are not refunded, so contact the outlet or ${guide('qlockit-customer-support', 'Qlockit support')} if your plans change.</p>`,
      },
      {
        h: 'Tips for a zero-wait pickup',
        html: `<ul>
<li>Order before you set off, not when you arrive.</li>
<li>Keep the order status page open; it changes to <b>Ready</b> when your food is done.</li>
<li>Check ${guide('qlockit-cash-and-coupons', 'My Qlockit Cash and My Coupons')} for rewards to use next time.</li>
<li>At peak hours kitchens can take a little longer, so give yourself a few extra minutes.</li>
</ul>`,
      },
    ],
    faqs: [
      { q: 'Do I need to stand in a queue at the restaurant?', a: 'No. You order and pay in advance, arrive at your pickup time, show your digital token and collect your food straight away.' },
      { q: 'How will I know my order is confirmed?', a: 'You get an instant on-screen confirmation with a unique token code, your scheduled slot and a live status page.' },
      { q: 'Do I pay again at the counter?', a: 'No. You pay 100% of the order online when you place it, so there is nothing more to pay when you collect.' },
      { q: 'Can I order without creating an account?', a: 'You sign in with your name and 10-digit mobile number. Qlockit sends a 6-digit code to your number on WhatsApp to verify it.' },
    ],
    related: ['pickup-token-order-status', 'fees-and-payments', 'how-to-sign-up-and-log-in'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'pickup-token-order-status',
    group: 'start',
    title: 'Qlockit pickup tokens and order status explained',
    short: 'Pickup tokens & order status',
    description: 'What your Qlockit digital token is, what Scheduled, Preparing, Ready and Completed mean, and what to do if your order is delayed.',
    keywords: ['Qlockit token', 'digital pickup token', 'order status tracking', 'Qlockit order status', 'food order tracking pickup'],
    answer: 'After you pay, Qlockit gives you a unique digital token code and a live status page. Your order moves through four stages: Scheduled, Preparing, Ready and Completed. When it shows Ready, go to the counter and show your token to collect your food. You can follow every stage live, so you only walk up when your food is actually done.',
    sections: [
      {
        h: 'What is a Qlockit token?',
        html: `<p>Your token is a unique code shown on your confirmation and in your Activity Center. The counter uses it to match you to your order, the same way a printed token works at a food court, but on your phone and issued before you arrive.</p>`,
      },
      {
        h: 'What do the order stages mean?',
        html: `<table class="g-table">
<thead><tr><th>Status</th><th>What it means</th><th>What you do</th></tr></thead>
<tbody>
<tr><td><b>Scheduled</b></td><td>Your paid order is booked for your pickup slot.</td><td>Head over in time for your slot.</td></tr>
<tr><td><b>Preparing</b></td><td>The kitchen is cooking your order. Cancellation is no longer possible.</td><td>Keep the status page open.</td></tr>
<tr><td><b>Ready</b></td><td>Your food is ready at the counter.</td><td>Show your token and collect it.</td></tr>
<tr><td><b>Completed</b></td><td>You have collected your order.</td><td>Enjoy your meal.</td></tr>
</tbody></table>`,
      },
      {
        h: 'What if my order is delayed?',
        html: `<p>Check the live preparation updates in your Activity Center or contact the restaurant directly. At peak hours kitchens can take a little longer than usual. If a delay isn't resolved, Qlockit's resolution team can help through the ${site('/help-desk', 'Help Desk')}.</p>`,
      },
      {
        h: 'I paid but did not get a token',
        html: `<p>Refresh your Activity Center first. If the status still doesn't update within a few minutes, any charge that wasn't turned into an order is refunded automatically to your original payment method. Read more in ${guide('cancellation-and-refunds', 'cancellations and refunds')}.</p>`,
      },
    ],
    faqs: [
      { q: 'Where do I find my Qlockit token?', a: 'On the confirmation screen right after payment, and in your Activity Center on qlockit.in.' },
      { q: 'What are the Qlockit order statuses?', a: 'Scheduled, Preparing, Ready and Completed. Collect your food when the status is Ready.' },
      { q: 'Can I cancel once my order is Preparing?', a: 'No. Cancellation is allowed only before the restaurant starts preparing your order.' },
    ],
    related: ['how-to-order-ahead', 'cancellation-and-refunds', 'qlockit-customer-support'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'fees-and-payments',
    group: 'money',
    title: 'Qlockit fees and payment methods: UPI, cards and Qlockit Cash',
    short: 'Fees & payment methods',
    description: 'How much Qlockit costs and how to pay: menu price plus the online payment charge (2% + 18% GST), paid online by UPI or card. Qlockit Cash applies as a discount.',
    keywords: ['Qlockit payment charge', 'Qlockit charges', 'pay with UPI food order', 'no delivery fee food app', 'Qlockit payment methods'],
    answer: 'On Qlockit you pay the restaurant’s menu price plus the online payment charge (2% plus 18% GST on that charge), which is already in the total, and there is no delivery fee. You pay 100% of the order online while ordering, using UPI or a debit or credit card, after any coupon and Qlockit Cash. The exact total is shown before you pay, and nothing more is due at the counter.',
    sections: [
      {
        h: 'What does an order cost?',
        html: `<ul>
<li><b>Menu price</b>: set by the restaurant or stall.</li>
<li><b>Online payment charge</b>: 2% plus 18% GST on that charge, already included in the Total Payable Now.</li>
<li><b>Delivery fee</b>: none. You pick up your order yourself.</li>
<li><b>Coupons</b>: applied before you pay, and you can use Qlockit Cash on the rest.</li>
</ul>`,
      },
      {
        h: 'Which payment methods does Qlockit accept?',
        html: `<p>UPI, debit and credit cards, net banking through the payment gateway, Online payments are handled by verified third-party payment gateways. ${guide('qlockit-cash-and-coupons', 'Qlockit Cash')} rewards are applied as a discount; Qlockit Cash cannot be bought or topped up.</p>`,
      },
      {
        h: 'Why does Qlockit ask me to pay upfront?',
        html: `<p>Paying upfront is what makes zero-wait pickup work. The restaurant only starts cooking for orders that are confirmed and paid, so your food is ready on time and you don't queue at the counter to pay.</p>`,
      },
      {
        h: 'Do restaurants pay to be on Qlockit?',
        html: `<p>Signing up as a vendor is free. The customer pays the online payment charge, which is included in their total at checkout. Restaurants can ${site('/contact', 'contact Qlockit')} for the details of a partnership. See ${guide('list-your-restaurant', 'how to list your restaurant')}.</p>`,
      },
    ],
    faqs: [
      { q: 'Does Qlockit charge a delivery fee?', a: 'No. Qlockit is pickup and dine-in only, so there is no delivery fee.' },
      { q: 'Is there a payment charge?', a: 'Yes, the online payment charge: 2% plus 18% GST on that charge. It is already included in the total you see before you pay, not added as a separate fee.' },
      { q: 'Can I pay cash at the counter?', a: 'No. Qlockit orders are paid 100% online while ordering, by UPI or card. Qlockit Cash rewards can reduce the amount.' },
      { q: 'Is it safe to pay on Qlockit?', a: 'Payments are processed by verified third-party payment gateways, and Qlockit says it does not sell personal data.' },
    ],
    related: ['qlockit-cash-and-coupons', 'cancellation-and-refunds', 'pickup-vs-delivery'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'cancellation-and-refunds',
    group: 'money',
    title: 'Qlockit cancellation and refund policy, explained simply',
    short: 'Cancellations & refunds',
    description: 'When you can cancel a Qlockit order, when you get a full refund, how long refunds take (5–7 working days to bank) and what happens if you don’t pick up.',
    keywords: ['Qlockit refund', 'Qlockit cancel order', 'Qlockit refund policy', 'food order refund time', 'payment deducted but order not placed'],
    answer: 'You can cancel a Qlockit order any time before the restaurant starts preparing it. If the restaurant cancels or cannot fulfil your order, you get a 100% refund. Failed or duplicate payments are reversed automatically. Refunds to UPI, cards or net banking take 5–7 working days. Orders that are not collected within the pickup window are not refunded.',
    sections: [
      {
        h: 'Can I cancel my order?',
        html: `<p>Yes, but only before the order moves to <b>Preparing</b>. Once the kitchen has started cooking, the order can't be cancelled, because the food is perishable.</p>`,
      },
      {
        h: 'When do I get a full refund?',
        html: `<ul>
<li><b>The restaurant cancels</b> (for example, an item is unavailable): 100% refund, started immediately.</li>
<li><b>The restaurant cannot fulfil your order</b>: 100% refund. Money you paid goes back to your original payment method and any Qlockit Cash you used comes back to your account.</li>
<li><b>Payment failed, timed out or was deducted twice</b> and no order ID was created: automatic reversal to your account.</li>
</ul>`,
      },
      {
        h: 'How long do refunds take?',
        html: `<p>Qlockit Cash you used comes back straight away. Approved refunds to your original payment source (UPI, debit or credit card, net banking) take <b>5–7 working days</b>, the standard banking timeline.</p>`,
      },
      {
        h: 'What if I don’t pick up my order?',
        html: `<p>No refund is given for orders that are not collected within the pickup or slot window. If you're running late, contact the outlet or ${guide('qlockit-customer-support', 'Qlockit support')} as early as you can.</p>`,
      },
      {
        h: 'Where can I read the full policy?',
        html: `<p>The official text is on ${site('/refund', 'qlockit.in/refund')}. If this guide and the policy ever differ, the policy on qlockit.in applies.</p>`,
      },
    ],
    faqs: [
      { q: 'Money was deducted but my order was not placed. What do I do?', a: 'Refresh your Activity Center. If no order appears within a few minutes, the charge is reversed automatically to your original payment method, usually within 5–7 business days.' },
      { q: 'How long does a Qlockit refund take?', a: '5–7 working days back to UPI, card or net banking. Any Qlockit Cash you used comes back straight away.' },
      { q: 'Can I cancel after the restaurant starts cooking?', a: 'No. Cancellation is allowed only before the order reaches the Preparing stage.' },
    ],
    related: ['fees-and-payments', 'pickup-token-order-status', 'qlockit-customer-support'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'qlockit-cash-and-coupons',
    group: 'money',
    title: 'Qlockit Cash and My Coupons: how Qlockit rewards work',
    short: 'Qlockit Cash & coupons',
    description: 'Qlockit Cash is a promotional reward from Qlockit, applied as a discount at checkout. Get up to ₹50 when you register, see your rewards, expiry dates and My Coupons.',
    keywords: ['Qlockit Cash', 'Qlockit rewards', 'Qlockit coupons', 'Qlockit offers', 'Qlockit welcome bonus'],
    answer: 'Qlockit Cash is a promotional reward that Qlockit gives you, for example a welcome bonus of up to ₹50 when you register, a referral reward or a festival offer. At checkout you apply a coupon first, then use your Qlockit Cash on the rest. Qlockit Cash cannot be bought, topped up, withdrawn or transferred, and each reward has an expiry date. Coupons are separate and live in My Coupons.',
    sections: [
      {
        h: 'How do I get Qlockit Cash?',
        html: `<ul>
<li><b>Register</b>: Register Now &amp; Get Up to ₹50 in Qlockit Cash!</li>
<li><b>Refer a restaurant</b>: earn up to ₹2,000 in Qlockit Cash for each restaurant you refer that gets onboarded. See ${guide('refer-a-restaurant', 'how referrals work')}.</li>
<li><b>Offers from Qlockit</b>: festival offers, compensation and other rewards from the Qlockit team.</li>
</ul>
<p>When a reward arrives you see a message like “Congratulations! ₹50 Qlockit Cash has been added to your account.” and a NEW badge.</p>`,
      },
      {
        h: 'How do I use it?',
        html: `<p>At checkout, apply your coupon first, then switch on <b>Use Qlockit Cash</b> and choose how much to use. The discount and the amount to pay are worked out for you. Rewards that expire soonest are used first.</p>`,
      },
      {
        h: 'Rules',
        html: `<ul>
<li>Qlockit Cash is a promotional credit. You cannot add money to it, withdraw it or send it to someone else.</li>
<li>Each reward has an expiry date, shown in <b>My Qlockit Cash</b> with your history.</li>
<li>If an order is cancelled, declined or not accepted, the Qlockit Cash you used comes back to you.</li>
<li>Rewards are subject to eligibility. Some rewards can be used at one restaurant only.</li>
</ul>`,
      },
      {
        h: 'What is My Coupons?',
        html: `<p>Coupons are separate from Qlockit Cash. My Coupons shows your available, used and expired coupons with the code, discount, minimum order and expiry date. You can use a coupon and Qlockit Cash on the same order.</p>`,
      },
    ],
    faqs: [
      { q: 'What is Qlockit Cash?', a: 'A promotional reward from Qlockit that is applied as a discount at checkout. Register Now & Get Up to ₹50 in Qlockit Cash!' },
      { q: 'Can I add money to Qlockit Cash or withdraw it?', a: 'No. Qlockit Cash can only be given by Qlockit. It cannot be bought, topped up, withdrawn or transferred.' },
      { q: 'Does Qlockit Cash expire?', a: 'Yes. Each reward has an expiry date, shown in My Qlockit Cash.' },
      { q: 'Can I combine a coupon with Qlockit Cash?', a: 'Yes. Apply the coupon first, then use Qlockit Cash on the rest.' },
    ],
    related: ['refer-a-restaurant', 'fees-and-payments', 'cancellation-and-refunds'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'refer-a-restaurant',
    group: 'money',
    title: 'Refer a restaurant to Qlockit and earn up to ₹2,000',
    short: 'Refer a restaurant & earn ₹2,000',
    description: 'Refer your favourite restaurant, café or cloud kitchen to Qlockit. Once it is onboarded you earn up to ₹2,000 in Qlockit Cash. Here is how it works.',
    keywords: ['Qlockit refer and earn', 'refer a restaurant earn money', 'Qlockit referral', 'earn ₹2000 referral'],
    answer: 'With Qlockit’s Refer a Restaurant programme you earn up to ₹2,000 for each restaurant, café or cloud kitchen you refer that joins Qlockit. Submit the restaurant’s name, phone number and area on qlockit.in/refer-restaurant. Qlockit’s team contacts the owner, you track the status live, and the reward is credited as Qlockit Cash once the restaurant is onboarded.',
    steps: [
      { name: 'Submit the restaurant', text: 'Go to qlockit.in/refer-restaurant and enter your name and phone number, plus the restaurant name, its phone number and its location. The owner or manager name and a note are optional.' },
      { name: 'Qlockit contacts them', text: 'Qlockit’s onboarding team connects with the owner.' },
      { name: 'Track the status live', text: 'Your referrals are tracked under your phone number, and you can see each restaurant’s onboarding status.' },
      { name: 'Get up to ₹2,000', text: 'When the restaurant is onboarded, your reward of up to ₹2,000 is credited as Qlockit Cash.' },
    ],
    sections: [
      {
        h: 'Which places can I refer?',
        html: `<p>Any local restaurant, café or cloud kitchen you love, including food stalls and food-court counters that get long queues. Places that would benefit most are busy at fixed times, such as lunch near offices or evenings near colleges.</p>`,
      },
      {
        h: 'Tips for a successful referral',
        html: `<ul>
<li>Give the restaurant's correct phone number and exact area.</li>
<li>Add the owner's or manager's name if you know it.</li>
<li>Tell the owner you've referred them, so they expect the call.</li>
</ul>
<p>${site('/refer-restaurant', 'Refer a restaurant now →')}</p>`,
      },
    ],
    faqs: [
      { q: 'How much can I earn by referring a restaurant to Qlockit?', a: 'Up to ₹2,000 per restaurant that is onboarded, credited as Qlockit Cash.' },
      { q: 'When do I get the referral reward?', a: 'After Qlockit’s team contacts the restaurant and it is onboarded. You can track the status live on the referral page.' },
      { q: 'What details do I need to refer a restaurant?', a: 'Your name and phone number, the restaurant name, the restaurant phone number and its location. The owner name and a note are optional.' },
    ],
    related: ['qlockit-cash-and-coupons', 'list-your-restaurant', 'what-is-qlockit'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'list-your-restaurant',
    group: 'business',
    title: 'How to list your restaurant, café or food stall on Qlockit',
    short: 'List your restaurant on Qlockit',
    description: 'Get your restaurant, café, food court counter or food stall on Qlockit: free sign-up, prepaid pickup orders, no delivery riders. Step-by-step onboarding guide.',
    keywords: ['list my restaurant online', 'food stall online ordering system', 'restaurant pre-order system India', 'Qlockit vendor registration', 'become a Qlockit vendor', 'queue management for restaurants'],
    answer: 'To list your restaurant, café or food stall on Qlockit, create a free vendor account at qlockit.in/auth/register?vendor=true with your name, email, mobile number, outlet name, average preparation time and business address. Then add your menu, prices, photos and timings (Qlockit’s team can help) and start accepting prepaid pickup orders from your phone or tablet. No delivery riders are needed.',
    steps: [
      { name: 'Create your vendor account', text: 'Open qlockit.in/auth/register?vendor=true and fill in your full name, email, 10-digit mobile number, outlet name, average preparation time in minutes, business address and GST details if you have them.' },
      { name: 'Set up your menu', text: 'Add your dishes, prices, photos, preparation times and opening hours. Qlockit’s team can help you set it up.' },
      { name: 'Accept and prepare orders', text: 'New prepaid orders arrive with an alert and a pickup time. Accept, prepare and mark them Ready in a tap.' },
      { name: 'Hand over with the token', text: 'Customers show their digital token at your counter and collect their order.' },
    ],
    sections: [
      {
        h: 'Why should my restaurant use Qlockit?',
        html: `<ul>
<li><b>Paid before you cook</b>: every order is prepaid online, so there are no no-shows and no cash handling for those orders.</li>
<li><b>A calmer counter</b>: orders come with a pickup time, so you can spread the rush.</li>
<li><b>Get discovered</b>: your outlet gets its own page with menu, photos, timings and directions.</li>
<li><b>No delivery setup</b>: no riders and no travel packaging.</li>
<li><b>Win regulars</b>: run offers and coupons that bring customers back.</li>
</ul>`,
      },
      {
        h: 'What do I need to get started?',
        html: `<p>A smartphone, tablet or counter computer with internet, your menu and your opening hours. The vendor dashboard shows new orders instantly, upcoming orders by pickup time, and lets you update your menu, prices and stock at any time.</p>`,
      },
      {
        h: 'How much does it cost?',
        html: `<p>Signing up is free. Customers pay the online payment charge, which is included in their total at checkout. For partnership details, call ${facts.phone} or email ${facts.email}.</p>`,
      },
      {
        h: 'Which businesses is Qlockit made for?',
        html: `<p>Quick-service outlets with peak-hour queues: food stalls, food-court counters, cafés, bakeries, campus canteens, tech-park counters, juice and chaat stalls, and restaurants that do a lot of takeaway. Read more on the ${'<a href="../../partners.html">Qlockit for restaurants</a>'} page.</p>`,
      },
    ],
    faqs: [
      { q: 'Is it free to list my restaurant on Qlockit?', a: 'Yes, signing up as a vendor is free. Contact Qlockit for partnership details.' },
      { q: 'Do I need delivery riders to use Qlockit?', a: 'No. Qlockit is pickup and dine-in only. Customers collect orders at your counter with a digital token.' },
      { q: 'How do customers pay my restaurant on Qlockit?', a: 'Online, before they arrive, by UPI or card. Every order is prepaid.' },
      { q: 'Where do I log in as a vendor?', a: 'At qlockit.in/vendor/login, or from the Log in page on qlockit.in.' },
    ],
    related: ['what-is-qlockit', 'skip-queues-food-courts-campuses-tech-parks', 'fees-and-payments'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'pickup-vs-delivery',
    group: 'start',
    title: 'Order-ahead pickup vs food delivery: which is better?',
    short: 'Pickup vs delivery',
    description: 'Order-ahead pickup vs home delivery compared: cost, freshness, waiting time and when each makes sense. Why pickup with Qlockit has no delivery fee.',
    keywords: ['pickup vs delivery', 'takeaway vs delivery', 'order ahead pickup', 'no delivery fee', 'cheaper than food delivery', 'click and collect food'],
    answer: 'Order-ahead pickup is usually cheaper and fresher than delivery: there is no delivery fee and your food goes straight from the kitchen to you. Delivery is better when you can’t leave home. Ordering ahead with Qlockit gives you pickup without the queue: you pay online, the food is cooked for your time slot, and you collect it with a token.',
    sections: [
      {
        h: 'Side-by-side comparison',
        html: `<table class="g-table">
<thead><tr><th></th><th>Order-ahead pickup (Qlockit)</th><th>Walk-in takeaway</th><th>Home delivery</th></tr></thead>
<tbody>
<tr><td><b>Delivery fee</b></td><td>None</td><td>None</td><td>Usually charged</td></tr>
<tr><td><b>Waiting in line</b></td><td>No: order, pay and track on your phone</td><td>Queue to order, then wait</td><td>No queue, but wait for the rider</td></tr>
<tr><td><b>Freshness</b></td><td>Collected as soon as it's ready</td><td>Fresh</td><td>Depends on travel time</td></tr>
<tr><td><b>Timing</b></td><td>You choose the pickup slot</td><td>When you get there</td><td>Depends on rider availability</td></tr>
<tr><td><b>Best for</b></td><td>Busy places, short breaks, on the way home</td><td>Quiet outlets</td><td>Staying in</td></tr>
</tbody></table>`,
      },
      {
        h: 'When is pickup the better choice?',
        html: `<ul>
<li>The outlet is on your way, near your office, college or home.</li>
<li>It's peak time and the counter has a long queue.</li>
<li>You want your food hot and fresh, not after a ride.</li>
<li>You want to avoid delivery charges.</li>
</ul>`,
      },
      {
        h: 'How do I try order-ahead pickup?',
        html: `<p>Follow ${guide('how-to-order-ahead', 'our step-by-step guide')}, or go straight to the ${site('/menu/food', 'restaurants on Qlockit')}.</p>`,
      },
    ],
    faqs: [
      { q: 'Is pickup cheaper than delivery?', a: 'Usually yes, because there is no delivery fee. On Qlockit you pay the menu price plus the online payment charge (2% plus 18% GST on that charge), which is already in the total you see.' },
      { q: 'What is order-ahead pickup?', a: 'You order and pay online before you arrive, the restaurant prepares your food for your chosen time, and you collect it at the counter without queuing.' },
    ],
    related: ['what-is-qlockit', 'how-to-order-ahead', 'fees-and-payments'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'skip-queues-food-courts-campuses-tech-parks',
    group: 'local',
    title: 'How to skip lunch queues at food courts, campuses and tech parks',
    short: 'Skip queues at food courts, campuses & tech parks',
    description: 'Long lines at the food court, college canteen or tech-park counter? How ordering ahead lets you skip the queue, and how outlets handle peak-hour rush.',
    keywords: ['skip queue food court', 'canteen pre order app', 'tech park food pre order', 'college canteen queue', 'lunch break queue', 'food court app Hyderabad'],
    answer: 'To skip queues at food courts, college canteens and tech-park counters, order ahead: place and pay for your order on Qlockit before you walk over, choose a pickup time, and collect it with your digital token when it shows Ready. You skip both the line to order and the wait for your food, which matters most when your break is short.',
    sections: [
      {
        h: 'Why are food-court and canteen queues so long?',
        html: `<p>Everyone arrives in the same short window: the lunch hour at an office, the gap between classes, the evening rush at a food court. Each customer queues once to order and pay, then waits again while the food is made. Ordering ahead moves both steps to your phone.</p>`,
      },
      {
        h: 'For office and tech-park teams',
        html: `<p>Order from your desk before you leave, pick a slot, and walk up when the status says Ready. Keep an eye on My Qlockit Cash for rewards to use on busy days.</p>`,
      },
      {
        h: 'For students',
        html: `<p>Order between classes and collect on the way. Prices are the outlet's own, and there's no delivery fee.</p>`,
      },
      {
        h: 'For food court and canteen operators',
        html: `<p>Prepaid orders with pickup times let you plan the rush instead of reacting to it. ${guide('list-your-restaurant', 'List your outlet on Qlockit')}, or ${guide('refer-a-restaurant', 'refer a canteen you know')}.</p>`,
      },
    ],
    faqs: [
      { q: 'Can I pre-order food at a food court?', a: 'Yes, at food-court counters that are on Qlockit. Order and pay online, choose a pickup time, then collect with your digital token.' },
      { q: 'My office canteen isn’t on Qlockit. What can I do?', a: 'Refer it on qlockit.in/refer-restaurant. If it is onboarded, you can earn up to ₹2,000 in Qlockit Cash.' },
    ],
    related: ['how-to-order-ahead', 'order-ahead-chanda-nagar-hyderabad', 'list-your-restaurant'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'order-ahead-chanda-nagar-hyderabad',
    group: 'local',
    title: 'Order ahead in Chanda Nagar, Hyderabad: Flavoria at Taste Buds Food Court',
    short: 'Order ahead in Chanda Nagar, Hyderabad',
    description: 'Skip the queue at Taste Buds Food Court, Chanda Nagar. Order pani puri, chaat, vada pav, pav bhaji, pizza, juices and more from Flavoria Chandanagar on Qlockit.',
    keywords: ['Chanda Nagar food court', 'Taste Buds Food Court Chanda Nagar', 'Flavoria Chandanagar', 'pani puri Chanda Nagar', 'order food pickup Hyderabad', 'street food Chandanagar'],
    stall: /flavoria/i, // adds FoodEstablishment structured data and a menu summary from data/partners.json
    answer: 'You can order ahead from Flavoria Chandanagar at Taste Buds Food Court, Ameenpur Road, Chanda Nagar, Hyderabad on Qlockit. Choose from chaat, pani puri, vada pav, pav bhaji, pizza, sandwiches, juices, shakes and more, pay online, and collect with your token when your order is ready. Dishes start from ₹10 and most are ready in about 15 minutes.',
    sections: [
      {
        h: 'Where is Flavoria Chandanagar?',
        html: `<p>Inside <b>Taste Buds Food Court</b>, Ameenpur Rd, beside Maisamma Temple, opposite Rajender Reddy Nagar Colony Road, Padmaja Nagar, Chanda Nagar, Hyderabad, Telangana 502032. Use the directions link on its Qlockit page to navigate there.</p>`,
      },
      {
        h: 'What can I order?',
        html: `{{STALL_MENU}}`,
      },
      {
        h: 'How do I order ahead from Flavoria?',
        html: `<ol>
<li>Open ${'{{STALL_LINK}}'} on Qlockit.</li>
<li>Add dishes and choose your pickup time.</li>
<li>Pay with UPI or card, and use your Qlockit Cash rewards.</li>
<li>Show your token at the counter when your order is Ready.</li>
</ol>
<p>Check the stall's page for today's opening status before you go.</p>`,
      },
    ],
    faqs: [
      { q: 'Can I pre-order at Taste Buds Food Court in Chanda Nagar?', a: 'Yes. Flavoria Chandanagar at Taste Buds Food Court takes order-ahead pickup orders on Qlockit.' },
      { q: 'How long does Flavoria take to prepare food?', a: 'Dishes at Flavoria Chandanagar show a preparation time of about 15 minutes on Qlockit.' },
      { q: 'What is the cheapest item at Flavoria Chandanagar?', a: 'Dishes start from ₹10 on Qlockit. Prices are set by the stall and shown on its menu.' },
    ],
    related: ['how-to-order-ahead', 'skip-queues-food-courts-campuses-tech-parks', 'refer-a-restaurant'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'order-ahead-madhapur-hyderabad',
    group: 'local',
    title: 'Order ahead in Madhapur, Hyderabad: Tokyo & Fusion tacos, dumplings and boba',
    short: 'Order ahead in Madhapur, Hyderabad',
    description: 'Order tacos, kungfu dumplings, rice bowls, fried rice, boba drinks and Dora cakes from Tokyo & Fusion in Kavuri Hills, Madhapur on Qlockit. Skip the queue.',
    keywords: ['Tokyo & Fusion Madhapur', 'Tokyo and Fusion Hyderabad', 'tacos Madhapur', 'dumplings Madhapur', 'boba Kavuri Hills', 'order food pickup Madhapur', 'food near Hitech City pickup'],
    stall: /tokyo/i,
    answer: 'You can order ahead from Tokyo & Fusion in Kavuri Hills, Madhapur, Hyderabad on Qlockit. The menu has tacos, kungfu dumplings, rice bowls, fried rice, boba drinks and Dora cakes, with dishes from ₹110 and a preparation time of about 15 minutes. Pay online, choose your pickup time and collect with your token, without waiting in line.',
    sections: [
      {
        h: 'Where is Tokyo & Fusion?',
        html: `<p>In <b>Kavuri Hills, Madhapur</b>, Hyderabad, Telangana (Guttala Begumpet, Google plus code C9VV+RFX). Use the directions link on its Qlockit page to get there. It is a handy pickup stop for people working around Madhapur and Hitech City.</p>`,
      },
      {
        h: 'What can I order?',
        html: `{{STALL_MENU}}`,
      },
      {
        h: 'How do I order ahead from Tokyo & Fusion?',
        html: `<ol>
<li>Open {{STALL_LINK}} on Qlockit.</li>
<li>Add dishes and choose your pickup time.</li>
<li>Pay with UPI or card, and use your Qlockit Cash rewards.</li>
<li>Show your token at the counter when your order is Ready.</li>
</ol>
<p>Check the stall's page for today's opening status before you go.</p>`,
      },
    ],
    faqs: [
      { q: 'What does Tokyo & Fusion serve?', a: 'Tacos, kungfu dumplings, rice bowls, fried rice, boba drinks and Dora cakes, in veg and chicken options.' },
      { q: 'How long does Tokyo & Fusion take to prepare food?', a: 'Dishes at Tokyo & Fusion show a preparation time of about 15 minutes on Qlockit.' },
      { q: 'Can I pre-order from Tokyo & Fusion in Madhapur?', a: 'Yes. Order and pay on Qlockit, choose a pickup time, and collect with your digital token.' },
    ],
    related: ['order-ahead-chanda-nagar-hyderabad', 'skip-queues-food-courts-campuses-tech-parks', 'how-to-order-ahead'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'how-to-sign-up-and-log-in',
    group: 'start',
    title: 'Qlockit login and sign up: how to create your account',
    short: 'Log in & sign up',
    description: 'How to sign up and log in to Qlockit with a username and password or your mobile number and a WhatsApp code, plus vendor login and sign-up.',
    keywords: ['Qlockit login', 'Qlockit sign up', 'Qlockit account', 'Qlockit username password', 'Qlockit vendor login', 'Qlockit WhatsApp OTP'],
    answer: 'To log in to Qlockit, go to qlockit.in/login-selection and choose customer or vendor. Customers can sign in with a username and password, or with their name and 10-digit mobile number and a 6-digit code sent on WhatsApp. New customers: Register Now & Get Up to ₹50 in Qlockit Cash! Vendors log in at qlockit.in/vendor/login; not registered yet? Create an account from there.',
    sections: [
      {
        h: 'Customer sign up and log in',
        html: `<ol>
<li>Open ${site('/login-selection', 'qlockit.in/login-selection')} and choose to sign in as a customer.</li>
<li><b>Username and password</b>: enter your username and password. New? Tap <b>Create account</b>, pick a username and a password.</li>
<li><b>Or mobile number</b>: enter your name and 10-digit mobile number, then the 6-digit code Qlockit sends you on WhatsApp.</li>
</ol>
<p>New customers: Register Now &amp; Get Up to ₹50 in Qlockit Cash! See ${guide('qlockit-cash-and-coupons', 'how Qlockit Cash works')}.</p>`,
      },
      {
        h: 'Vendor log in',
        html: `<p>Restaurant and stall owners log in at the ${site('/vendor/login', 'Vendor Portal Login')} with their merchant email or mobile number and password. Not registered? Tap <b>Register your store here</b> to create a vendor account. ${guide('list-your-restaurant', 'How listing works')}.</p>`,
      },
      {
        h: 'The code didn’t arrive',
        html: `<ul>
<li>Check that the number is correct and has WhatsApp.</li>
<li>Check your internet connection and wait a minute before asking for a new code.</li>
<li>Still stuck? ${guide('qlockit-customer-support', 'Contact Qlockit support')}.</li>
</ul>`,
      },
      {
        h: 'What data does Qlockit keep?',
        html: `<p>Your name (to identify you at pickup), your phone number (for sign-in) and your orders (for order IDs and history). Your contact details are shared only with the vendor you order from, and Qlockit says it does not sell personal data. You can ask for your account to be deleted. Read the ${site('/privacy', 'privacy policy')}.</p>`,
      },
    ],
    faqs: [
      { q: 'How do I log in to Qlockit?', a: 'Go to qlockit.in/login-selection and sign in with your username and password, or with your mobile number and the 6-digit code sent to you on WhatsApp.' },
      { q: 'Can I log in with a username and password?', a: 'Yes. Customers can create an account with a username and password, or use a one-time code sent on WhatsApp.' },
      { q: 'How do I delete my Qlockit account?', a: 'Request deletion from the customer centre or by opening a support ticket on the Qlockit Help Desk.' },
    ],
    related: ['how-to-order-ahead', 'qlockit-customer-support', 'list-your-restaurant'],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: 'qlockit-customer-support',
    group: 'start',
    title: 'Qlockit customer care number, email and help desk',
    short: 'Customer care & support',
    description: 'Contact Qlockit: customer care +91 63643 99738 (9 AM–11 PM, all week), email qlockitsupport@gmail.com, WhatsApp, live chat and the Help Desk for order issues.',
    keywords: ['Qlockit customer care number', 'Qlockit contact', 'Qlockit support', 'Qlockit help desk', 'Qlockit email', 'Qlockit phone number'],
    answer: 'Qlockit customer care: call +91 63643 99738, Monday to Sunday from 9:00 AM to 11:00 PM IST, or email qlockitsupport@gmail.com (average reply in under 2 hours). For order problems, sign in to the Help Desk at qlockit.in/help-desk to raise and track a ticket, or use the live chat and WhatsApp support there.',
    sections: [
      {
        h: 'All the ways to reach Qlockit',
        html: `<table class="g-table">
<thead><tr><th>Channel</th><th>Details</th><th>Best for</th></tr></thead>
<tbody>
<tr><td><b>Phone</b></td><td><a href="tel:${facts.phoneTel}">${facts.phone}</a><br>${facts.phoneHours}</td><td>Active orders, urgent delays</td></tr>
<tr><td><b>Email</b></td><td><a href="mailto:${facts.email}">${facts.email}</a><br>Average reply under 2 hours</td><td>Vendor onboarding, partnerships, feedback</td></tr>
<tr><td><b>Help Desk</b></td><td>${site('/help-desk', 'qlockit.in/help-desk')}</td><td>Complaints and tickets for your orders</td></tr>
<tr><td><b>Live chat &amp; WhatsApp</b></td><td>From the Help Desk on qlockit.in</td><td>Quick questions</td></tr>
<tr><td><b>Report an issue</b></td><td>${site('/report-issue', 'qlockit.in/report-issue')}</td><td>Problems with the website or app</td></tr>
</tbody></table>`,
      },
      {
        h: 'Before you contact support',
        html: `<p>Many answers are in our guides: ${guide('cancellation-and-refunds', 'refunds')}, ${guide('pickup-token-order-status', 'order status and delays')}, and ${guide('how-to-sign-up-and-log-in', 'login codes')}. Keep your order token or order ID ready when you call.</p>`,
      },
      {
        h: 'Official Qlockit social accounts',
        html: `<p><a href="https://www.instagram.com/qlockit.in/" rel="noopener">Instagram @qlockit.in</a> · <a href="https://www.facebook.com/share/1ceXVrFZ97/" rel="noopener">Facebook</a></p>`,
      },
    ],
    faqs: [
      { q: 'What is the Qlockit customer care number?', a: '+91 63643 99738, available Monday to Sunday from 9:00 AM to 11:00 PM IST.' },
      { q: 'What is Qlockit’s support email?', a: 'qlockitsupport@gmail.com. The average response time is under 2 hours.' },
      { q: 'How do I raise a complaint about an order?', a: 'Sign in to the Help Desk at qlockit.in/help-desk with your mobile number and raise a ticket. You can track its status there.' },
    ],
    related: ['cancellation-and-refunds', 'pickup-token-order-status', 'how-to-sign-up-and-log-in'],
  },
];
