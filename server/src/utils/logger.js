import pino from 'pino';

export function createLogger({ NODE_ENV, LOG_LEVEL }) {
  return pino({
    level: LOG_LEVEL,
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    ...(NODE_ENV === 'development' && { transport: { target: 'pino-pretty' } }),
  });
}
