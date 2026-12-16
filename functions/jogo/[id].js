/*
 * Open Graph dinâmico para o deep link de um jogo: /jogo/:id
 * -----------------------------------------------------------
 * Cloudflare Pages Function. O app é um SPA (Vite/React) servido estático; o
 * crawler do WhatsApp (e de outras redes) NÃO roda JavaScript, então ele nunca
 * veria o título/foto do jogo — só as meta tags genéricas do index.html.
 *
 * Esta função intercepta as requisições a /jogo/:id, busca os dados do jogo no
 * Supabase (REST) e reescreve as meta tags de Open Graph / Twitter do index.html
 * com o nome da quadra, a descrição e a foto do jogo, usando o HTMLRewriter
 * nativo da Cloudflare (streaming, sem montar a string na mão). O HTML continua
 * sendo o shell do SPA — para pessoas o React assume e renderiza a página
 * CourtDetail normalmente; o crawler recebe o preview certo.
 *
 * Pré-requisitos no projeto Cloudflare Pages (Settings → Environment variables):
 *   - SUPABASE_URL       (ex.: https://xxxx.supabase.co)   — aceita VITE_SUPABASE_URL como fallback
 *   - SUPABASE_ANON_KEY  (a anon key pública do projeto)   — aceita VITE_SUPABASE_ANON_KEY como fallback
 * A anon key já é pública (vai no bundle do front), então não há segredo novo
 * exposto aqui — a leitura respeita as policies de RLS do Supabase.
 */

// Escapa valores que serão inseridos como texto/atributo em HTML montado à mão
// (usado no bloco injetado via head.append com html:true).
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Monta o texto "quando" (pt-BR) a partir do status/horário do jogo.
// data_hora é gravado como UTC pelo app; formatamos no fuso America/Sao_Paulo.
function descreverQuando(court) {
  if (court.status === 'finished') return 'Jogo encerrado';

  const iso = String(court.data_hora || '').replace(' ', 'T');
  // Garante marcador de UTC quando a string não traz fuso (padrão do app).
  const dataUtc = new Date(/[zZ+]/.test(iso) ? iso : `${iso}Z`);
  const agora = new Date();

  // Mesma regra dos feeds: live OU agendado cujo horário já chegou => "rolando".
  if (court.status === 'live' || dataUtc <= agora) return 'Rolando agora!';

  try {
    const fmt = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
    return fmt.format(dataUtc);
  } catch {
    return 'Veja a data no app';
  }
}

export async function onRequestGet(context) {
  const { params, env, request } = context;
  const id = params && params.id;

  // Shell do SPA (index.html construído) — sempre a base da resposta, mesmo
  // quando não conseguimos enriquecer (jogo inexistente, erro de rede, etc.).
  const shellUrl = new URL('/index.html', request.url);
  const shellRequest = new Request(shellUrl.toString(), { headers: request.headers });
  const shell = await env.ASSETS.fetch(shellRequest);

  const SUPABASE_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;

  // Sem id ou sem credenciais → devolve o shell puro (SPA ainda funciona).
  if (!id || !SUPABASE_URL || !SUPABASE_ANON_KEY) return shell;

  let court = null;
  try {
    const endpoint =
      `${SUPABASE_URL}/rest/v1/courts` +
      `?id=eq.${encodeURIComponent(id)}` +
      `&select=nome_local,photo_url,nivel,data_hora,status,label&limit=1`;

    const resp = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });

    if (resp.ok) {
      const rows = await resp.json();
      court = Array.isArray(rows) && rows.length ? rows[0] : null;
    }
  } catch {
    // Falha de rede: cai no shell puro abaixo.
  }

  // Jogo não encontrado → shell genérico (evita preview com dados errados).
  if (!court) return shell;

  // Valores do preview
  const titulo = `${court.nome_local} — Vai Rolar?`;
  const local = court.label ? ` em ${court.label}` : '';
  const descricao =
    `Pelada de basquete${local} · nível ${court.nivel} · ${descreverQuando(court)}. ` +
    `Confirma presença no Vai Rolar?`;
  const origin = new URL(request.url).origin;
  const imagem = court.photo_url || `${origin}/logo-img/bola-de-basquete.png`;
  const pageUrl = `${origin}/jogo/${id}`;

  // Reescreve as meta tags existentes e injeta og:url no <head>.
  // setAttribute/setInnerContent já fazem o escaping do valor; o bloco appendado
  // (html:true) é escapado manualmente por escapeHtml.
  const rewriter = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(titulo);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', descricao);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', titulo);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', descricao);
      },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        el.setAttribute('content', imagem);
      },
    })
    .on('meta[property="og:type"]', {
      element(el) {
        el.setAttribute('content', 'article');
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', titulo);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', descricao);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute('content', imagem);
      },
    })
    .on('head', {
      element(el) {
        // og:url não existe no index.html base; injeta apontando para o jogo.
        el.append(`<meta property="og:url" content="${escapeHtml(pageUrl)}" />`, { html: true });
      },
    });

  return rewriter.transform(shell);
}
