/*
 * Metadados do "changelog" (novidades) compartilhados entre:
 *   - o modal de novidades que abre sozinho 1x por versão (Home.tsx + Changelog.tsx);
 *   - o aviso de novidades no SINO (NotificationBell.tsx).
 *
 * Centralizado aqui para a versão não divergir entre os dois lugares. Ao lançar
 * novidades: atualize o texto em Changelog.tsx e INCREMENTE `CHANGELOG_VERSION`
 * (e, opcionalmente, ajuste `CHANGELOG_DATE`/`CHANGELOG_RESUMO`). Isso faz o modal
 * reaparecer e o sino voltar a destacar as novidades para todo mundo.
 */

// Versão atual das novidades. Mudou? O modal reabre e o sino volta a avisar.
export const CHANGELOG_VERSION = '9.0';

// Data desta leva de novidades (usada como "há X" no aviso do sino).
export const CHANGELOG_DATE = '2026-12-24T12:00:00';

// Resumo curto exibido como corpo do aviso no sino.
export const CHANGELOG_RESUMO = 'Agora o resumo da pelada aceita vídeo (não só foto) e vai direto pro Instagram Stories — e já tem app para Android';

// Chave do localStorage que marca a última versão de novidades já vista.
// Compartilhada pelo modal (Home) e pelo sino, para ficarem em sincronia.
export const CHANGELOG_SEEN_KEY = 'changelog_seen';
