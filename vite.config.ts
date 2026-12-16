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
        "logo-img/logotipo.png",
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
        icons: [
          {
            src: "logo-img/jogador-de-basquete-128.png",
            sizes: "128x128",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "logo-img/jogador-de-basquete-256.png",
            sizes: "256x256",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "logo-img/jogador-de-basquete-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          // Entrada "maskable": o Android usa quando quer recortar o ícone numa forma
          // (círculo, squircle). O ideal futuro é um ícone com zona de segurança própria;
          // por ora reusamos o 512 para não deixar a instalação sem opção maskable.
          {
            src: "logo-img/jogador-de-basquete-512.png",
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
