import type { Firestore } from 'firebase-admin/firestore';
import type { Messaging } from 'firebase-admin/messaging';
import type {
  NotificationItem,
  NotificationType,
  ReportCategory,
  UrgencyLevel,
} from '../../../shared/types.js';

export interface DispatchNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  reportId?: string;
  sightingId?: string;
  claimId?: string;
  category?: ReportCategory;
  urgency?: UrgencyLevel;
  expiresAt?: string;
  fcmToken?: string;
  pushEnabled?: boolean;
  linkPath?: string;
}

export async function dispatchNotification(
  db: Firestore,
  messaging: Messaging | null,
  input: DispatchNotificationInput,
): Promise<NotificationItem> {
  const docRef = db.collection('notifications').doc();
  const notification: NotificationItem = {
    id: docRef.id,
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    reportId: input.reportId,
    sightingId: input.sightingId,
    claimId: input.claimId,
    category: input.category,
    urgency: input.urgency ?? 'normal',
    read: false,
    createdAt: new Date().toISOString(),
    expiresAt: input.expiresAt,
  };

  await docRef.set(notification);

  if (messaging && input.pushEnabled && input.fcmToken) {
    try {
      await messaging.send({
        token: input.fcmToken,
        notification: {
          title: input.title,
          body: input.body,
        },
        data: {
          type: input.type,
          reportId: input.reportId ?? '',
          sightingId: input.sightingId ?? '',
          claimId: input.claimId ?? '',
          linkPath: input.linkPath ?? (input.reportId ? `/reports/${input.reportId}` : '/notifications'),
        },
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'messaging/registration-token-not-registered') {
        await db
          .collection('users')
          .doc(input.userId)
          .set(
            {
              alertPreferences: {
                pushEnabled: false,
                fcmToken: '',
              },
            },
            { merge: true },
          );
      }
    }
  }

  return notification;
}
