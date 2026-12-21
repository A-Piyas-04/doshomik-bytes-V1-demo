// Where the demo keeps the visitor's state in the browser. Plain constants with no imports, so the
// startup code (startup.ts) can run before the rest of the app loads.

/** The visitor's demo database (db.ts). */
export const DB_KEY = 'demo-db:v1';
/** The app's persisted query cache (api/query.ts writes it under this key). */
export const QUERY_CACHE_KEY = 'query-cache:v1';
/** The visitor's uploaded photos and videos (uploads.ts, web only). */
export const UPLOADS_IDB = 'doshomik-demo-uploads';
