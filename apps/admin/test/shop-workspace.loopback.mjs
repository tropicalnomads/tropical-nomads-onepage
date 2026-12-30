import { Socket } from 'node:net';

// Preloaded only in the fixture's Next server. Guard both fetch and Next's HTTP proxy
// so even a production rewrite cannot send fixture requests to the public site.
const connect = Socket.prototype.connect;
Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof first === 'object' && first !== null
    ? first.host ?? 'localhost'
    : typeof args[1] === 'string' ? args[1] : 'localhost';
  if (!['127.0.0.1', '::1', 'localhost'].includes(host)) {
    const error = new Error(`Shop fixture blocked non-loopback connection to ${host}`);
    queueMicrotask(() => this.destroy(error));
    return this;
  }
  return connect.apply(this, args);
};
