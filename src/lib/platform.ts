import { Capacitor } from '@capacitor/core';

/*
 * Detecção de plataforma em runtime.
 *
 * O MESMO bundle roda em três contextos: navegador/PWA, app nativo Android
 * (Capacitor) e, no futuro, iOS. A feature de "compartilhar atividade" escolhe
 * o caminho de exportação por aqui — sem fork de código:
 *   - nativo (Android) → Modelo 2 (Instagram compõe vídeo/foto + sticker PNG);
 *   - web/PWA          → Modelo 1 (foto achatada) + Caminho C para vídeo.
 *
 * No navegador, `Capacitor.isNativePlatform()` retorna false e nada quebra — o
 * @capacitor/core é seguro no web.
 */

// true quando rodando dentro do app nativo (Android/iOS via Capacitor).
export function isNativo(): boolean {
  return Capacitor.isNativePlatform();
}

// 'web' | 'android' | 'ios' — plataforma atual.
export function getPlataforma(): string {
  return Capacitor.getPlatform();
}

// true só no app Android nativo (onde o share-to-stories do Instagram funciona).
export function isAndroidNativo(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}
