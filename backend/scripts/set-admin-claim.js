const admin = require("firebase-admin");

const projectId = process.env.FIREBASE_PROJECT_ID;
const uid = process.argv[2];

if (!projectId) {
    throw new Error("Set FIREBASE_PROJECT_ID before assigning an administrator claim.");
}
if (!uid || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
    throw new Error("Usage: node backend/scripts/set-admin-claim.js FIREBASE_AUTH_UID");
}

admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId
});

async function setAdministratorClaim() {
    const user = await admin.auth().getUser(uid);
    await admin.auth().setCustomUserClaims(uid, {
        ...user.customClaims,
        admin: true
    });
    console.log(`Administrator access assigned to Firebase Auth UID ${uid}.`);
}

setAdministratorClaim()
    .catch((error) => {
        console.error("Could not assign administrator access:", error.message);
        process.exitCode = 1;
    })
    .finally(() => admin.app().delete());
