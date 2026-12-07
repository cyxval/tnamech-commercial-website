/* Public storefront configuration.
   Supabase URL + publishable key belong in the browser.
   NEVER put a service-role / secret key here. */
window.TNAMECH_CONFIG = {
  whatsappNumber: "",
  instagramUrl: "https://www.instagram.com/tnamech/",
  averoInstagramUrl: "https://www.instagram.com/tnamech?cnvx=MWhsb3NjdGNnODVpcg==",
  defaultLanguage: "hy",
  previewMode: false,
  backend: {
    provider: "supabase",
    url: "https://dgnwvdiyleorebwnjeqf.supabase.co",
    publishableKey: "sb_publishable_zbnjMvy7uW7755uyXxA0bQ_ULOUDUHG",
    storageBucket: "product-media",
    orderFunction: "submit-order"
  }
};
