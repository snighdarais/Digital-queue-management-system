const admin = require("firebase-admin");

const sessionCookieName = "__Host-queuecare_session";
const sessionDurationMs = 8 * 60 * 60 * 1000;

function isProtectedRuntime() {
    return process.env.NODE_ENV === "production" || Boolean(process.env.DATABASE_URL);
}

function getFirebaseAuth() {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId) {
        throw new Error("FIREBASE_PROJECT_ID is required to authenticate administrators.");
    }

    if (!admin.apps.length) {
        admin.initializeApp({
            credential: admin.credential.applicationDefault(),
            projectId
        });
    }

    return admin.auth();
}

function getSessionCookieOptions() {
    return {
        httpOnly: true,
        secure: isProtectedRuntime(),
        sameSite: "strict",
        path: "/",
        maxAge: sessionDurationMs
    };
}

function createRequireAdmin({
    verifySessionCookie,
    isProduction = isProtectedRuntime
}) {
    return async function requireAdmin(req, res, next) {
        if (!isProduction()) {
            return next();
        }

        const sessionCookie = req.cookies?.[sessionCookieName];
        if (!sessionCookie) {
            return res.status(401).json({ success: false, message: "Administrator sign-in is required." });
        }

        try {
            const claims = await verifySessionCookie(sessionCookie);
            if (claims.admin !== true) {
                return res.status(403).json({ success: false, message: "Administrator access is required." });
            }
            req.admin = { uid: claims.uid, email: claims.email || null };
            return next();
        } catch (error) {
            console.error("Firebase administrator session verification failed:", error.message);
            return res.status(401).json({ success: false, message: "Administrator sign-in could not be verified." });
        }
    };
}

function createRequireSameOrigin({ isProduction = isProtectedRuntime } = {}) {
    return function requireSameOrigin(req, res, next) {
        if (!isProduction() || !["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
            return next();
        }

        const expectedOrigin = process.env.PUBLIC_ORIGIN;
        const requestOrigin = req.get("origin");
        if (!expectedOrigin || !requestOrigin || requestOrigin !== expectedOrigin) {
            return res.status(403).json({ success: false, message: "Request origin is not allowed." });
        }

        return next();
    };
}

async function signInWithPassword(email, password) {
    const apiKey = process.env.FIREBASE_WEB_API_KEY;
    if (!apiKey) {
        throw new Error("FIREBASE_WEB_API_KEY is not configured on the backend.");
    }

    const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, returnSecureToken: true })
        }
    );
    let result;
    try {
        result = await response.json();
    } catch (error) {
        throw new Error("Firebase Authentication returned an invalid response.", { cause: error });
    }
    if (!response.ok || typeof result?.idToken !== "string") {
        const firebaseError = result?.error?.message || "";
        if (firebaseError === "TOO_MANY_ATTEMPTS_TRY_LATER") {
            const error = new Error("Too many sign-in attempts. Wait a while and try again.");
            error.status = 429;
            throw error;
        }
        if (firebaseError === "USER_DISABLED") {
            const error = new Error("This administrator account is disabled.");
            error.status = 403;
            throw error;
        }
        if (["EMAIL_NOT_FOUND", "INVALID_PASSWORD", "INVALID_LOGIN_CREDENTIALS", "INVALID_EMAIL"].includes(firebaseError)) {
            const error = new Error("Email or password is incorrect.");
            error.status = 401;
            throw error;
        }
        throw new Error("Firebase Authentication could not complete the sign-in request.");
    }

    const firebaseAuth = getFirebaseAuth();
    const claims = await firebaseAuth.verifyIdToken(result.idToken, true);
    if (claims.admin !== true) {
        const error = new Error("This account is not authorized to manage queues.");
        error.status = 403;
        throw error;
    }

    const sessionCookie = await firebaseAuth.createSessionCookie(result.idToken, {
        expiresIn: sessionDurationMs
    });
    return {
        sessionCookie,
        email: claims.email || email
    };
}

async function verifySessionCookie(cookie) {
    return getFirebaseAuth().verifySessionCookie(cookie, true);
}

const requireAdmin = createRequireAdmin({ verifySessionCookie });
const requireSameOrigin = createRequireSameOrigin();

module.exports = {
    createRequireAdmin,
    createRequireSameOrigin,
    getSessionCookieOptions,
    isProtectedRuntime,
    requireAdmin,
    requireSameOrigin,
    sessionCookieName,
    signInWithPassword,
    verifySessionCookie
};
