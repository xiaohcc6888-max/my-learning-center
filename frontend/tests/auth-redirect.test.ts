import test from "node:test";
import assert from "node:assert/strict";
import { resolveAuthErrorMessage, resolveSafeRedirect } from "../src/lib/auth-redirect";

test("resolveSafeRedirect allows valid internal routes", () => {
  assert.equal(resolveSafeRedirect("/dashboard"), "/dashboard");
  assert.equal(resolveSafeRedirect("/plans?tab=active"), "/plans?tab=active");
  assert.equal(resolveSafeRedirect(" /schedule "), "/schedule");
});

test("resolveSafeRedirect blocks open redirects and auth loops", () => {
  assert.equal(resolveSafeRedirect(null), "/dashboard");
  assert.equal(resolveSafeRedirect(""), "/dashboard");
  assert.equal(resolveSafeRedirect("https://evil.example/steal"), "/dashboard");
  assert.equal(resolveSafeRedirect("//evil.example/steal"), "/dashboard");
  assert.equal(resolveSafeRedirect("/\\evil.example"), "/dashboard");
  assert.equal(resolveSafeRedirect("/login"), "/dashboard");
  assert.equal(resolveSafeRedirect("/login?redirect=/dashboard"), "/dashboard");
  assert.equal(resolveSafeRedirect("/register"), "/dashboard");
  assert.equal(resolveSafeRedirect("/api/auth/sign-out"), "/dashboard");
});

test("resolveAuthErrorMessage prefers server message and maps status codes", () => {
  assert.equal(resolveAuthErrorMessage(401, { error: "用户名或密码不正确" }, "fallback"), "用户名或密码不正确");
  assert.equal(resolveAuthErrorMessage(429, { message: "登录尝试过多，请稍后重试" }, "fallback"), "登录尝试过多，请稍后重试");
  assert.equal(resolveAuthErrorMessage(403, null, "fallback"), "请求来源未获授权，请通过当前地址刷新页面后重试");
  assert.equal(resolveAuthErrorMessage(422, {}, "fallback"), "用户名或密码格式不正确（密码至少 8 位）");
  assert.equal(resolveAuthErrorMessage(502, null, "fallback"), "服务暂时繁忙，请稍后重试");
  assert.equal(resolveAuthErrorMessage(400, null, "自定义兜底"), "自定义兜底");
});
