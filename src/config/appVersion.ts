/* eslint-disable prettier/prettier */
/**
 * App version sent to the Hub with every API request (X-App-Version header).
 *
 * Update this for EVERY release, to match:
 *   - Android: versionName in android/app/build.gradle
 *   - iOS:     Version (MARKETING_VERSION) in Xcode
 *
 * Why: the backend can tell new app versions from old ones. Older versions
 * never send this header, so the Hub can e.g. require the credential Issue
 * Date only from apps that send it, without breaking people who haven't
 * updated yet.
 */
export const APP_VERSION = '2.2.0';
