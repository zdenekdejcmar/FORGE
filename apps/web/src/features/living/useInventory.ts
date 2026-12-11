import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';

export function useInventory(token: string | null, userId?: string) {
  return useQuery({
    queryKey: ['inventory', userId],
    queryFn: () => api.inventory(token!),
    enabled: Boolean(token && userId),
  });
}
