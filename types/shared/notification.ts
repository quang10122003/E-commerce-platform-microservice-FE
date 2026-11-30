export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  content: string;
  referenceType: string | null;
  referenceId: number | null;
  read: boolean;
  occurredAt: string;
}
