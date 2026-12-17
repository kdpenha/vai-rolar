import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

interface EventoComentario {
  tipo: string;
  court_id: string;
  comment_id: string;
  author_id: string;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const HOOK_SECRET = Deno.env.get("HOOK_SECRET") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? "Vai Rolar? <onboarding@resend.dev>"; // tenho que comprar dominio ainda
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

function montarEmail(params: {
  nomeLocal: string;
  autorNome: string;
  comentario: string;
  linkJogo: string;
}): { subject: string; html: string; text: string } {
  const { nomeLocal, autorNome, comentario, linkJogo } = params;
  const subject = `💬 ${autorNome} comentou no jogo em ${nomeLocal}`;

  const html = `
  <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
    <h2 style="margin:0 0 4px">Novo comentário no jogo</h2>
    <p style="margin:0 0 16px;color:#475569">
      <strong>${escapeHtml(autorNome)}</strong> escreveu no chat da pelada em
      <strong>${escapeHtml(nomeLocal)}</strong>:
    </p>
    <blockquote style="margin:0 0 20px;padding:12px 16px;border-left:4px solid #10b981;background:#f1f5f9;border-radius:8px;white-space:pre-wrap;word-break:break-word">
      ${escapeHtml(comentario)}
    </blockquote>
    <a href="${linkJogo}" style="display:inline-block;background:#10b981;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600">
      Ver o jogo e responder
    </a>
    <p style="margin:24px 0 0;font-size:12px;color:#94a3b8">
      Você recebeu este aviso porque está marcado para jogar nesta pelada no Vai Rolar?.
    </p>
  </div>`;

  const text =
    `${autorNome} comentou no jogo em ${nomeLocal}:\n\n"${comentario}"\n\n` +
    `Ver e responder: ${linkJogo}\n\n` +
    `Você recebeu este aviso porque está marcado para jogar nesta pelada no Vai Rolar?.`;

  return { subject, html, text };
}

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  if (!HOOK_SECRET || auth !== `Bearer ${HOOK_SECRET}`) {
    return new Response("unauthorized", { status: 401 });
  }

  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ skipped: "RESEND_API_KEY ausente" }), { status: 200 });
  }

  let evento: EventoComentario;
  try {
    evento = await req.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }
  if (evento.tipo !== "comentario_jogo" || !evento.court_id || !evento.comment_id) {
    return new Response("evento inválido", { status: 400 });
  }

  // Carrega o comentário, o jogo e o nome do autor.
  const { data: comentarioRow } = await admin
    .from("court_comments")
    .select("comentario")
    .eq("id", evento.comment_id)
    .single();

  const { data: courtRow } = await admin
    .from("courts")
    .select("id, nome_local, criado_por")
    .eq("id", evento.court_id)
    .single();

  if (!comentarioRow || !courtRow) {
    return new Response(JSON.stringify({ skipped: "comentário ou jogo não encontrado" }), { status: 200 });
  }

  const { data: autorPerfil } = await admin
    .from("profiles")
    .select("nome")
    .eq("id", evento.author_id)
    .single();
  const autorNome = autorPerfil?.nome ?? "Um jogador";
  const { data: presencas } = await admin
    .from("attendances")
    .select("user_id")
    .eq("court_id", evento.court_id);

  const alvos = new Set<string>();
  (presencas ?? []).forEach((p) => alvos.add(p.user_id as string));
  if (courtRow.criado_por) alvos.add(courtRow.criado_por as string);
  alvos.delete(evento.author_id);

  if (alvos.size === 0) {
    return new Response(JSON.stringify({ sent: 0, motivo: "sem destinatários" }), { status: 200 });
  }

  const emails: string[] = [];
  for (const userId of alvos) {
    const { data } = await admin.auth.admin.getUserById(userId);
    const email = data?.user?.email;
    if (email) emails.push(email);
  }

  if (emails.length === 0) {
    return new Response(JSON.stringify({ sent: 0, motivo: "nenhum e-mail" }), { status: 200 });
  }

  const linkJogo = APP_URL ? `${APP_URL}/jogo/${courtRow.id}` : `/jogo/${courtRow.id}`;
  const { subject, html, text } = montarEmail({
    nomeLocal: courtRow.nome_local as string,
    autorNome,
    comentario: comentarioRow.comentario as string,
    linkJogo,
  });

  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: EMAIL_FROM, // "to" obrigatório; os destinatários reais vão em bcc.
      bcc: emails,
      subject,
      html,
      text,
    }),
  });

  if (!resp.ok) {
    const detalhe = await resp.text();
    return new Response(JSON.stringify({ error: "falha no envio", detalhe }), { status: 502 });
  }

  return new Response(JSON.stringify({ sent: emails.length }), { status: 200 });
});
