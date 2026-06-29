// This file runs on Netlify's servers — NOT in the browser.
// It fetches NSE's Bhavcopy CSV and sends it back to your dashboard.
// NSE cannot block this because the request comes from a server, not a browser.

const https = require('https');

exports.handler = async function(event) {
  const params = event.queryStringParameters || {};
  const dateStr = params.date; // format: DDMMYYYY passed from the dashboard

  if (!dateStr) {
    return { statusCode: 400, body: JSON.stringify({ error: 'date param required' }) };
  }

  const url = `https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_${dateStr}.csv`;

  return new Promise((resolve) => {
    const options = {
      headers: {
        // These headers make NSE think the request is from a real browser
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Referer': 'https://www.nseindia.com/',
        'Connection': 'keep-alive',
      }
    };

    https.get(url, options, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const data = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode !== 200 || data.length < 500 || !data.includes('SYMBOL')) {
          resolve({
            statusCode: 502,
            body: JSON.stringify({ error: 'NSE returned bad data', status: res.statusCode })
          });
        } else {
          resolve({
            statusCode: 200,
            headers: {
              'Content-Type': 'text/csv',
              'Access-Control-Allow-Origin': '*', // allows your dashboard to receive the data
            },
            body: data,
          });
        }
      });
    }).on('error', (err) => {
      resolve({ statusCode: 500, body: JSON.stringify({ error: err.message }) });
    });
  });
};
