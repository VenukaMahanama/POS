/* POS · config.js — the ONLY place you set your server addresses. */
const GOOGLE_URL = "https://script.google.com/macros/s/AKfycbwC4fMhc-NTsI6RN4nNZpEHgED7RSMS9PoVIOwwyxG3Tw5Ehuszp05HoTsjqicKsfc5MA/exec";
const SUPABASE_URL = "https://ntgzyrotctfcotaevtac.supabase.co/functions/v1/pos";
/* Which backend this browser uses. The shop default is Google Sheets until the switch.
   Test the new database in ONE browser by opening the POS with ?backend=supabase  (back: ?backend=google). */
const DEFAULT_BACKEND = "google";
const BACKEND = (function () {
  try {
    const q = new URLSearchParams(location.search).get('backend');
    if (q === 'supabase' || q === 'google') { localStorage.setItem('pos_backend', q); sessionStorage.removeItem('tok'); sessionStorage.removeItem('usr') }
    return localStorage.getItem('pos_backend') || DEFAULT_BACKEND;
  } catch (e) { return DEFAULT_BACKEND }
})();
const GOOGLE_SCRIPT_URL = BACKEND === 'supabase' ? SUPABASE_URL : GOOGLE_URL;
