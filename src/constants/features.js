// Οι λογαριασμοί λειτουργούν μόνο όταν είναι ρυθμισμένο το Supabase (.env)
export const accountEnabled = Boolean(import.meta.env.VITE_SUPABASE_URL);

// Τα email στέλνονται πλέον από τη βάση (function send-email, Gmail).
// Αν χρειαστεί επιστροφή στο EmailJS όσο ελέγχουμε τη νέα λύση: true και νέο build.
// Μόλις επιβεβαιωθεί ότι όλα έρχονται σωστά, φεύγει τελείως μαζί με το πακέτο @emailjs/browser.
export const USE_EMAILJS = false;
