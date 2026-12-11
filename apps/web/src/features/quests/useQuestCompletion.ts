import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useForgeAudio } from '../audio/ForgeAudio';

export function useQuestCompletion(token: string | null, userId?: string) {
  const client = useQueryClient();
  const { feedback } = useForgeAudio();
  return useMutation({
    mutationFn: (id: string) => api.completeQuest(token!, id),
    onSuccess: (result) => {
      client.setQueryData(['progress-character'], result.characterProgress);
      feedback({
        effect: 'quest',
        title: result.opponentsDefeated ? 'Quest dokončen · Protivník poražen' : 'Quest dokončen',
        xp: result.reward.xp + result.opponentXp,
        level: result.levelUp.character ? result.characterProgress.level : undefined,
        extraEffect: result.opponentsDefeated ? 'opponent' : undefined,
      });
      return Promise.all([
        client.invalidateQueries({ queryKey: ['quests'] }),
        client.invalidateQueries({ queryKey: ['character'] }),
        client.invalidateQueries({ queryKey: ['progress-character'] }),
        client.invalidateQueries({ queryKey: ['arenas'] }),
        client.invalidateQueries({ queryKey: ['fair-today', userId] }),
        client.invalidateQueries({ queryKey: ['chronicle'] }),
        client.invalidateQueries({ queryKey: ['inventory', userId] }),
      ]);
    },
  });
}
