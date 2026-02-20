
import admin from "firebase-admin";

// Initialize Firebase Admin SDK
// Expects FIREBASE_SERVICE_ACCOUNT environment variable to be set with the JSON content or path
// For local development, you can place a service-account.json in the root and point to it

let app: admin.app.App;

try {
    if (!admin.apps.length) {
        const serviceAccountVar = process.env.FIREBASE_SERVICE_ACCOUNT;

        let credential;

        if (serviceAccountVar) {
            if (serviceAccountVar.trim().startsWith("{")) {
                // It's a JSON string
                credential = admin.credential.cert(JSON.parse(serviceAccountVar));
            } else {
                // Assume it's a file path, or rely on GOOGLE_APPLICATION_CREDENTIALS
                // But here we might just want to support standard default creds if env var not set
                // For now let's leave it to default application default credentials if no explicit variable
            }
        }

        // If no specific env var, try default credentials which works if GOOGLE_APPLICATION_CREDENTIALS is set
        // or if running in a Google Cloud environment.
        app = admin.initializeApp({
            credential: credential || admin.credential.applicationDefault()
        });

        console.log("Firebase Admin Initialized");
    } else {
        app = admin.app();
    }
} catch (error) {
    console.error("Failed to initialize Firebase Admin:", error);
    throw error;
}

export const db = admin.firestore();
export const auth = admin.auth();
