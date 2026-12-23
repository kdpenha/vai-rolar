import { Link } from 'react-router-dom';
import { Flag, ShieldAlert, User } from 'lucide-react';
import { Partida } from '@/types/partida';
import { PartidaStatComJogador } from '@/types/partidaStats';
import { StatReportInfo, reportKey } from '@/services/supabase/statReports';

/*
 * PartidaConfronto — visualização "estilo game" de UMA partida: o CONFRONTO
 * entre os dois times (lado A x lado B) daquela partida.
 *
 * - Topo: PLACAR de cada time em destaque (soma dos pontos dos lançamentos NÃO
 *   anulados do lado) + "VS" no centro. O placar ganha um efeito sutil
 *   (`score-pop`) sempre que o valor muda.
 * - Meio: SÓ AS FOTOS dos jogadores, lado a lado, agrupadas por time (A à
 *   esquerda, B à direita), compactas (pra caber no celular sem empilhar). Sem
 *   nome e sem pontos aqui — essas informações ficam só na tabelinha.
 * - Base: a TABELINHA (box score) SEPARADA POR TIME, com nome + números por
 *   jogador (PTS/AST/REB/3PT/ROU/TOC) + a DENÚNCIA. A ordem dos jogadores na
 *   tabela é a MESMA das fotos (dentro de cada time), pra dar pra casar quem não
 *   tem foto cadastrada.
 *
 * É SÓ APRESENTAÇÃO: não altera a lógica da pelada nem o banco. Os dados vêm de
 * `partida_stats` (lado/pontos) + perfis (foto/nome), já carregados pelo
 * CourtStats.
 */

interface Props {
  partida: Partida;
  stats: PartidaStatComJogador[]; // lançamentos DESTA partida
  meId: string | undefined;
  participei: boolean; // usuário confirmado na pelada (pode denunciar)
  reportsInfo: Map<string, StatReportInfo>;
  denunciando: string | null; // chave do report em andamento (desabilita o botão)
  onDenunciar: (targetUserId: string) => void; // alterna a denúncia (a partida já é conhecida)
}

// Classes (estáticas, p/ o JIT do Tailwind) por identidade de time.
const CORES = {
  a: { ring: 'ring-team-a', dot: 'bg-team-a', text: 'text-team-a' },
  b: { ring: 'ring-team-b', dot: 'bg-team-b', text: 'text-team-b' },
  neutral: { ring: 'ring-border', dot: 'bg-muted-foreground', text: 'text-muted-foreground' },
} as const;

type Cor = (typeof CORES)[keyof typeof CORES];

// Placar do time = soma dos pontos dos lançamentos NÃO anulados (coerente com a
// média/MVP, que também ignora anulados).
function placarDoTime(lista: PartidaStatComJogador[]): number {
  return lista.reduce((acc, s) => acc + (s.anulada ? 0 : s.pontos ?? 0), 0);
}

// Ordena os jogadores de um time: válidos primeiro, depois por pontos desc. A
// MESMA ordem é usada nas fotos e na tabelinha.
function ordenar(lista: PartidaStatComJogador[]): PartidaStatComJogador[] {
  return [...lista].sort((a, b) => {
    if (a.anulada !== b.anulada) return a.anulada ? 1 : -1;
    return (b.pontos ?? -1) - (a.pontos ?? -1);
  });
}

// Mostra o número ou "–" quando não informado.
function cell(v: number | null): string | number {
  return v != null ? v : '–';
}

// Só a FOTO do jogador no confronto (sem nome/pontos — isso fica na tabelinha).
// O `title` traz o nome ao passar o mouse; a foto leva ao perfil público.
function FotoJogador({ s, cor }: { s: PartidaStatComJogador; cor: Cor }) {
  return (
    <Link
      to={`/jogador/${s.user_id}`}
      title={s.jogadorNome || 'Usuário'}
      className="transition-transform hover:-translate-y-0.5"
    >
      <div
        className={`h-11 w-11 overflow-hidden rounded-full bg-primary/10 ring-2 ring-offset-2 ring-offset-background sm:h-14 sm:w-14 ${cor.ring} ${
          s.anulada ? 'opacity-50 grayscale' : ''
        }`}
      >
        {s.jogadorFoto ? (
          <img src={s.jogadorFoto} alt="Foto de perfil" className="h-full w-full object-cover" />
        ) : (
          <User className="h-full w-full p-2.5 text-primary" />
        )}
      </div>
    </Link>
  );
}

// Coluna de um time sem nenhum jogador lançado ainda.
function SemJogadores() {
  return <p className="self-center text-center text-[10px] text-muted-foreground">Sem jogadores</p>;
}

export default function PartidaConfronto({
  partida,
  stats,
  meId,
  participei,
  reportsInfo,
  denunciando,
  onDenunciar,
}: Props) {
  const timeA = ordenar(stats.filter((s) => s.lado === 'A'));
  const timeB = ordenar(stats.filter((s) => s.lado === 'B'));
  const semTime = ordenar(stats.filter((s) => !s.lado));
  const placarA = placarDoTime(timeA);
  const placarB = placarDoTime(timeB);

  if (stats.length === 0) {
    return (
      <p className="px-2.5 py-4 text-center text-[11px] text-muted-foreground">
        Ninguém lançou números nesta partida ainda.
      </p>
    );
  }

  // Grupos da tabelinha (na mesma ordem das fotos): Time A, Time B, Sem time.
  const grupos = [
    { label: 'Time A', cor: CORES.a, jogadores: timeA },
    { label: 'Time B', cor: CORES.b, jogadores: timeB },
    { label: 'Sem time', cor: CORES.neutral, jogadores: semTime },
  ].filter((g) => g.jogadores.length > 0);

  // Coluna de denúncia na tabela: aparece se dá pra denunciar alguém ou já há denúncia.
  const todos = [...timeA, ...timeB, ...semTime];
  const mostrarDenuncia =
    (!!meId && participei && todos.some((s) => s.user_id !== meId)) ||
    todos.some((s) => (reportsInfo.get(reportKey(partida.id, s.user_id))?.denuncias ?? 0) > 0);

  const colClass = 'px-1 text-center font-semibold tabular-nums';
  const totalCols = mostrarDenuncia ? 8 : 7;

  return (
    <div className="space-y-3 p-2.5">
      {/* PLACAR — Time A | VS | Time B, com tipografia marcante */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-border/50 bg-gradient-to-b from-muted/40 to-background p-3">
        <div className="flex flex-col items-center gap-1">
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-team-a/15 text-team-a">
            Time A
          </span>
          <span key={`a-${placarA}`} className="score-pop text-3xl font-extrabold leading-none text-team-a sm:text-5xl">
            {placarA}
          </span>
        </div>

        <div className="flex flex-col items-center">
          <span className="rounded-full border-2 border-border bg-card px-2.5 py-1 text-sm font-black italic text-foreground shadow-sm">
            VS
          </span>
          <span className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            até {partida.ponto_alvo}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-team-b/15 text-team-b">
            Time B
          </span>
          <span key={`b-${placarB}`} className="score-pop text-3xl font-extrabold leading-none text-team-b sm:text-5xl">
            {placarB}
          </span>
        </div>
      </div>

      {/* FOTOS — só as fotos, lado a lado, divisória central A→B */}
      <div className="grid grid-cols-[1fr_auto_1fr] gap-2">
        <div className="flex flex-wrap content-start justify-center gap-2 sm:justify-end">
          {timeA.length ? timeA.map((s) => <FotoJogador key={s.id} s={s} cor={CORES.a} />) : <SemJogadores />}
        </div>
        <div className="w-px self-stretch bg-gradient-to-b from-team-a/40 via-border to-team-b/40" aria-hidden />
        <div className="flex flex-wrap content-start justify-center gap-2 sm:justify-start">
          {timeB.length ? timeB.map((s) => <FotoJogador key={s.id} s={s} cor={CORES.b} />) : <SemJogadores />}
        </div>
      </div>

      {semTime.length > 0 && (
        <div className="space-y-1.5 border-t border-border/40 pt-2">
          <span className="block text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Sem time definido
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            {semTime.map((s) => (
              <FotoJogador key={s.id} s={s} cor={CORES.neutral} />
            ))}
          </div>
        </div>
      )}

      {/* TABELINHA (box score) — SEPARADA POR TIME, mesma ordem das fotos */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="text-[9px] uppercase tracking-wide text-muted-foreground">
              <th className="py-1 pl-1 text-left font-semibold">Jogador</th>
              <th className={colClass}>PTS</th>
              <th className={colClass}>AST</th>
              <th className={colClass}>REB</th>
              <th className={colClass}>3PT</th>
              <th className={colClass}>ROU</th>
              <th className={colClass}>TOC</th>
              {mostrarDenuncia && <th className="pr-1" />}
            </tr>
          </thead>
          {grupos.map((g) => (
            <tbody key={g.label}>
                {/* Cabeçalho do time */}
                <tr className="bg-muted/40">
                  <td colSpan={totalCols} className="px-1 py-0.5">
                    <span className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide ${g.cor.text}`}>
                      <span className={`h-2 w-2 rounded-full ${g.cor.dot}`} aria-hidden /> {g.label}
                    </span>
                  </td>
                </tr>
                {/* Jogadores do time (mesma ordem das fotos) */}
                {g.jogadores.map((s) => {
                  const k = reportKey(partida.id, s.user_id);
                  const info = reportsInfo.get(k);
                  const denuncias = info?.denuncias ?? 0;
                  const limite = info?.limite ?? 0;
                  const denuncieiEu = info?.denuncieiEu ?? false;
                  const souEu = s.user_id === meId;
                  const podeDenunciar = !!meId && participei && !souEu;
                  const risc = s.anulada ? 'line-through opacity-50' : '';
                  return (
                    <tr key={s.id} className={`border-t border-border/40 ${s.anulada ? 'bg-destructive/5' : ''}`}>
                      <td className="py-1 pl-1">
                        <div className="flex items-center gap-1">
                          <Link
                            to={`/jogador/${s.user_id}`}
                            className="max-w-[110px] truncate transition-opacity hover:opacity-80 sm:max-w-[170px]"
                          >
                            {s.jogadorNome || 'Usuário'}
                          </Link>
                          {s.anulada && <ShieldAlert className="h-3 w-3 shrink-0 text-destructive" />}
                        </div>
                      </td>
                      <td className={`${colClass} text-primary ${risc}`}>{cell(s.pontos)}</td>
                      <td className={`${colClass} ${risc}`}>{cell(s.assistencias)}</td>
                      <td className={`${colClass} ${risc}`}>{cell(s.rebotes)}</td>
                      <td className={`${colClass} ${risc}`}>{cell(s.bolas_tres)}</td>
                      <td className={`${colClass} ${risc}`}>{cell(s.roubos)}</td>
                      <td className={`${colClass} ${risc}`}>{cell(s.tocos)}</td>
                      {mostrarDenuncia && (
                        <td className="pr-1 text-right">
                          {podeDenunciar ? (
                            <button
                              type="button"
                              title={denuncias > 0 ? `${denuncias}/${limite} para anular` : 'Denunciar números suspeitos'}
                              disabled={denunciando === k || (s.anulada && !denuncieiEu)}
                              onClick={() => onDenunciar(s.user_id)}
                              className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 disabled:opacity-40 ${
                                denuncieiEu ? 'text-destructive' : 'text-muted-foreground hover:text-destructive'
                              }`}
                            >
                              <Flag className={`h-3 w-3 ${denuncieiEu ? 'fill-destructive' : ''}`} />
                              {denuncias > 0 && <span className="text-[9px] font-semibold">{denuncias}</span>}
                            </button>
                          ) : denuncias > 0 ? (
                            <span className="text-[9px] font-semibold text-destructive">
                              {denuncias}/{limite}
                            </span>
                          ) : null}
                        </td>
                      )}
                    </tr>
                  );
                })}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}
