import { NextResponse } from 'next/server';

// Android Asset Links for app deep linking.
// Replace YOUR_SHA256_CERT_FINGERPRINT with your signing certificate's SHA-256 fingerprint.
// Find it via: keytool -list -v -keystore your-key.keystore
// Or in Google Play Console: Setup > App signing > SHA-256 certificate fingerprint
export async function GET() {
  return NextResponse.json(
    [
      {
        relation: [
          'delegate_permission/common.handle_all_urls',
          'delegate_permission/common.get_login_creds',
        ],
        target: {
          namespace: 'android_app',
          package_name: 'com.cwharris77.ScopedIn',
          sha256_cert_fingerprints: [
            'A1:F8:98:FF:78:3C:8B:20:74:DC:33:2C:E4:AB:AF:D4:BF:17:11:9A:84:B7:E3:2A:79:F1:54:10:C6:5C:31:71',
          ],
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
