// Bu değerler GİZLİ DEĞİLDİR, tarayıcıda görünmeleri normaldir.
// Gerçek güvenlik Supabase RLS politikalarından ve edge function'ların
// yaptığı sunucu taraflı kontrollerden gelir (service_role key ve
// GEMINI_API_KEY gibi gerçek sırlar sadece backend/ klasöründe, hiçbir
// zaman buraya yazılmaz).

export const SUPABASE_URL = "https://PROJE_REF.supabase.co";
export const SUPABASE_ANON_KEY = "PROJENİN_ANON_KEY_DEĞERİ";

// Supabase edge function'larının temel adresi. PROJE_REF kısmını
// kendi proje referansınla değiştir (Supabase URL'indeki ile aynı).
export const FUNCTIONS_URL = "https://PROJE_REF.functions.supabase.co";
