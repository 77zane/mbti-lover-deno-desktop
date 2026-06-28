import { ApiError } from "@mbti/client";
import { describe, expect, it } from "vitest";
import { loginErrorMessage, registerErrorMessage } from "./errors";

describe("auth error messages", () => {
  it("login 403 → unverified, with a hint to verify", () => {
    expect(loginErrorMessage(new ApiError(403))).toEqual({
      message: "邮箱还没验证,请先完成邮箱验证",
      unverified: true,
    });
  });

  it("login other failures → generic credential error", () => {
    expect(loginErrorMessage(new ApiError(401))).toEqual({
      message: "邮箱或密码不对",
      unverified: false,
    });
    expect(loginErrorMessage(new Error("network"))).toEqual({
      message: "邮箱或密码不对",
      unverified: false,
    });
  });

  it("register 422 → already registered; else generic", () => {
    expect(registerErrorMessage(new ApiError(422))).toBe("该邮箱已注册,请直接登录");
    expect(registerErrorMessage(new ApiError(500))).toBe("注册失败,请检查信息后重试");
  });
});
