import { NextResponse } from 'next/server';

// Android Asset Links for app deep linking.
// Replace YOUR_SHA256_CERT_FINGERPRINT with your signing certificate's SHA-256 fingerprint.
// Find it via: keytool -list -v -keystore your-key.keystore
// Or in Google Play Console: Setup > App signing > SHA-256 certificate fingerprint
export async function GET() {
  return NextResponse.json(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.cwharris77.ScopedIn',
          sha256_cert_fingerprints: ['YOUR_SHA256_CERT_FINGERPRINT'],
        },
      },
    ],
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
}
