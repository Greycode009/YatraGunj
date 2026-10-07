/**
 * Push notifications: remembers each phone's push token and sends messages in
 * the person's own language (texts live in @autoride/i18n under `push.*`).
 * Sending never throws — a failed push must not break a ride.
 */
import type { PushData, RegisterDeviceRequest } from '@autoride/types';
import { type TranslationKey, translate } from '@autoride/i18n';
import type { PushProvider } from '../../infrastructure/push/push';
import { logger } from '../../infrastructure/logger';
import type { UsersService } from '../users/users.service';
import type { NotificationsRepository } from './notifications.repository';

/** Keys under `push.` that have a title and a body. */
export type PushKey =
  | 'newRequest'
  | 'newOffer'
  | 'riderComing'
  | 'riderArrived'
  | 'cancelledByRider'
  | 'cancelledByPassenger'
  | 'cancelledByAdmin'
  | 'noAuto'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'supportReply';

/** Which app gets it: RIDER = passenger app, DRIVER = rider app. */
export type AppRole = 'RIDER' | 'DRIVER';

export class NotificationsService {
  constructor(
    private readonly devices: NotificationsRepository,
    private readonly push: PushProvider,
    private readonly users: UsersService,
  ) {}

  async registerDevice(userId: string, input: RegisterDeviceRequest): Promise<void> {
    await this.devices.upsert(userId, input.token, input.platform, input.app);
  }

  async unregisterDevice(userId: string, token: string): Promise<void> {
    await this.devices.remove(userId, token);
  }

  /** Blocked accounts get nothing. */
  async forgetUser(userId: string): Promise<void> {
    await this.devices.removeAllForUser(userId);
  }

  /** Send one kind of message to one or more people. `params(userId)` fills in {{placeholders}}. */
  async notify(
    userIds: string[],
    app: AppRole,
    key: PushKey,
    params: (userId: string) => Record<string, string | number> = () => ({}),
    data?: PushData,
  ): Promise<void> {
    try {
      const tokens = await this.devices.findTokens(userIds, app);
      if (tokens.length === 0) return;
      const users = await this.users.getManyByIds([...new Set(tokens.map((t) => t.userId))]);
      const messages = tokens.map(({ userId, token }) => {
        const language = users.get(userId)?.language ?? 'ne';
        const vars = params(userId);
        return {
          to: token,
          title: translate(language, `push.${key}.title` as TranslationKey, vars),
          body: translate(language, `push.${key}.body` as TranslationKey, vars),
          ...(data ? { data: { ...data } } : {}),
        };
      });
      const { invalidTokens } = await this.push.send(messages);
      await this.devices.removeTokens(invalidTokens);
    } catch (err: unknown) {
      logger.warn({ err, key }, 'push notification failed');
    }
  }
}
