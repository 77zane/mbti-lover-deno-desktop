import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { RequireProfile } from "./require-profile";

vi.mock("../api/client", () => ({
  api: { profile: { get: vi.fn() } },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const mockGet = vi.mocked(api.profile.get);

function renderGuard() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route element={<RequireProfile />}>
          <Route path="/" element={<div>HOME</div>} />
        </Route>
        <Route path="/onboarding" element={<div>ONBOARDING</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("RequireProfile", () => {
  beforeEach(() => mockGet.mockReset());

  it("renders the app when the user already has an MBTI", async () => {
    mockGet.mockResolvedValue({ name: "测试", mbti: "INTJ" });
    renderGuard();
    expect(await screen.findByText("HOME")).toBeTruthy();
  });

  it("redirects to onboarding when the MBTI is unset", async () => {
    mockGet.mockResolvedValue({ name: null, mbti: null });
    renderGuard();
    expect(await screen.findByText("ONBOARDING")).toBeTruthy();
  });
});
