/* Public storefront configuration.
   Supabase URL + publishable/anon key are designed for browser use only when
   Row Level Security is enabled. NEVER paste a service_role / secret key here. */
window.TNAMECH_CONFIG = {
  whatsappNumber: "",
  instagramUrl: "https://www.instagram.com/tnamech/",
  averoInstagramUrl: "https://www.instagram.com/tnamech?cnvx=MWhsb3NjdGNnODVpcg==",
  defaultLanguage: "hy",
  previewMode: false,
  backend: {
    provider: "supabase",
    url: "",             // Supabase Project URL: https://YOUR-PROJECT.supabase.co
    publishableKey: "",  // Publishable key (or legacy anon key); safe for browser with RLS
    storageBucket: "product-media",
    orderFunction: "submit-order"
  }
};
