import { supabase } from '@/integrations/supabase/client'
import { getLatLng } from '@/services/nominatin/getLatLng';
import { Nivel } from '@/types/level';
import { Court } from '@/types/court';
import { getLabel } from '../nominatin/getLabel';

// Atualiza um jogo existente.
// IMPORTANTE: sempre retorna um objeto no formato { error }. Nos casos de
// validação (endereço inválido / data no passado) devolvemos um erro em vez de
// `undefined` — assim o componente que faz `const { error } = await updateCourt(...)`
// nunca tenta desestruturar `undefined` (o que lançava exceção e deixava o botão
// preso em "Salvando..." para sempre).
export async function updateCourt(court: Court, nomeLocal: string, dataHora: string, nivel: Nivel, endereco: string, isLive: boolean, descricao: string | null) {
    const coords = await getLatLng(endereco);

    if (!coords) {
        return { error: { message: 'Endereço inválido' } };
    }

    const label = await getLabel(coords.lat, coords.lng);

    if (!isLive && dataHora < new Date().toISOString()) {
        return { error: { message: 'Só é possível marcar basquetes futuros' } };
    }

    return supabase.from('courts')
        .update({
            nome_local: nomeLocal,
            data_hora: !isLive ? new Date(dataHora).toISOString() : new Date().toISOString(),
            nivel,
            latitude: coords.lat,
            longitude: coords.lng,
            status: isLive ? 'live' : 'scheduled',
            started_at: isLive ? new Date().toISOString() : null,
            label: label?.label ?? '',
            descricao,
        })
        .eq('id', court.id)
        .select()
}