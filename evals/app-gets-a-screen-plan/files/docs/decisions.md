# Decisions

## 2026-11-28: stack (owner)

Flutter for both apps: Android for customers, Windows for the counter PC. Supabase (Postgres with row-level security, realtime) as the backend. See `docs/adr/0001-stack.md`.

## 2026-11-28: sign-in (owner)

Customers sign in with their phone number and an SMS code; staff sign in with an email and a password.

## Declined

- A website instead of an Android app: customers already live in WhatsApp on Android, and the owner wants an app icon on their phones.
