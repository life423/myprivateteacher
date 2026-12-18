import { describe, expect, it } from 'vitest';
import { sameOrigin, socketOrigins } from './origins.js';

describe('sameOrigin', () => {
  it('accepts a page served by the host the request went to, on any port', () => {
    expect(sameOrigin('http://localhost:3001', 'localhost:3001')).toBe(true);
    expect(sameOrigin('http://localhost:5173', 'localhost:5173')).toBe(true);
    expect(sameOrigin('https://myprivateteacher.com', 'myprivateteacher.com')).toBe(true);
    expect(sameOrigin('https://myprivateteacher.com', 'MyPrivateTeacher.com')).toBe(true);
  });

  it('refuses other sites, other ports, and malformed or missing values', () => {
    expect(sameOrigin('https://evil.example', 'myprivateteacher.com')).toBe(false);
    expect(sameOrigin('http://localhost:3000', 'localhost:3001')).toBe(false);
    expect(sameOrigin('https://myprivateteacher.com.evil.example', 'myprivateteacher.com')).toBe(false);
    expect(sameOrigin('null', 'localhost:3001')).toBe(false);
    expect(sameOrigin(undefined, 'localhost:3001')).toBe(false);
    expect(sameOrigin('http://localhost:3001', undefined)).toBe(false);
  });
});

describe('socketOrigins', () => {
  const allowed = socketOrigins({ canonicalHost: 'myprivateteacher.com', extra: ' https://preview.example , ' });

  it('accepts its own site on any local port without configuration', () => {
    expect(allowed('http://localhost:3001', 'localhost:3001')).toBe(true);
    expect(allowed('http://127.0.0.1:8080', '127.0.0.1:8080')).toBe(true);
  });

  it('accepts the canonical site and listed extra origins from another host', () => {
    expect(allowed('https://myprivateteacher.com', 'internal-app:8080')).toBe(true);
    expect(allowed('https://preview.example', 'localhost:8080')).toBe(true);
  });

  it('refuses foreign pages and requests without an origin', () => {
    expect(allowed('https://evil.example', 'myprivateteacher.com')).toBe(false);
    expect(allowed(undefined, 'localhost:8080')).toBe(false);
    expect(allowed('', 'localhost:8080')).toBe(false);
  });
});
