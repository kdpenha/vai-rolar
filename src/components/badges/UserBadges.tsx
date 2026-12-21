import { useEffect, useState } from 'react';
import { Badge } from '@/types/badge';
import { getUserBadges } from '@/services/supabase/badges';
import BadgeChip from './BadgeChip';
import { cn } from '@/lib/utils';

/*
 * UserBadges — carrega e exibe as badges de um jogador (lista de BadgeChip).
 *
 * Usado no cabeçalho do perfil, ao lado do nome. Busca sozinho pelo userId
 * (leitura pública via RLS). Enquanto carrega ou se não houver badge, não
 * renderiza nada — assim não ocupa espaço em quem não tem distintivo.
 *
 * Aceita `badges` pré-carregadas (opcional) para evitar refetch quando a página
 * já tiver os dados; sem isso, busca por conta própria.
 */

interface UserBadgesProps {
  userId: string;
  badges?: Badge[];
  size?: 'sm' | 'md';
  className?: string;
}

export default function UserBadges({ userId, badges: preloaded, size = 'sm', className }: UserBadgesProps) {
  const [badges, setBadges] = useState<Badge[]>(preloaded ?? []);

  useEffect(() => {
    if (preloaded) {
      setBadges(preloaded);
      return;
    }
    let ativo = true;
    getUserBadges(userId).then((bs) => {
      if (ativo) setBadges(bs);
    });
    return () => {
      ativo = false;
    };
  }, [userId, preloaded]);

  if (badges.length === 0) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {badges.map((b) => (
        <BadgeChip key={b.id} badge={b} size={size} />
      ))}
    </div>
  );
}
