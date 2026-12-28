/**
 * Google OAuth client for the web version. Create it in the SAME Google Cloud project as the
 * extension's client (drive.file only sees files made by that project), type「Web 应用」, with the
 * site URL as an authorised JavaScript origin and redirect URI. See README「手机版（PWA）」.
 * A client ID is not a secret; it only works from the URLs registered with it.
 */
export const GOOGLE_CLIENT_ID = '447167454630-glvdr0k72s75ojb2b6unqrif3osklsha.apps.googleusercontent.com'

/**
 * Optional default CORS proxy URL for 坚果云 / WebDAV in the mobile PWA (deploy proxy/cloudflare-worker.js
 * or proxy/edgeone-function.js and paste its HTTPS URL here; users can also set one on the login screen).
 */
export const WEBDAV_PROXY_URL = ''
