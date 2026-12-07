import type { AccountStatus, EffectiveAccountStatus } from '@caseno/shared';
import { Badge } from './badge';

export function AccountStatusBadge({
  status,
}: {
  status: AccountStatus | EffectiveAccountStatus;
}) {
  switch (status) {
    case 'ACTIVE':
      return <Badge variant="success">Active</Badge>;
    case 'SUSPENDED':
      return <Badge variant="danger">Suspended</Badge>;
    case 'SUSPENDED_BY_ADMIN':
      return <Badge variant="warning">Suspended (Parent Admin)</Badge>;
    case 'DISABLED':
      return <Badge variant="danger">Disabled</Badge>;
    case 'PENDING':
      return <Badge variant="warning">Pending</Badge>;
  }
}
