const write = (stream, level, message, meta = {}) =>
  stream.write(`${JSON.stringify({ time: new Date().toISOString(), level, message, ...meta })}\n`);

export const logger = Object.freeze({
  info: (message, meta) => write(process.stdout, 'info', message, meta),
  warn: (message, meta) => write(process.stdout, 'warn', message, meta),
  error: (message, meta) => write(process.stderr, 'error', message, meta),
});
