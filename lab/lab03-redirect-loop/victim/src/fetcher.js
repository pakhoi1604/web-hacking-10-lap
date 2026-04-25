const { execFile } = require('child_process');

function parseCurlOutput(raw) {
  const marker = '\r\n\r\n';
  const splitAt = raw.indexOf(marker);

  if (splitAt === -1) {
    return {
      statusCode: 0,
      headers: {},
      body: raw,
      raw,
    };
  }

  const headerText = raw.slice(0, splitAt);
  const body = raw.slice(splitAt + marker.length);
  const lines = headerText.split('\r\n');
  const statusLine = lines.shift() || '';
  const statusMatch = statusLine.match(/^HTTP\/\S+\s+(\d+)/i);
  const headers = {};

  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx === -1) {
      continue;
    }

    const name = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (headers[name]) {
      headers[name] = `${headers[name]}, ${value}`;
    } else {
      headers[name] = value;
    }
  }

  return {
    statusCode: statusMatch ? Number(statusMatch[1]) : 0,
    headers,
    body,
    raw,
  };
}

function curlOnce(url) {
  return new Promise((resolve) => {
    const args = [
      '--silent',
      '--show-error',
      '--globoff',
      '--include',
      '--max-time',
      '4',
      '--connect-timeout',
      '2',
      url,
    ];

    execFile('curl', args, { timeout: 5000 }, (error, stdout, stderr) => {
      if (error) {
        resolve({
          transportError: stderr || error.message,
          statusCode: 0,
          headers: {},
          body: '',
          raw: stdout,
        });
        return;
      }

      resolve(parseCurlOutput(stdout));
    });
  });
}

module.exports = {
  curlOnce,
};
