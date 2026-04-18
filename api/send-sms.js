// api/send-sms.js
// Pivo Web — Twilio SMS Proxy
// Deploy this to Vercel as a serverless function

export default async function handler(req, res) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // CORS headers — allow requests from Claude.ai artifacts
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const { to, body } = req.body;

    // Pull credentials from Vercel environment variables (never from client)
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken  = process.env.TWILIO_AUTH_TOKEN;
    const from       = process.env.TWILIO_FROM_NUMBER;

    // Validate inputs
    if (!to || !body) {
      return res.status(400).json({ error: 'Missing required fields: to, body' });
    }
    if (!accountSid || !authToken || !from) {
      return res.status(500).json({ error: 'Twilio credentials not configured on server' });
    }

    // Call Twilio REST API
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

    const twilioRes = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
    });

    const twilioData = await twilioRes.json();

    if (twilioRes.ok) {
      return res.status(200).json({
        success: true,
        messageSid: twilioData.sid,
        to: twilioData.to,
        status: twilioData.status,
      });
    } else {
      return res.status(400).json({
        success: false,
        error: twilioData.message || 'Twilio error',
        code: twilioData.code,
      });
    }

  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error',
    });
  }
}
