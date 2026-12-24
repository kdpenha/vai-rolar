import { registerPlugin } from '@capacitor/core';
import { isAndroidNativo } from '@/lib/platform';

/*
 * Ponte para o compartilhamento "share-to-stories" do Instagram (Modelo 2).
 *
 * No Android nativo (Capacitor), o Instagram COMPÕE as camadas: recebe a mídia
 * original (foto/vídeo, via content:// URI) como BACKGROUND e o template como
 * STICKER (PNG transparente, o `interactive_asset_uri`), ambos com
 * FLAG_GRANT_READ_URI_PERMISSION. O vídeo NÃO é re-encodado → qualidade intacta.
 *
 * A implementação nativa (Java) deste plugin vive no projeto Android gerado por
 * `npx cap add android` — ver o código de referência em
 * `helpful/native/ShareToStoriesPlugin.java` e o passo a passo em
 * `helpful/capacitor-setup.md`. Aqui fica só a INTERFACE TS + o registro.
 */

export interface ShareToStoriesOptions {
  // Mídia de fundo (foto/vídeo) em base64 (sem o prefixo data:).
  backgroundBase64: string;
  // MIME da mídia de fundo (ex.: 'image/jpeg', 'video/mp4').
  backgroundMime: string;
  // Sticker (template) PNG transparente em base64 (sem o prefixo data:).
  stickerBase64: string;
  // Facebook App ID (atribuição do share-to-stories). Grátis no Meta for Developers.
  appId: string;
}

export interface ShareToStoriesPlugin {
  // Resolve quando o Instagram abre; rejeita se não estiver instalado/falhar.
  shareToInstagramStories(options: ShareToStoriesOptions): Promise<void>;
}

/*
 * registerPlugin: no nativo liga na implementação Java `ShareToStories`; no web
 * devolve um proxy que rejeita (o chamador deve checar `podeShareToStories()`
 * antes e cair no Caminho C). Não quebra o bundle web.
 */
export const ShareToStories = registerPlugin<ShareToStoriesPlugin>('ShareToStories');

// Só o Android nativo tem o bridge do Instagram. (iPhone/web → Caminho C.)
export function podeShareToStories(): boolean {
  return isAndroidNativo();
}

// Converte um Blob em base64 "puro" (sem o prefixo "data:...;base64,").
export function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result;
      if (typeof res !== 'string') return reject(new Error('Falha ao ler a mídia.'));
      resolve(res.slice(res.indexOf(',') + 1));
    };
    reader.onerror = () => reject(new Error('Falha ao ler a mídia.'));
    reader.readAsDataURL(blob);
  });
}
