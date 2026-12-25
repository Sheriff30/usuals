import { createServer, type Server } from 'node:http';
import type { AddressInfo, LookupFunction } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { checkedLookup, checkUrl, fetchPage, isPublicAddress, RefusedAddressError } from '../../api/_lib/publicFetch';
import { firstLink, readPreview } from '../../api/_lib/readPreview';

describe('addresses', () => {
  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '0.0.0.0',
    '100.64.0.1',
    '::1',
    'fc00::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:10.0.0.1',
    '64:ff9b::7f00:1',
    '::7f00:1',
    'localhost',
  ])('refuses %s', (address) => expect(isPublicAddress(address)).toBe(false));
  it.each(['93.184.216.34', '1.1.1.1', '2606:4700:4700::1111'])('allows %s', (address) => expect(isPublicAddress(address)).toBe(true));
  it.each([
    'http://127.0.0.1',
    'http://[::ffff:127.0.0.1]/',
    'http://169.254.169.254/latest',
    'http://2130706433/',
    'http://0x7f.1/',
    'ftp://example.com',
    'file:///etc/passwd',
    'https://example.com:8443',
    'https://user:pass@example.com',
  ])('refuses the link %s before connecting', (url) => expect(() => checkUrl(url)).toThrow(RefusedAddressError));
  it('refuses a public name for a private address, even beside a public one', async () => {
    const resolve = ((_: string, __: object, callback: (error: null, list: object[]) => void) =>
      callback(null, [
        { address: '93.184.216.34', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ])) as never;
    const error = await new Promise((done) => checkedLookup(resolve)('127.0.0.1.nip.io', { all: true }, (problem) => done(problem)));
    expect(error).toBeInstanceOf(RefusedAddressError);
    await expect(fetchPage('http://127.0.0.1.nip.io/', checkedLookup(resolve))).rejects.toThrow('Refused');
  });
});

describe('pages', () => {
  let server: Server;
  // Stands in for the internet: every name leads to the test server, whose port is hidden behind the lookup.
  let page: (path: string) => ReturnType<typeof fetchPage>;
  beforeAll(async () => {
    server = createServer((request, response) => {
      const send = (type: string, body: string, status = 200) => response.writeHead(status, { 'content-type': type }).end(body);
      if (request.url === '/pdf') return send('application/pdf', '%PDF');
      if (request.url === '/missing') return send('text/html', '<title>Not here</title>', 404);
      if (request.url === '/inside') return response.writeHead(302, { location: 'http://127.0.0.1/' }).end();
      if (request.url === '/loop') return response.writeHead(302, { location: '/loop' }).end();
      if (request.url === '/big') return send('text/html', `<title>Big</title>${'x'.repeat(3 * 1024 ** 2)}`);
      return send('text/html; charset=utf-8', '<title>Plain</title>');
    });
    await new Promise<void>((done) => server.listen(80, '127.0.0.1', done)).catch(() => undefined);
    const toServer: LookupFunction = (_, options, callback) =>
      options.all ? callback(null, [{ address: '127.0.0.1', family: 4 }]) : callback(null, '127.0.0.1', 4);
    page = (path) => fetchPage(`http://page.example${path}`, toServer);
  });
  afterAll(() => void server.close());

  // Port 80 can't be opened on every machine that runs these.
  const canListen = () => (server.address() as AddressInfo | null)?.port === 80;

  it('reads a page, and leaves out anything that is not one', async ({ skip }) => {
    if (!canListen()) skip();
    expect((await page('/'))?.html).toContain('Plain');
    expect(await page('/pdf')).toBeNull();
    expect(await page('/missing')).toBeNull();
    expect(await page('/loop')).toBeNull();
    expect((await page('/big'))?.html.length).toBe(1024 ** 2);
  });
  it('refuses a public page that redirects inside', async ({ skip }) => {
    if (!canListen()) skip();
    await expect(page('/inside')).rejects.toThrow(RefusedAddressError);
  });
});

describe('previews', () => {
  it('reads Open Graph tags, decodes entities and completes addresses', () => {
    const html = `<head><title>Fallback</title><meta property="og:title" content="Course &amp; map"><meta property="og:image" content="/map.png"><meta property="og:image:width" content="1200"><meta name="description" content="Flat,\n fast"></head>`;
    expect(readPreview(html, 'https://www.race.example/course')).toEqual({
      url: 'https://www.race.example/course',
      title: 'Course & map',
      description: 'Flat, fast',
      siteName: 'race.example',
      image: { url: 'https://www.race.example/map.png', width: 1200, height: undefined },
    });
  });
  it('falls back to the title, drops an image that is not https, and gives up on a silent page', () => {
    expect(readPreview('<title>Only this</title><meta property="og:image" content="http://a.example/x.png">', 'http://a.example/')).toEqual(
      { url: 'http://a.example/', title: 'Only this', siteName: 'a.example', description: undefined },
    );
    expect(readPreview('<p>Hello</p>', 'https://a.example/')).toBeNull();
  });
  it('finds the first link', () => expect(firstLink('See https://a.example/x. And https://b.example')).toBe('https://a.example/x'));
});
