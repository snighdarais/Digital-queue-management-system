const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createRequireAdmin, createRequireSameOrigin } = require("./auth");

function createResponse() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

async function runMiddleware(middleware, cookie) {
    const req = {
        cookies: cookie ? { "__Host-queuecare_session": cookie } : {},
        get: () => undefined,
        method: "GET"
    };
    const res = createResponse();
    let continued = false;
    await middleware(req, res, () => { continued = true; });
    return { req, res, continued };
}

test("admin middleware requires a Firebase session cookie in production", async () => {
    const middleware = createRequireAdmin({
        isProduction: () => true,
        verifySessionCookie: async () => ({ uid: "admin-1", admin: true })
    });

    const { res, continued } = await runMiddleware(middleware);
    assert.equal(res.statusCode, 401);
    assert.equal(continued, false);
});

test("admin middleware rejects valid Firebase users without the admin claim", async () => {
    const middleware = createRequireAdmin({
        isProduction: () => true,
        verifySessionCookie: async () => ({ uid: "user-1", admin: false })
    });

    const { res, continued } = await runMiddleware(middleware, "valid-session");
    assert.equal(res.statusCode, 403);
    assert.equal(continued, false);
});

test("admin middleware accepts verified Firebase administrators", async () => {
    const middleware = createRequireAdmin({
        isProduction: () => true,
        verifySessionCookie: async () => ({ uid: "admin-1", email: "admin@example.test", admin: true })
    });

    const { req, res, continued } = await runMiddleware(middleware, "valid-session");
    assert.equal(res.statusCode, 200);
    assert.equal(continued, true);
    assert.deepEqual(req.admin, { uid: "admin-1", email: "admin@example.test" });
});

test("admin middleware rejects tokens Firebase cannot verify", async () => {
    const middleware = createRequireAdmin({
        isProduction: () => true,
        verifySessionCookie: async () => { throw new Error("invalid session"); }
    });

    const { res, continued } = await runMiddleware(middleware, "invalid-session");
    assert.equal(res.statusCode, 401);
    assert.equal(continued, false);
});

test("mutating production requests require the configured site origin", async () => {
    const middleware = createRequireSameOrigin({ isProduction: () => true });
    const previousOrigin = process.env.PUBLIC_ORIGIN;
    process.env.PUBLIC_ORIGIN = "https://queuecare.example";
    const req = {
        method: "POST",
        get: (name) => name.toLowerCase() === "origin" ? "https://untrusted.example" : undefined
    };
    const res = createResponse();
    let continued = false;

    middleware(req, res, () => { continued = true; });
    assert.equal(res.statusCode, 403);
    assert.equal(continued, false);
    if (previousOrigin === undefined) {
        delete process.env.PUBLIC_ORIGIN;
    } else {
        process.env.PUBLIC_ORIGIN = previousOrigin;
    }
});

test("mutating production requests from the configured site origin are allowed", async () => {
    const middleware = createRequireSameOrigin({ isProduction: () => true });
    const previousOrigin = process.env.PUBLIC_ORIGIN;
    process.env.PUBLIC_ORIGIN = "https://queuecare.example";
    const req = {
        method: "POST",
        get: (name) => name.toLowerCase() === "origin" ? process.env.PUBLIC_ORIGIN : undefined
    };
    const res = createResponse();
    let continued = false;

    middleware(req, res, () => { continued = true; });
    assert.equal(res.statusCode, 200);
    assert.equal(continued, true);
    if (previousOrigin === undefined) {
        delete process.env.PUBLIC_ORIGIN;
    } else {
        process.env.PUBLIC_ORIGIN = previousOrigin;
    }
});
