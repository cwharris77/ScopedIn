# ScopedIn

ScopedIn is a modern task management system designed to help you understand the _true_ scope of your work.

## Why ScopedIn?

I created ScopedIn because I found myself constantly underestimating how long my tasks would actually take. Traditional task managers are great at listing "what" to do, but they fail to help you understand "how much" work is involved.

ScopedIn bridges this gap by:

- **AI-Powered Analysis**: Using Google Gemini to analyze task descriptions and identify hidden complexities or missing subtasks.
- **Estimation Trends**: Tracking your historical estimation accuracy to help you become a better estimator over time.
- **Cross-Platform**: Providing a seamless experience across Web and Mobile.

## Project Structure

This is a monorepo managed with npm workspaces:

- `mobile/`: Expo/React Native app (NativeWind, Expo Router)
- `web/`: Next.js web application (Tailwind CSS v4, Recharts)
- `shared/`: Shared TypeScript logic, hooks, and types used by both clients.
- `supabase/`: Database schema, migrations, and AI-powered Edge Functions.

## Tech Stack

- **Frontend**: React, Next.js, React Native (Expo)
- **Styling**: Tailwind CSS (Web) / NativeWind (Mobile)
- **Backend/Auth**: Supabase
- **AI**: Google Gemini (via Supabase Edge Functions)
- **Language**: TypeScript

## Getting Started

### Prerequisites

- Node.js & npm
- Supabase CLI

### Setup

1. Clone the repository.
2. Install dependencies:
3. 
   ```bash
   npm install
   ```
4. Set up environment variables (see `.env.example` in respective directories).

### Development

**Web**:

```bash
npm run web:dev
```

**Mobile**:

```bash
npm run mobile:start
```

**Supabase Functions**:

```bash
npm run functions:serve
```

## Commands

| Command                   | Description                      |
| ------------------------- | -------------------------------- |
| `npm run web:dev`         | Start Next.js development server |
| `npm run mobile:start`    | Start Expo development server    |
| `npm run generate-types`  | Regenerate Supabase types        |
| `npm run functions:serve` | Serve edge functions locally     |
| `npm run test`            | Run all tests (Vitest & Jest)    |
