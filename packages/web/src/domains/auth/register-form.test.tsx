import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { RegisterForm } from "./register-form";

// Note: error-path messages are unit-tested in errors.test.ts (see the login-form note).
vi.mock("../../foundation/api/client", () => ({
  api: { auth: { signUp: vi.fn(), resendVerification: vi.fn() } },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const mockSignUp = vi.mocked(api.auth.signUp);

describe("RegisterForm", () => {
  beforeEach(() => mockSignUp.mockReset());

  it("shows the check-email state after a successful sign-up", async () => {
    mockSignUp.mockResolvedValue({} as never); // return value is unused by the form
    render(<RegisterForm />);

    fireEvent.change(screen.getByLabelText("昵称"), { target: { value: "小明" } });
    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "a@b.com" } });
    fireEvent.change(screen.getByLabelText("密码"), { target: { value: "secret12345" } });
    fireEvent.click(screen.getByRole("button", { name: "注册" }));

    await waitFor(() => expect(mockSignUp).toHaveBeenCalled());
    expect(await screen.findByText(/验证邮件已发送/)).toBeTruthy();
  });
});
