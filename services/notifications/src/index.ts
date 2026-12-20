/**
 * @memoryos/notifications
 * 
 * Notification Dispatch Service.
 * Handles email and push notification delivery.
 * In production, integrates with SendGrid/Resend (email) and
 * Expo Push / Firebase Cloud Messaging (mobile push).
 */

export type NotificationChannel = 'EMAIL' | 'PUSH' | 'IN_APP';
export type NotificationType =
  | 'PARTNER_INVITE'
  | 'MEMORY_SHARED'
  | 'PROCESSING_COMPLETE'
  | 'STORY_GENERATED'
  | 'ANNIVERSARY_REMINDER'
  | 'WRAPPED_READY';

export interface NotificationPayload {
  type: NotificationType;
  channel: NotificationChannel;
  recipientId: string;
  recipientEmail?: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  pushToken?: string;
}

export interface NotificationResult {
  success: boolean;
  channel: NotificationChannel;
  messageId?: string;
  error?: string;
}

/**
 * Dispatches a notification through the specified channel.
 * Mock implementation for development; production connects to real providers.
 */
export async function sendNotification(
  payload: NotificationPayload
): Promise<NotificationResult> {
  // Simulate network latency
  await new Promise((resolve) => setTimeout(resolve, 100));

  switch (payload.channel) {
    case 'EMAIL':
      return sendEmailNotification(payload);
    case 'PUSH':
      return sendPushNotification(payload);
    case 'IN_APP':
      return sendInAppNotification(payload);
    default:
      return { success: false, channel: payload.channel, error: 'Unsupported channel' };
  }
}

/**
 * Mock email notification sender.
 * Production: SendGrid / Resend / AWS SES integration.
 */
async function sendEmailNotification(
  payload: NotificationPayload
): Promise<NotificationResult> {
  if (!payload.recipientEmail) {
    return { success: false, channel: 'EMAIL', error: 'Missing recipient email' };
  }

  console.log(`[Notifications] EMAIL → ${payload.recipientEmail}: ${payload.title}`);
  return {
    success: true,
    channel: 'EMAIL',
    messageId: `email_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  };
}

/**
 * Mock push notification sender.
 * Production: Expo Push / Firebase Cloud Messaging.
 */
async function sendPushNotification(
  payload: NotificationPayload
): Promise<NotificationResult> {
  if (!payload.pushToken) {
    return { success: false, channel: 'PUSH', error: 'Missing push token' };
  }

  console.log(`[Notifications] PUSH → ${payload.recipientId}: ${payload.title}`);
  return {
    success: true,
    channel: 'PUSH',
    messageId: `push_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  };
}

/**
 * Mock in-app notification (stored for UI display).
 * Production: Writes to a notifications table for polling/websocket delivery.
 */
async function sendInAppNotification(
  payload: NotificationPayload
): Promise<NotificationResult> {
  console.log(`[Notifications] IN_APP → ${payload.recipientId}: ${payload.title}`);
  return {
    success: true,
    channel: 'IN_APP',
    messageId: `inapp_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  };
}

/**
 * Sends a batch of notifications across multiple channels.
 */
export async function sendBatchNotifications(
  payloads: NotificationPayload[]
): Promise<NotificationResult[]> {
  return Promise.all(payloads.map(sendNotification));
}

/**
 * Notification template presets for common events.
 */
export function getNotificationTemplate(
  type: NotificationType,
  variables: Record<string, string> = {}
): { title: string; body: string } {
  const templates: Record<NotificationType, { title: string; body: string }> = {
    PARTNER_INVITE: {
      title: 'You\'ve been invited! 💝',
      body: `${variables.senderName || 'Someone'} wants to share memories with you on MemoryOS.`,
    },
    MEMORY_SHARED: {
      title: 'New shared memory ✨',
      body: `${variables.senderName || 'Your partner'} shared a new memory: "${variables.memoryTitle || 'Untitled'}"`,
    },
    PROCESSING_COMPLETE: {
      title: 'Chat import complete! 📱',
      body: `Your WhatsApp chat has been processed. ${variables.memoryCount || '0'} memories were extracted.`,
    },
    STORY_GENERATED: {
      title: 'Your story is ready! 📖',
      body: `A new story "${variables.storyTitle || 'Untitled'}" has been generated from your memories.`,
    },
    ANNIVERSARY_REMINDER: {
      title: 'Anniversary coming up! 🎉',
      body: `Your anniversary is in ${variables.daysUntil || '?'} days. Time to create something special!`,
    },
    WRAPPED_READY: {
      title: 'Your Wrapped is ready! 🎁',
      body: `Check out your ${variables.period || ''} relationship summary — it's full of highlights!`,
    },
  };

  return templates[type] || { title: 'MemoryOS', body: 'You have a new notification.' };
}
