const crypto = require('node:crypto');

function weakBodyEtag(body) {
  const sizeHex = Buffer.byteLength(body, 'utf8').toString(16);
  const digest = crypto.createHash('sha1').update(body).digest('base64url').slice(0, 8);
  return `W/"${sizeHex}-${digest}"`;
}

function etagLength(etag) {
  return Buffer.byteLength(etag || '', 'utf8');
}

module.exports = {
  etagLength,
  weakBodyEtag,
};
