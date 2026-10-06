import { EsewaGateway, esewaSignature, KhaltiGateway, MockGateway, rawJsonFields } from '../gateways';

describe('eSewa', () => {
  const SECRET = '8gBm/:&EnhH.1/q'; // eSewa's public test key

  it('verifies eSewa’s own signed example response (amount "1000.0" kept as written)', () => {
    // Verbatim from developer.esewa.com.np (ePay v2 success response), signed with the UAT key.
    const json =
      '{"transaction_code":"000AWEO","status":"COMPLETE","total_amount":1000.0,"transaction_uuid":"250610-162413","product_code":"EPAYTEST","signed_field_names":"transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names","signature":"62GcfZTmVkzhtUeh+QJ1AqiJrjoWWGof3U+eTPTZ7fA="}';
    const values = rawJsonFields(json);
    expect(values.total_amount).toBe('1000.0');
    expect(esewaSignature(SECRET, values, values.signed_field_names!)).toBe(values.signature);
  });

  it('builds a signed form in rupees for the test server', async () => {
    const gw = new EsewaGateway('EPAYTEST', SECRET, 'test', 'https://api.example.com');
    const checkout = await gw.start({ paymentId: 'abc-123', amount: 8000, productName: 'Ride', customer: { name: 'Ram', phone: '+9779800000000' } });
    expect(checkout.kind).toBe('form');
    if (checkout.kind !== 'form') return;
    expect(checkout.action).toBe('https://rc-epay.esewa.com.np/api/epay/main/v2/form');
    expect(checkout.fields).toMatchObject({ total_amount: '80', transaction_uuid: 'abc-123', product_code: 'EPAYTEST' });
    expect(checkout.fields.signature).toBe(esewaSignature(SECRET, checkout.fields, 'total_amount,transaction_uuid,product_code'));
  });

  describe('verify', () => {
    const realFetch = global.fetch;
    afterEach(() => {
      global.fetch = realFetch;
    });
    const gw = new EsewaGateway('EPAYTEST', SECRET, 'test', 'https://api.example.com');
    const payment = { id: 'abc-123', amount: 8000, providerRef: null };
    const status = (body: object) => {
      global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => body }) as unknown as typeof fetch;
    };
    const signedData = (fields: Record<string, string>) => {
      const names = 'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names';
      const all: Record<string, string> = { ...fields, signed_field_names: names };
      const sig = esewaSignature(SECRET, all, names);
      // like eSewa: total_amount is a JSON number written as "80.0"
      const json = JSON.stringify({ ...all, signature: sig }).replace(`"total_amount":"${all.total_amount}"`, `"total_amount":${all.total_amount}`);
      return Buffer.from(json).toString('base64');
    };

    it('trusts eSewa’s status API, not the browser', async () => {
      status({ status: 'COMPLETE', total_amount: 80, ref_id: 'R1' });
      const data = signedData({ transaction_code: 'X1', status: 'COMPLETE', total_amount: '80.0', transaction_uuid: 'abc-123', product_code: 'EPAYTEST' });
      await expect(gw.verify(payment, { data })).resolves.toEqual({ status: 'COMPLETED', providerRef: 'R1' });
    });

    it('ignores a forged redirect: only eSewa’s status API decides', async () => {
      const forged = Buffer.from(JSON.stringify({ transaction_uuid: 'abc-123', status: 'COMPLETE', signed_field_names: 'status', signature: 'nope' })).toString('base64');
      status({ status: 'PENDING' }); // eSewa says not paid -> the forged "COMPLETE" changes nothing
      await expect(gw.verify(payment, { data: forged })).resolves.toEqual({ status: 'PENDING' });
      status({ status: 'COMPLETE', total_amount: 80 }); // and a bad redirect can't cancel a real payment
      await expect(gw.verify(payment, { data: forged })).resolves.toEqual({ status: 'COMPLETED' });
    });

    it('rejects a wrong amount and treats PENDING as pending', async () => {
      status({ status: 'COMPLETE', total_amount: 10 });
      await expect(gw.verify(payment, {})).resolves.toEqual({ status: 'FAILED' });
      status({ status: 'PENDING' });
      await expect(gw.verify(payment, {})).resolves.toEqual({ status: 'PENDING' });
    });
  });
});

describe('Khalti', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('initiates with the secret key and redirects to the payment page', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ pidx: 'P1', payment_url: 'https://test-pay.khalti.com/?pidx=P1' }) });
    global.fetch = fetchMock as unknown as typeof fetch;
    const gw = new KhaltiGateway('test-secret', 'sandbox', 'https://api.example.com');
    const checkout = await gw.start({ paymentId: 'pay-1', amount: 8000, productName: 'Ride', customer: { name: 'Sita', phone: '+9779811111111' } });
    expect(checkout).toEqual({ kind: 'redirect', url: 'https://test-pay.khalti.com/?pidx=P1', providerRef: 'P1' });
    const [url, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe('https://dev.khalti.com/api/v2/epayment/initiate/');
    expect(init.headers.Authorization).toBe('Key test-secret');
    expect(JSON.parse(init.body)).toMatchObject({ amount: 8000, purchase_order_id: 'pay-1', customer_info: { phone: '9811111111' } });
  });

  it('only "Completed" with the right amount counts as paid', async () => {
    const gw = new KhaltiGateway('k', 'sandbox', 'https://api.example.com');
    const lookup = (body: object) => {
      global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => body }) as unknown as typeof fetch;
    };
    const p = { id: 'pay-1', amount: 8000, providerRef: 'P1' };
    lookup({ status: 'Completed', total_amount: 8000 });
    await expect(gw.verify(p)).resolves.toEqual({ status: 'COMPLETED', providerRef: 'P1' });
    lookup({ status: 'Completed', total_amount: 100 });
    await expect(gw.verify(p)).resolves.toEqual({ status: 'FAILED' });
    lookup({ status: 'User canceled' });
    await expect(gw.verify(p)).resolves.toEqual({ status: 'FAILED' });
    lookup({ status: 'Pending' });
    await expect(gw.verify(p)).resolves.toEqual({ status: 'PENDING' });
  });
});

describe('MockGateway', () => {
  it('sends people to our own test page', async () => {
    const gw = new MockGateway('ESEWA', 'http://localhost:3000');
    expect(await gw.start({ paymentId: 'x', amount: 100, productName: 'r', customer: { name: null, phone: '' } })).toMatchObject({ url: 'http://localhost:3000/pay/x/mock' });
    expect(await gw.verify({ id: 'x' }, { result: 'success' })).toEqual({ status: 'COMPLETED' });
  });
});
