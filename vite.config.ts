import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    // VitePWA: transforma o app num PWA instalável.
    // - registerType "autoUpdate": o service worker atualiza sozinho quando há nova versão
    //   (o usuário não precisa limpar cache; o conteúdo novo entra na próxima visita).
    // - injectRegister "auto": o plugin injeta o registro do service worker no bundle,
    //   então não precisamos registrar nada manualmente no código React.
    // - manifest: metadados que o navegador usa ao instalar o app na tela inicial.
    //   Cores no tema escuro (padrão do app): fundo slate (#101219) e marca esmeralda.
    // - workbox.globPatterns: faz precache da "casca" do app (JS/CSS/HTML/ícones) para
    //   carregamento rápido e abertura offline da interface. Os DADOS continuam vindo do
    //   Supabase em tempo real — sem internet, a casca abre mas as listas não carregam.
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: [
        "logo-img/favicon.ico",
        "logo-img/icon.svg",
      ],
      manifest: {
        name: "Vai Rolar? – Basquete de rua",
        short_name: "Vai Rolar?",
        description:
          "Crie, descubra e participe de jogos de basquete de rua perto de você.",
        lang: "pt-BR",
        dir: "ltr",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#101219",
        theme_color: "#101219",
        // Ícones da marca (bola esmeralda em tile escuro), gerados a partir de
        // public/logo-img/icon.svg. O 512 é full-bleed com a bola na zona de
        // segurança, então serve também como "maskable" (Android recorta em
        // círculo/squircle sem cortar a bola).
        icons: [
          {
            src: "logo-img/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "logo-img/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "logo-img/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
      },
      // Mantém o service worker desligado no `npm run dev` para não atrapalhar o
      // desenvolvimento (HMR). Ele é gerado apenas no build de produção.
      devOptions: {
        enabled: false,
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
