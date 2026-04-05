import tailwindcss from "@tailwindcss/vite"

export default defineNuxtConfig({
  modules: ["@nuxt/fonts", "@nuxt/icon", "@nuxtjs/color-mode", "@nuxtjs/seo", "@pinia/nuxt", "nuxt-auth-utils"],
  runtimeConfig: {
    public: {
      baseURL: process.env.NUXT_PUBLIC_BASE_URL,
    },
    session: {
      maxAge: 60 * 60 * 24 * 7, // 7 days
      cookie: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" },
    },
  },
  routeRules: {
    "/**": {
      headers: {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      },
    },
  },
  devServer: { host: "0.0.0.0" },
  vite: {
    server: {
      allowedHosts: [new URL(process.env.NUXT_PUBLIC_BASE_URL!).hostname],
      ws: {
        protocol: "wss",
        host: new URL(process.env.NUXT_PUBLIC_BASE_URL!).hostname,
        port: Number(new URL(process.env.NUXT_PUBLIC_BASE_URL!).port),
      },
    },
    plugins: [tailwindcss() as any],
  },
  css: ["~/assets/styles.css"],
  colorMode: {
    classSuffix: "",
    preference: "system",
    fallback: "light",
    storageKey: "nuxt-color-mode",
  },
  fonts: {
    processCSSVariables: true,
    families: [
      { name: "Inter", provider: "google", weights: ["300 800"] },
      { name: "JetBrains Mono", provider: "google", weights: [400] },
    ],
  },
  icon: {
    mode: "svg",
    serverBundle: { collections: ["ph", "simple-icons"] },
    clientBundle: { scan: true },
  },
  ogImage: {
    enabled: false,
  },
  site: {
    url: process.env.NUXT_PUBLIC_BASE_URL,
    name: "TuneLens",
  },
})
