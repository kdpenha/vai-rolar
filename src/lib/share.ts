/*
 * Utilitários de compartilhamento de jogos ("Compartilhar jogo").
 *
 * Concentram a lógica de montar o link/deep link de um jogo, a mensagem de
 * convite e os canais de compartilhamento (Web Share API nativa, WhatsApp e
 * copiar para a área de transferência). São usados pelo componente
 * `ShareButton` (ver src/components/ShareButton.tsx). A explicação completa da
 * feature está em helpful/funcionalidades.md.
 */

import { siteConfig } from '@/components/config/site';

// Monta a URL absoluta (deep link) da página pública de um jogo: /jogo/:id.
// Usa o domínio canônico de siteConfig.url (e NÃO window.location.origin) para
// que o link compartilhado (WhatsApp etc.) aponte sempre para o domínio oficial,
// mesmo quando o app é aberto por um domínio antigo/alternativo ainda no ar.
export function courtShareUrl(courtId: string): string {
  // Remove a barra final de siteConfig.url para não gerar "//jogo/:id".
  const base = siteConfig.url.replace(/\/+$/, '');
  return `${base}/jogo/${courtId}`;
}

// Mensagem de convite curta (pt-BR) usada como texto do compartilhamento e no
// WhatsApp. O link é anexado à parte pelos canais.
export function courtShareText(nomeLocal: string): string {
  return `Bora jogar no ${nomeLocal}? Confirma presença no Vai Rolar?`;
}

// Link wa.me: abre o WhatsApp (app no celular, WhatsApp Web no desktop) já com
// a mensagem + o link preenchidos. É o fallback universal quando a Web Share
// API nativa não está disponível.
export function whatsappShareUrl(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
}

// true quando o navegador oferece a Web Share API (abre a "folha" de
// compartilhamento nativa — no celular ela já inclui WhatsApp, Instagram etc.).
// Verifica typeof navigator para ser seguro fora do browser.
export function canNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

// Dispara o compartilhamento nativo. Retorna:
//  - 'shared'    : usuário concluiu o compartilhamento;
//  - 'cancelled' : usuário fechou a folha nativa (AbortError) — não é erro;
//  - 'unsupported': API indisponível (quem chama deve usar o fallback).
export async function nativeShare(data: {
  title: string;
  text: string;
  url: string;
}): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canNativeShare()) return 'unsupported';
  try {
    await navigator.share(data);
    return 'shared';
  } catch (err) {
    // O cancelamento pelo usuário vem como AbortError: tratamos como "ok, só
    // fechou", sem exibir erro.
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}

// true quando o navegador consegue compartilhar ESTES arquivos pela Web Share
// API Nível 2 (navigator.share({ files })). É mais exigente que a Web Share
// simples: muitos desktops têm navigator.share mas não aceitam arquivos. Usado
// pela arte de compartilhamento (foto gerada) para decidir entre a folha nativa
// (que lista Instagram/Stories etc.) e o fallback de baixar.
export function canShareFiles(files: File[]): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files })
  );
}

// Compartilha arquivos (ex.: a imagem da arte) pela folha nativa do sistema.
// Retorna, como nativeShare: 'shared' (concluiu), 'cancelled' (fechou a folha —
// AbortError, não é erro) ou 'unsupported' (API indisponível → usar fallback).
export async function shareFiles(data: {
  files: File[];
  title?: string;
  text?: string;
}): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareFiles(data.files)) return 'unsupported';
  try {
    await navigator.share(data);
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}

// Dispara o download de um Blob com o nome informado (fallback universal quando
// não há Web Share de arquivos — desktop, navegadores antigos). Cria um link
// temporário a partir de um object URL e o revoga em seguida.
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoga após o clique ser processado.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Copia um texto para a área de transferência. Tenta a Clipboard API moderna e,
// se indisponível (contexto não seguro / navegador antigo), cai para o truque
// clássico do <textarea> + execCommand. Retorna true se copiou.
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // cai para o fallback abaixo
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
