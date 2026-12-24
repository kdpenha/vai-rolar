import type { CapacitorConfig } from '@capacitor/cli';

/*
 * Configuração do Capacitor — empacota o app React/Vite num app nativo
 * (Android primeiro) reaproveitando o mesmo código do PWA web.
 *
 * Por que Capacitor: destrava o compartilhamento de VÍDEO no Instagram Stories
 * via "Modelo 2" (o Instagram compõe as camadas — background + sticker PNG),
 * sem re-encodar o vídeo (qualidade preservada). Isso só é possível em app
 * nativo; no PWA web o vídeo fica no "Caminho C" (ver funcionalidades.md).
 *
 * - appId: identificador do pacote Android (reverse-DNS). Fixo após a 1ª build.
 * - webDir: a saída do `vite build` (o Capacitor empacota esse conteúdo).
 * - O PWA web atual NÃO muda — este arquivo só é usado pelo build nativo
 *   (`npx cap sync`), que não interfere no `npm run dev`/`npm run build` do site.
 */
const config: CapacitorConfig = {
  appId: 'app.vairolar',
  appName: 'Vai Rolar?',
  webDir: 'dist',
};

export default config;
