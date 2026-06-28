import { ApiError } from "@mbti/client";

/** Map a sign-in failure to a user message + whether it's the "email unverified" case
 * (which the form follows up with a resend affordance). Pure — unit-tested directly. */
export function loginErrorMessage(err: unknown): { message: string; unverified: boolean } {
  if (err instanceof ApiError && err.status === 403) {
    return { message: "邮箱还没验证,请先完成邮箱验证", unverified: true };
  }
  return { message: "邮箱或密码不对", unverified: false };
}

/** Map a sign-up failure to a user message. Pure. */
export function registerErrorMessage(err: unknown): string {
  return err instanceof ApiError && err.status === 422
    ? "该邮箱已注册,请直接登录"
    : "注册失败,请检查信息后重试";
}
