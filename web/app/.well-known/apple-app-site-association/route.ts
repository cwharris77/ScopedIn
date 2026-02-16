import { NextResponse } from 'next/server';

// Apple App Site Association file for iOS universal links.
// Replace YOUR_TEAM_ID with your Apple Developer Team ID.
export async function GET() {
  return NextResponse.json(
    {
      applinks: {
        apps: [],
        details: [
          {
            appIDs: ['YOUR_TEAM_ID.com.cwharris77.ScopedIn'],
            components: [
              {
                '/': '/auth/callback',
                comment: 'Auth callback for invite, magic link, and password reset flows',
              },
            ],
          },
        ],
      },
    },
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
}
