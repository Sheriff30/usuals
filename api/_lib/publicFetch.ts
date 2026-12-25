import { type LookupAddress, lookup as dnsLookup } from 'node:dns';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { LookupFunction } from 'node:net';

import ipaddr from 'ipaddr.js';

const MAX_REDIRECTS = 3;
const MAX_BYTES = 1024 ** 2;
export const TIMEOUT_MS = 5000;

export class RefusedAddressError extends Error {}

/** Whether an address is on the open internet, and not on this server's own network. */
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  // An IPv4 address dressed as IPv6 is judged as what it is.
  const parsed = ipaddr.process(address);
  if (parsed.range() !== 'unicast') return false;
  // The old IPv4-compatible ::/96, which the library counts as public.
  return parsed.kind() === 'ipv4' || !(parsed as ipaddr.IPv6).match(ipaddr.IPv6.parse('::'), 96);
}

/** Resolves a name and hands back only checked addresses, so the connection goes to the address that was checked. */
export const checkedLookup =
  (resolve: typeof dnsLookup = dnsLookup): LookupFunction =>
  (hostname, options, callback) => {
    resolve(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, []);
      const all = addresses as unknown as LookupAddress[];
      if (!all.length || !all.every(({ address }) => isPublicAddress(address))) {
        return callback(new RefusedAddressError(`Refused ${hostname}`), []);
      }
      return options.all ? callback(null, all) : callback(null, all[0].address, all[0].family);
    });
  };

/** http and https on their usual ports, and never a private address written out as the host. */
export function checkUrl(value: string | URL): URL {
  const url = new URL(value);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new RefusedAddressError(`Refused ${url.protocol}`);
  if (url.port) throw new RefusedAddressError(`Refused port ${url.port}`);
  if (url.username || url.password) throw new RefusedAddressError('Refused credentials');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (ipaddr.isValid(host) && !isPublicAddress(host)) throw new RefusedAddressError(`Refused ${host}`);
  return url;
}

type Page = { url: string; html: string };
type Answer = { redirect: string } | { html: string } | null;

function ask(url: URL, signal: AbortSignal, lookup: LookupFunction): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const request = send(
      url,
      {
        lookup,
        signal,
        headers: { 'User-Agent': 'UsualsBot/1.0 (link previews)', Accept: 'text/html', 'Accept-Encoding': 'identity' },
      },
      (response) => {
        const { statusCode = 0, headers } = response;
        if (statusCode >= 300 && statusCode < 400 && headers.location) {
          response.destroy();
          return resolve({ redirect: headers.location });
        }
        const mediaType = headers['content-type']?.split(';')[0].trim().toLowerCase();
        if (statusCode < 200 || statusCode >= 300 || mediaType !== 'text/html') {
          response.destroy();
          return resolve(null);
        }
        const chunks: Buffer[] = [];
        let size = 0;
        const finish = () => resolve({ html: Buffer.concat(chunks).subarray(0, MAX_BYTES).toString('utf8') });
        response.on('data', (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size < MAX_BYTES) return;
          finish();
          response.destroy();
        });
        response.on('end', finish);
        response.on('error', reject);
      },
    );
    request.on('error', reject);
    request.end();
  });
}

/** Fetches a public web page: five seconds in all, one megabyte at most, and every redirect checked like the first. */
export async function fetchPage(address: string, lookup: LookupFunction = checkedLookup()): Promise<Page | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = checkUrl(address);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const answer = await ask(url, signal, lookup);
    if (!answer) return null;
    if ('html' in answer) return { url: url.href, html: answer.html };
    url = checkUrl(new URL(answer.redirect, url));
  }
  return null;
}
