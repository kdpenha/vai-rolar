import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/*
 * Edge Function de e-mail do Vai Rolar? (service role).
 *
 * NOME HISTÓRICO: a função nasceu só para o chat do jogo (por isso
 * "email-comentario") e hoje trata TODOS os eventos de e-mail do app. O nome foi
 * mantido para não precisar reconfigurar o Vault (email_url) nem o deploy.
 *
 * O banco (gatilhos/cron) chama esta função via `_post_email`, mandando só os
 * dados mínimos de cada evento (um `tipo` + ids). Aqui decidimos PARA QUEM e O
 * QUE escrever, resolvemos os e-mails em auth.users e enviamos UM e-mail com os
 * destinatários em BCC (um não vê o endereço do outro) via Resend.
 *
 * Tipos de evento tratados:
 *   - comentario_jogo : comentário novo no chat de um jogo.
 *                       -> quem confirmou presença + dono, menos o autor.
 *   - nova_presenca   : alguém confirmou presença numa pelada.
 *                       -> todos os demais já confirmados.
 *   - pelada_inicio   : pelada agendada perto de começar (cron).
 *                       -> quem confirmou presença.
 *   - friend_request  : pedido de amizade recebido.
 *                       -> o destinatário do convite.
 *   - mural_comment   : recado novo no mural do perfil.
 *                       -> o dono do mural.
 */

interface Evento {
  tipo: string;
  // campos usados conforme o tipo:
  court_id?: string;
  comment_id?: string;
  author_id?: string;
  novo_user?: string;
  para?: string; // destinatário direto (friend_request / mural_comment)
  de?: string;   // autor/remetente (friend_request / mural_comment)
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const HOOK_SECRET = Deno.env.get("HOOK_SECRET") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
// Remetente. Em produção vem do secret EMAIL_FROM (ex.: "Vai Rolar? <avisos@vairolar.date>",
// domínio vairolar.date verificado no Resend). O fallback onboarding@resend.dev só serve
// para teste local — o Resend só entrega dele para o e-mail da própria conta.
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? "Vai Rolar? <onboarding@resend.dev>";
const APP_URL = (Deno.env.get("APP_URL") ?? "").replace(/\/+$/, "");

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Monta a URL absoluta de uma rota do app (usa APP_URL; relativa se não setado).
function link(path: string): string {
  return APP_URL ? `${APP_URL}${path}` : path;
}

// data_hora é gravado como UTC "ingênuo" (sem fuso). Força o Z e formata no fuso
// de São Paulo para exibir ao usuário.
function parseUtc(dataHora: string): Date {
  const iso = dataHora.includes("T") ? dataHora : dataHora.replace(" ", "T");
  const temFuso = /[zZ]|[+-]\d\d:?\d\d$/.test(iso);
  return new Date(temFuso ? iso : `${iso}Z`);
}
function formatHora(dataHora: string): string {
  return parseUtc(dataHora).toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
  });
}
function formatDataHora(dataHora: string): string {
  return parseUtc(dataHora).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
}

// Resolve os e-mails (em auth.users) de uma lista de user ids.
async function resolverEmails(ids: string[]): Promise<string[]> {
  const emails: string[] = [];
  for (const id of ids) {
    const { data } = await admin.auth.admin.getUserById(id);
    const email = data?.user?.email;
    if (email) emails.push(email);
  }
  return emails;
}

// Nome de exibição de um usuário (profiles.nome), com fallback.
async function nomeDe(id: string): Promise<string> {
  const { data } = await admin.from("profiles").select("nome").eq("id", id).single();
  return (data?.nome as string) ?? "Alguém";
}

// Envelope visual comum a todos os e-mails (mesma identidade do app: esmeralda).
// `introHtml` já vem com HTML seguro (nomes escapados por quem chama).
function wrap(params: {
  heading: string;
  introHtml: string;
  quote?: string;        // texto citado (comentário/recado) — escapado aqui
  ctaLabel: string;
  ctaUrl: string;
  footer: string;
}): string {
  const { heading, introHtml, quote, ctaLabel, ctaUrl, footer } = params;
  const quoteHtml = quote
    ? `<blockquote style="margin:0 0 20px;padding:12px 16px;border-left:4px solid #10b981;background:#f1f5f9;border-radius:8px;white-space:pre-wrap;word-break:break-word">${escapeHtml(quote)}</blockquote>`
    : "";
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
    <h2 style="margin:0 0 4px">${escapeHtml(heading)}</h2>
    <p style="margin:0 0 16px;color:#475569">${introHtml}</p>
    ${quoteHtml}
    <a href="${ctaUrl}" style="display:inline-block;background:#10b981;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600">
      ${escapeHtml(ctaLabel)}
    </a>
    <p style="margin:24px 0 0;font-size:12px;color:#94a3b8">${escapeHtml(footer)}</p>
  </div>`;
}

interface EmailPronto {
  emails: string[];
  subject: string;
  html: string;
  text: string;
}

// Decide destinatários + conteúdo de cada tipo. Retorna null quando não há nada a
// enviar (destinatário vazio, dados ausentes, jogo já finalizado etc.).
async function construir(evento: Evento): Promise<EmailPronto | null> {
  switch (evento.tipo) {
    // ----------------------------------------------------------------------
    // Comentário novo no chat do jogo -> confirmados + dono, menos o autor.
    // ----------------------------------------------------------------------
    case "comentario_jogo": {
      if (!evento.court_id || !evento.comment_id || !evento.author_id) return null;

      const { data: comentarioRow } = await admin
        .from("court_comments").select("comentario").eq("id", evento.comment_id).single();
      const { data: courtRow } = await admin
        .from("courts").select("id, nome_local, criado_por").eq("id", evento.court_id).single();
      if (!comentarioRow || !courtRow) return null;

      const autorNome = await nomeDe(evento.author_id);

      const { data: presencas } = await admin
        .from("attendances").select("user_id").eq("court_id", evento.court_id);
      const alvos = new Set<string>();
      (presencas ?? []).forEach((p) => alvos.add(p.user_id as string));
      if (courtRow.criado_por) alvos.add(courtRow.criado_por as string);
      alvos.delete(evento.author_id);

      const emails = await resolverEmails([...alvos]);
      if (emails.length === 0) return null;

      const nomeLocal = courtRow.nome_local as string;
      return {
        emails,
        subject: `💬 ${autorNome} comentou no jogo em ${nomeLocal}`,
        html: wrap({
          heading: "Novo comentário no jogo",
          introHtml: `<strong>${escapeHtml(autorNome)}</strong> escreveu no chat da pelada em <strong>${escapeHtml(nomeLocal)}</strong>:`,
          quote: comentarioRow.comentario as string,
          ctaLabel: "Ver o jogo e responder",
          ctaUrl: link(`/jogo/${courtRow.id}`),
          footer: "Você recebeu este aviso porque está marcado para jogar nesta pelada no Vai Rolar?.",
        }),
        text:
          `${autorNome} comentou no jogo em ${nomeLocal}:\n\n"${comentarioRow.comentario}"\n\n` +
          `Ver e responder: ${link(`/jogo/${courtRow.id}`)}`,
      };
    }

    // ----------------------------------------------------------------------
    // Alguém confirmou presença -> todos os DEMAIS já confirmados.
    // ----------------------------------------------------------------------
    case "nova_presenca": {
      if (!evento.court_id || !evento.novo_user) return null;

      const { data: courtRow } = await admin
        .from("courts").select("id, nome_local, data_hora, status").eq("id", evento.court_id).single();
      if (!courtRow) return null;
      // Não avisa sobre jogo já encerrado (ex.: marcação em histórico).
      if (courtRow.status === "finished") return null;

      const { data: presencas } = await admin
        .from("attendances").select("user_id").eq("court_id", evento.court_id);
      const total = (presencas ?? []).length;

      const alvos = new Set<string>();
      (presencas ?? []).forEach((p) => alvos.add(p.user_id as string));
      alvos.delete(evento.novo_user); // quem acabou de confirmar não se auto-notifica

      const emails = await resolverEmails([...alvos]);
      if (emails.length === 0) return null;

      const novoNome = await nomeDe(evento.novo_user);
      const nomeLocal = courtRow.nome_local as string;
      const quando = formatDataHora(courtRow.data_hora as string);
      return {
        emails,
        subject: `🏀 ${novoNome} vai jogar em ${nomeLocal}`,
        html: wrap({
          heading: "Mais um confirmado!",
          introHtml:
            `<strong>${escapeHtml(novoNome)}</strong> confirmou presença na pelada em ` +
            `<strong>${escapeHtml(nomeLocal)}</strong> (${escapeHtml(quando)}). ` +
            `Agora são <strong>${total}</strong> confirmado${total !== 1 ? "s" : ""}.`,
          ctaLabel: "Ver o jogo",
          ctaUrl: link(`/jogo/${courtRow.id}`),
          footer: "Você recebeu este aviso porque está confirmado nesta pelada no Vai Rolar?.",
        }),
        text:
          `${novoNome} confirmou presença na pelada em ${nomeLocal} (${quando}). ` +
          `Agora são ${total} confirmado${total !== 1 ? "s" : ""}.\n\n` +
          `Ver o jogo: ${link(`/jogo/${courtRow.id}`)}`,
      };
    }

    // ----------------------------------------------------------------------
    // Pelada perto de começar (cron) -> quem confirmou presença.
    // ----------------------------------------------------------------------
    case "pelada_inicio": {
      if (!evento.court_id) return null;

      const { data: courtRow } = await admin
        .from("courts").select("id, nome_local, data_hora, status").eq("id", evento.court_id).single();
      if (!courtRow || courtRow.status === "finished") return null;

      const { data: presencas } = await admin
        .from("attendances").select("user_id").eq("court_id", evento.court_id);
      const emails = await resolverEmails((presencas ?? []).map((p) => p.user_id as string));
      if (emails.length === 0) return null;

      const nomeLocal = courtRow.nome_local as string;
      const hora = formatHora(courtRow.data_hora as string);
      return {
        emails,
        subject: `⏰ Sua pelada em ${nomeLocal} está chegando`,
        html: wrap({
          heading: "A pelada vai começar!",
          introHtml:
            `A pelada em <strong>${escapeHtml(nomeLocal)}</strong> começa às ` +
            `<strong>${escapeHtml(hora)}</strong>. Bora pra quadra! 🏀`,
          ctaLabel: "Ver o jogo",
          ctaUrl: link(`/jogo/${courtRow.id}`),
          footer: "Você recebeu este aviso porque está confirmado nesta pelada no Vai Rolar?.",
        }),
        text:
          `A pelada em ${nomeLocal} começa às ${hora}. Bora pra quadra!\n\n` +
          `Ver o jogo: ${link(`/jogo/${courtRow.id}`)}`,
      };
    }

    // ----------------------------------------------------------------------
    // Pedido de amizade recebido -> o destinatário do convite.
    // ----------------------------------------------------------------------
    case "friend_request": {
      if (!evento.para || !evento.de) return null;

      const emails = await resolverEmails([evento.para]);
      if (emails.length === 0) return null;

      const deNome = await nomeDe(evento.de);
      return {
        emails,
        subject: `🤝 ${deNome} te enviou um pedido de amizade`,
        html: wrap({
          heading: "Novo pedido de amizade",
          introHtml: `<strong>${escapeHtml(deNome)}</strong> quer ser seu amigo no Vai Rolar?.`,
          ctaLabel: "Ver pedido",
          ctaUrl: link(`/amigos`),
          footer: "Você recebeu este aviso porque recebeu um pedido de amizade no Vai Rolar?.",
        }),
        text: `${deNome} te enviou um pedido de amizade.\n\nVer: ${link(`/amigos`)}`,
      };
    }

    // ----------------------------------------------------------------------
    // Recado novo no mural -> o dono do mural.
    // ----------------------------------------------------------------------
    case "mural_comment": {
      if (!evento.para || !evento.de || !evento.comment_id) return null;

      const { data: recadoRow } = await admin
        .from("profile_comments").select("comentario").eq("id", evento.comment_id).single();
      if (!recadoRow) return null;

      const emails = await resolverEmails([evento.para]);
      if (emails.length === 0) return null;

      const deNome = await nomeDe(evento.de);
      return {
        emails,
        subject: `📝 ${deNome} deixou um recado no seu mural`,
        html: wrap({
          heading: "Novo recado no seu mural",
          introHtml: `<strong>${escapeHtml(deNome)}</strong> escreveu no seu mural:`,
          quote: recadoRow.comentario as string,
          ctaLabel: "Ver no seu perfil",
          ctaUrl: link(`/jogador/${evento.para}`),
          footer: "Você recebeu este aviso porque deixaram um recado no seu mural no Vai Rolar?.",
        }),
        text:
          `${deNome} deixou um recado no seu mural:\n\n"${recadoRow.comentario}"\n\n` +
          `Ver: ${link(`/jogador/${evento.para}`)}`,
      };
    }

    default:
      return null;
  }
}

Deno.serve(async (req) => {
  // Autenticação: o banco prova que a chamada veio dele mandando o HOOK_SECRET.
  const auth = req.headers.get("Authorization") ?? "";
  if (!HOOK_SECRET || auth !== `Bearer ${HOOK_SECRET}`) {
    return new Response("unauthorized", { status: 401 });
  }

  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ skipped: "RESEND_API_KEY ausente" }), { status: 200 });
  }

  let evento: Evento;
  try {
    evento = await req.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }
  if (!evento?.tipo) {
    return new Response("evento inválido", { status: 400 });
  }

  const pronto = await construir(evento);
  if (!pronto) {
    return new Response(JSON.stringify({ sent: 0, motivo: "sem destinatários ou dados" }), { status: 200 });
  }

  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: EMAIL_FROM, // "to" obrigatório; os destinatários reais vão em bcc.
      bcc: pronto.emails,
      subject: pronto.subject,
      html: pronto.html,
      text: pronto.text,
    }),
  });

  if (!resp.ok) {
    const detalhe = await resp.text();
    return new Response(JSON.stringify({ error: "falha no envio", detalhe }), { status: 502 });
  }

  return new Response(JSON.stringify({ sent: pronto.emails.length, tipo: evento.tipo }), { status: 200 });
});
