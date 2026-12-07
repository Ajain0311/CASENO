import type { HealthPayload } from '@caseno/shared';
import { apiRequest } from './api-client';

export function fetchApiHealth(): Promise<HealthPayload> {
  return apiRequest<HealthPayload>('/health');
}
