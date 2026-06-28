import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { SessionProvider } from "../../foundation/session/session";
import { LoginForm } from "./login-form";

// Note: error-path messages are unit-tested in errors.test.ts (mocks that throw get
// captured by the vitest worker even when handled — so we keep mocks resolving here).
vi.mock("../../foundation/api/client", () => ({
  api: {
    auth: {
      signIn: vi.fn(),
      getSession: vi.fn().mockResolvedValue(null),
      resendVerification: vi.fn(),
    },
  },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const mockSignIn = vi.mocked(api.auth.signIn);

describe("LoginForm", () => {
  beforeEach(() => mockSignIn.mockReset());

  it("signs in and navigates to the hub", async () => {
    mockSignIn.mockResolvedValue({} as never); // return value is unused by the form
    render(
      <SessionProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginForm />} />
            <Route path="/" element={<div>HOME</div>} />
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );

    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "a@b.com" } });
    fireEvent.change(screen.getByLabelText("密码"), { target: { value: "secret12345" } });
    fireEvent.click(screen.getByRole("button", { name: "登录" }));

    await waitFor(() =>
      expect(mockSignIn).toHaveBeenCalledWith({ email: "a@b.com", password: "secret12345" }),
    );
    expect(await screen.findByText("HOME")).toBeTruthy();
  });
});
