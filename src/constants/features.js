// Οι λογαριασμοί λειτουργούν μόνο όταν είναι ρυθμισμένο το Supabase (.env)
export const accountEnabled = Boolean(import.meta.env.VITE_SUPABASE_URL);

