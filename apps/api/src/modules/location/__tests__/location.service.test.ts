import { ErrorCode } from '@autoride/types';
import { EventBus } from '../../../infrastructure/event-bus';
import type { Realtime } from '../../../infrastructure/socket';
import type { DriversService } from '../../drivers/drivers.service';
import type { LocationRepository } from '../location.repository';
import { LocationService } from '../location.service';
import type { LiveLocation, LocationStore } from '../location.store';

const USER = 'driver-1';
const iso = (secondsAgo: number) => new Date(Date.now() - secondsAgo * 1000).toISOString();

function setup(opts: { online?: boolean; current?: LiveLocation | null; canGoOnline?: boolean } = {}) {
  const store = {
    isOnline: jest.fn().mockResolvedValue(opts.online ?? true),
    getLive: jest.fn().mockResolvedValue(opts.current ?? null),
    updateLive: jest.fn(),
    touch: jest.fn(),
    pushSampleThrottled: jest.fn(),
    setOnline: jest.fn(),
    setOffline: jest.fn(),
    listOnlineDriverIds: jest.fn().mockResolvedValue(['a', 'b', 'c']),
    findStale: jest.fn().mockResolvedValue(['b']),
    getDriverRides: jest.fn().mockResolvedValue([]),
  };
  const drivers = {
    canGoOnline: jest.fn().mockResolvedValue(opts.canGoOnline ?? true),
    setOnlineFlag: jest.fn(),
  };
  const events = new EventBus();
  const publish = jest.spyOn(events, 'publish');
  const service = new LocationService(
    store as unknown as LocationStore,
    {} as LocationRepository,
    drivers as unknown as DriversService,
    events,
    { emitToRoom: jest.fn() } as unknown as Realtime,
    { assertCanTakeRides: async () => undefined },
  );
  return { service, store, drivers, publish };
}

describe('LocationService.ingest', () => {
  it('moves the driver to the NEWEST point in the batch', async () => {
    const { service, store } = setup();
    await service.ingest(USER, [
      { lat: 28.01, lng: 81.61, recordedAt: iso(10) },
      { lat: 28.03, lng: 81.63, recordedAt: iso(1) },
      { lat: 28.02, lng: 81.62, recordedAt: iso(5) },
    ]);
    expect(store.updateLive).toHaveBeenCalledWith(USER, expect.objectContaining({ lat: 28.03, lng: 81.63 }));
    expect(store.pushSampleThrottled).toHaveBeenCalledTimes(1);
  });

  it('ignores inaccurate GPS readings but keeps the driver online', async () => {
    const { service, store } = setup();
    const res = await service.ingest(USER, [{ lat: 28, lng: 81, accuracy: 900, recordedAt: iso(1) }]);
    expect(res.accepted).toBe(0);
    expect(store.updateLive).not.toHaveBeenCalled();
    expect(store.touch).toHaveBeenCalledWith(USER);
  });

  it('never moves a driver backwards when an old batch arrives late', async () => {
    const { service, store } = setup({
      current: { lat: 28.05, lng: 81.6, heading: null, speed: null, accuracy: 5, recordedAt: iso(0) },
    });
    await service.ingest(USER, [{ lat: 28.0, lng: 81.5, recordedAt: iso(30) }]);
    expect(store.updateLive).not.toHaveBeenCalled();
    expect(store.touch).toHaveBeenCalled();
  });

  it('tells an offline driver to stop sending', async () => {
    const { service } = setup({ online: false });
    await expect(service.ingest(USER, [{ lat: 28, lng: 81, recordedAt: iso(1) }])).rejects.toMatchObject({
      code: ErrorCode.DRIVER_OFFLINE,
    });
  });

  it('clamps a phone clock that runs in the future', async () => {
    const { service, store } = setup();
    await service.ingest(USER, [{ lat: 28, lng: 81, recordedAt: new Date(Date.now() + 3_600_000).toISOString() }]);
    const live = store.updateLive.mock.calls[0]?.[1] as LiveLocation;
    expect(new Date(live.recordedAt).getTime()).toBeLessThanOrEqual(Date.now());
  });
});

describe('LocationService online/offline', () => {
  it('refuses to put unapproved drivers online', async () => {
    const { service, store } = setup({ canGoOnline: false });
    await expect(service.goOnline(USER, { lat: 28, lng: 81 })).rejects.toMatchObject({ code: ErrorCode.DRIVER_NOT_APPROVED });
    expect(store.setOnline).not.toHaveBeenCalled();
  });

  it('sets stale drivers offline and announces it', async () => {
    const { service, store, drivers, publish } = setup();
    expect(await service.cleanupStale()).toEqual(['b']);
    expect(store.setOffline).toHaveBeenCalledWith(['b']);
    expect(drivers.setOnlineFlag).toHaveBeenCalledWith(['b'], false);
    expect(publish).toHaveBeenCalledWith('location.driver-offline', { userId: 'b', reason: 'stale' });
  });

  it('keeps a silent driver online while they are on a ride', async () => {
    const { service, store, drivers } = setup();
    store.getDriverRides.mockResolvedValue(['ride-1']);
    expect(await service.cleanupStale()).toEqual([]);
    expect(store.setOffline).not.toHaveBeenCalled();
    expect(drivers.setOnlineFlag).not.toHaveBeenCalled();
  });
});
