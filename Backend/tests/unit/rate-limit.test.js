import "../env.js";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../../app.js";

const SHARED_IP = "203.0.113.10";
const previousNodeEnv = process.env.NODE_ENV;
let app;

before(() => {
  process.env.NODE_ENV = "production";
  app = createApp();
});

after(() => {
  process.env.NODE_ENV = previousNodeEnv || "test";
});

const call = (token, ip = SHARED_IP) => {
  const req = request(app).get("/no-such-route").set("X-Forwarded-For", ip);
  return token ? req.set("Authorization", `Bearer ${token}`) : req;
};

const sign = (id, options = {}) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "15m", ...options });

const statuses = async (count, makeCall) => {
  const seen = [];
  for (let i = 0; i < count; i += 1) seen.push((await makeCall(i)).status);
  return seen;
};

test("signed-in users behind one IP do not share a limit", async () => {
  const tokens = ["a", "b", "c", "d"].map((id) => sign(id));
  const seen = await statuses(400, (i) => call(tokens[i % tokens.length]));
  assert.ok(!seen.includes(429), "400 requests from 4 users on one IP must pass");

  const expired = await call(sign("a", { expiresIn: -60 }));
  assert.equal(expired.headers["x-ratelimit-remaining"], "1399");
});

test("one user is still limited", async () => {
  const token = sign("busy");
  const seen = await statuses(1501, () => call(token));
  assert.equal(seen[1499], 404);
  assert.equal(seen[1500], 429);
});

test("anonymous and forged-token traffic is still limited per IP", async () => {
  const forged = jwt.sign({ id: "x" }, "wrong-secret");
  const seen = await statuses(301, (i) => call(i % 2 ? forged : null, "203.0.113.20"));
  assert.equal(seen[299], 404);
  assert.equal(seen[300], 429);
  assert.equal((await call(sign("other"), "203.0.113.20")).status, 404);
});

test("token refresh is limited per user, not per IP", async () => {
  const refresh = (id) =>
    request(app)
      .post("/api/auth/refresh")
      .set("X-Forwarded-For", SHARED_IP)
      .send({ refreshToken: jwt.sign({ id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: -60 }) });
  const users = await statuses(40, (i) => refresh(`student-${i}`));
  assert.ok(!users.includes(429));
  const single = await statuses(31, () => refresh("one"));
  assert.equal(single[29], 401);
  assert.equal(single[30], 429);
});
