# Jeff-Bot: Automated Slack IT Ticket Responder

An automated Slack bot built into Mission Control that monitors IT support channels across multiple client workspaces and auto-replies to incoming tickets based on priority.

## What It Does

- Listens for new ticket submissions across 4 client Slack workspaces
- Analyzes the ticket content and priority level
- Automatically replies in the ticket thread with an appropriate response
- Runs 24/7 without manual intervention

## Client Workspaces Monitored

| Client | Slack Channel |
|--------|--------------|
| company a| #help-it-company-a|
| company b| #help-it-company-b |
| compnay c | #help-it-company-c |
| company d | #help-it-company-d |

## How It Works

```
User submits ticket in Slack
        ↓
Slack sends event to webhook URL (ngrok → localhost)
        ↓
Next.js API route receives and processes the event
        ↓
Analyzes ticket text for priority signals
        ↓
Jeff-Bot replies in the ticket thread
```

## Auto-Reply Logic

| Trigger | Response |
|---------|----------|
| Emergency keywords (down, blocked, can't work, critical) | "This looks like it may be impacting your ability to work. We are treating this as urgent and addressing it now — hang tight." |
| High priority keywords (high, elevated, P1, P2) | "Your request has been received and flagged as high priority. This is being addressed immediately — expect an update shortly." |
| All other tickets (P3, P4, standard requests) | "Your request has been acknowledged. Someone will follow up when available." |

## Tech Stack

- **Next.js API Route** — webhook endpoint at `/api/webhooks/slack`
- **Slack Events API** — real-time event delivery on new messages
- **Jeff-Bot Slack App** — posts replies using a bot token (`xoxb-`)
- **ngrok** — tunnels public webhook URL to local Next.js server

## Setup

### 1. Create a Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps) and create a new app
2. Under **OAuth & Permissions**, add these Bot Token Scopes:
   - `chat:write`
   - `channels:read`
   - `channels:history`
   - `channels:join`
   - `groups:history`
   - `groups:read`
3. Install the app to your workspace and copy the **Bot User OAuth Token** (`xoxb-...`)

### 2. Configure Environment Variables

Add to your `.env`:

```
SLACK_BOT_TOKEN=xoxb-your-token-here
SLACK_SIGNING_SECRET=your-signing-secret-here
```

### 3. Start the Tunnel

```bash
/opt/homebrew/bin/ngrok http --domain=your-static-domain.ngrok-free.dev 3000
```

### 4. Configure Slack Event Subscriptions

1. Go to your Slack App → **Event Subscriptions** → Enable Events
2. Set Request URL to: `https://your-domain.ngrok-free.dev/api/webhooks/slack`
3. Under **Subscribe to bot events**, add `message.channels`
4. Save and reinstall the app

### 5. Invite Jeff-Bot to Channels

Jeff-Bot must join each channel it monitors. It will join automatically via the API on first run, or manually via:

```bash
curl -X POST "https://slack.com/api/conversations.join" \
  -H "Authorization: Bearer xoxb-your-token" \
  -H "Content-Type: application/json" \
  -d '{"channel": "CHANNEL_ID"}'
```

## Running Locally

```bash
# Terminal 1 — Next.js dev server
pnpm dev

# Terminal 2 — ngrok tunnel
/opt/homebrew/bin/ngrok http --domain=your-static-domain.ngrok-free.dev 3000
```

## File Structure

```
src/app/api/webhooks/slack/route.ts   # Webhook handler and auto-reply logic
src/proxy.ts                          # Auth middleware (webhook route is public)
```
