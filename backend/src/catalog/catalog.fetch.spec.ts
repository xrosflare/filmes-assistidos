import { Logger } from '@nestjs/common';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fetchCatalog } from './catalog.fetch.js';

const ADDRESS = 'https://catalogo.exemplo.com/?apikey=chave-secreta';

const offline = (code: string) =>
  new TypeError('fetch failed', {
    cause: Object.assign(new Error(`falhou em ${ADDRESS}`), { code }),
  });

/** Responde uma coisa por chamada, na ordem. */
function sending(...answers: (Response | Error)[]) {
  return vi.fn<typeof fetch>(async () => {
    const answer = answers.shift() ?? new Error('chamada a mais');
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

describe('fetchCatalog', () => {
  const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue(undefined);
  beforeEach(() => warn.mockClear());
  afterAll(() => warn.mockRestore());

  it('repete uma vez quando a conexão falha, e registra a causa', async () => {
    const send = sending(offline('ECONNRESET'), new Response('ok'));

    const response = await fetchCatalog(send, ADDRESS, { accept: 'x' });

    await expect(response.text()).resolves.toBe('ok');
    expect(send).toHaveBeenCalledTimes(2);
    expect(new Headers(send.mock.calls[1][1]?.headers).get('accept')).toBe('x');
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'catalogo.exemplo.com: falha de conexão (ECONNRESET); tentando de novo',
    );
  });

  it('na segunda falha desiste, com a causa da última', async () => {
    const send = sending(offline('ECONNRESET'), offline('ENOTFOUND'));

    await expect(fetchCatalog(send, ADDRESS)).rejects.toThrow(
      /^falha de conexão \(ENOTFOUND\)$/,
    );
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('junta as causas quando nenhum dos endereços do site atende', async () => {
    const cause = new AggregateError([
      Object.assign(new Error(), { code: 'ETIMEDOUT' }),
      Object.assign(new Error(), { code: 'ETIMEDOUT' }),
      Object.assign(new Error(), { code: 'ENETUNREACH' }),
    ]);
    const failure = () => new TypeError('fetch failed', { cause });

    await expect(
      fetchCatalog(sending(failure(), failure()), ADDRESS),
    ).rejects.toThrow('falha de conexão (ETIMEDOUT, ENETUNREACH)');
  });

  it('não repete quando o tempo acaba: a pessoa já esperou bastante', async () => {
    const send = sending(new DOMException('tempo', 'TimeoutError'));

    await expect(fetchCatalog(send, ADDRESS)).rejects.toThrow(
      'sem resposta em 5 s',
    );
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('não repete quando o site responde, mesmo com erro', async () => {
    const send = sending(new Response('', { status: 500 }));

    await expect(fetchCatalog(send, ADDRESS)).resolves.toMatchObject({
      status: 500,
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('nunca mostra o endereço, que pode levar a chave', async () => {
    const plain = () => new TypeError(`fetch failed: ${ADDRESS}`);
    const failure = await fetchCatalog(
      sending(offline('ECONNRESET'), plain()),
      ADDRESS,
    ).catch((error: Error) => error.message);

    expect(failure).toBe('falha de conexão');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('chave-secreta');
  });

  describe('com uma conexão de verdade', () => {
    let server: Server;
    let hits = 0;

    beforeAll(async () => {
      server = createServer((request, response) => {
        // A primeira cai sem resposta, como uma falha da rede.
        if (++hits === 1) request.socket.destroy();
        else response.end('ok');
      });
      await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    });
    afterAll(() => server.close());

    it('a queda no meio não chega a quem buscou', async () => {
      const { port } = server.address() as AddressInfo;

      const response = await fetchCatalog(fetch, `http://127.0.0.1:${port}/`);

      await expect(response.text()).resolves.toBe('ok');
      expect(hits).toBe(2);
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        expect.stringMatching(
          /^127\.0\.0\.1: falha de conexão \([A-Z_]+\); tentando de novo$/,
        ),
      );
    });
  });
});
