// Primal Human Fitness PT: settings.
// Fill in SUPABASE_URL and SUPABASE_KEY (the publishable key, which is meant to be public) once the
// Supabase project exists. Until then the site runs in demo mode: no real accounts, and everything
// typed is kept in that browser only. The database rules in supabase/001_schema.sql decide what the
// public and each signed-in person can read and write.
export const SUPABASE_URL = '';
export const SUPABASE_KEY = '';

export const SITE_URL = 'https://gerardqueen.github.io/primal-human-fitness/';
export const APP_URL = SITE_URL + 'app.html';

// Demo mode: no database set above, or ?demo on the address.
export const DEMO = !SUPABASE_URL || new URLSearchParams(location.search).has('demo');

// App mode: inside the phone app, or ?app on the members page, shows the athlete view with a bottom
// tab bar. Programme writing and the library stay on the website.
export const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export const APP = NATIVE || new URLSearchParams(location.search).has('app');
