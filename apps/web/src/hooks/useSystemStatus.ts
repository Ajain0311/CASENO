import { useQuery } from '@tanstack/react-query';
import { fetchApiHealth } from '@/services/system.service';

export function useApiHealth() {
  return useQuery({
    queryKey: ['system', 'health'],
    queryFn: fetchApiHealth,
    retry: 1,
    staleTime: 30_000,
  });
}
