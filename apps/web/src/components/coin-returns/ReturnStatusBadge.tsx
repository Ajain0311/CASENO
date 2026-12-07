import type { CoinReturnRequestStatus } from '@caseno/shared';
import { Badge } from '@/components/ui/badge';

export function ReturnStatusBadge({ status }: { status: CoinReturnRequestStatus }) {
  switch (status) {
    case 'PENDING':
      return <Badge variant="warning">Pending</Badge>;
    case 'APPROVED':
      return <Badge variant="neutral">Approved</Badge>;
    case 'COMPLETED':
      return <Badge variant="success">Completed</Badge>;
    case 'REJECTED':
      return <Badge variant="danger">Rejected</Badge>;
    case 'CANCELLED':
      return <Badge variant="neutral">Cancelled</Badge>;
    case 'EXPIRED':
      return <Badge variant="neutral">Expired</Badge>;
  }
}
