# Qlockit

**Order ahead. Skip the wait.** Pre-order food from restaurants near you and pick it up with zero waiting.

This repository has two separate projects:

| Folder | What it is | Tech |
| --- | --- | --- |
| [`website/`](website/) | Landing pages for customers and restaurant partners, showing the live partner stalls from qlockit.in | Plain HTML, CSS and JavaScript. No build step. |
| [`mobile/`](mobile/) | The Qlockit app for Android, iOS and web (customer ordering + vendor dashboard) | Expo / React Native, Expo Router, Supabase, Razorpay |

## Website

```bash
cd website
python3 -m http.server 8080   # then open http://localhost:8080
```

See [`website/README.md`](website/README.md) for deploying it.

## Mobile app

```bash
cd mobile
npm install
npx expo start
```

Backend setup (Supabase, Razorpay, push notifications, Cloudflare): [`mobile/BACKEND_SETUP.md`](mobile/BACKEND_SETUP.md).
Rules for AI coding agents working on the app: [`mobile/AGENTS.md`](mobile/AGENTS.md).
