import { ExpoPushProvider } from '../push';

describe('ExpoPushProvider', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  const msg = (to: string) => ({ to, title: 'Hi', body: 'There' });

  it('reports uninstalled apps so we can forget their tokens', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }] }),
    }) as unknown as typeof fetch;
    const result = await new ExpoPushProvider(undefined).send([msg('ExponentPushToken[a]'), msg('ExponentPushToken[b]')]);
    expect(result.invalidTokens).toEqual(['ExponentPushToken[b]']);
  });

  it('sends in batches of 100 with the access token when set', async () => {
    const fetchMock = jest.fn().mockImplementation(async (_url: string, init: { body: string }) => ({
      ok: true,
      json: async () => ({ data: (JSON.parse(init.body) as unknown[]).map(() => ({ status: 'ok' })) }),
    }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const messages = Array.from({ length: 150 }, (_, i) => msg(`ExponentPushToken[${i}]`));
    await new ExpoPushProvider('secret').send(messages);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
    expect(init.headers.Authorization).toBe('Bearer secret');
    expect(JSON.parse(init.body)).toHaveLength(100);
  });

  it('never throws when the push service is down', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    await expect(new ExpoPushProvider(undefined).send([msg('ExponentPushToken[a]')])).resolves.toEqual({ invalidTokens: [] });
  });
});
