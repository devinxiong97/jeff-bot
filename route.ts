import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN!
const SLACK_SIGNING_SECRET = process.env.SLACK_SIGNING_SECRET!

// Channel IDs for the 4 help-it channels
const HELP_IT_CHANNELS: Record<string, string> = {
  C0B6R5FLL06: 'Kerma',
  C0B6BMRM12B: 'NGV',
  C0B7JD88GN5: 'Surt',
  C0AQYHUJXEX: 'Trivelta',
  C0B82EY15RQ: 'Test',
}

// Verify the request is from Slack
function verifySlackSignature(req: NextRequest, body: string): boolean {
  if (!SLACK_SIGNING_SECRET) return true // skip in dev
  const timestamp = req.headers.get('x-slack-request-timestamp') || ''
  const signature = req.headers.get('x-slack-signature') || ''
  const baseString = `v0:${timestamp}:${body}`
  const hmac = crypto.createHmac('sha256', SLACK_SIGNING_SECRET)
  hmac.update(baseString)
  const computed = `v0=${hmac.digest('hex')}`
  return computed === signature
}

function getAutoReply(text: string): string {
  const lowerText = text.toLowerCase()

  const isEmergency =
    lowerText.includes('down') ||
    lowerText.includes('not working') ||
    lowerText.includes('unable to') ||
    lowerText.includes('cant work') ||
    lowerText.includes("can't work") ||
    lowerText.includes('blocked') ||
    lowerText.includes('urgent') ||
    lowerText.includes('emergency') ||
    lowerText.includes('critical')

  if (isEmergency) {
    return "This looks like it may be impacting your ability to work. We are treating this as urgent and addressing it now — hang tight."
  }

  const isHighPriority =
    lowerText.includes('high') ||
    lowerText.includes('elevated') ||
    lowerText.includes('p1') ||
    lowerText.includes('p2')

  if (isHighPriority) {
    return "Your request has been received and flagged as high priority. This is being addressed immediately — expect an update shortly."
  }

  return 'Your request has been acknowledged. Someone will follow up when available.'
}

async function postSlackReply(channel: string, threadTs: string, text: string) {
  await fetch('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SLACK_BOT_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      channel,
      thread_ts: threadTs,
      text,
    }),
  })
}

export async function POST(req: NextRequest) {
  const body = await req.text()

  if (!verifySlackSignature(req, body)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  const payload = JSON.parse(body)

  // Slack URL verification challenge
  if (payload.type === 'url_verification') {
    return NextResponse.json({ challenge: payload.challenge })
  }

  const event = payload.event
  if (!event) return NextResponse.json({ ok: true })

  // Only handle top-level messages in help-it channels (including workflow bots that post tickets)
  // Exclude replies (thread_ts exists) and our own bot to avoid loops
  const isOurBot = event.bot_id === 'B0BB6LT2HQE'
  if (
    event.type === 'message' &&
    !isOurBot &&
    !event.thread_ts && // only top-level messages (new tickets)
    HELP_IT_CHANNELS[event.channel]
  ) {
    const text = event.text || ''
    const reply = getAutoReply(text)

    await postSlackReply(event.channel, event.ts, reply)
  }

  return NextResponse.json({ ok: true })
}
