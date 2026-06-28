import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { OnboardingForm } from "./onboarding-form";

vi.mock("../../foundation/api/client", () => ({
  api: { profile: { get: vi.fn(), set: vi.fn() } },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const mockGet = vi.mocked(api.profile.get);
const mockSet = vi.mocked(api.profile.set);

function renderForm() {
  return render(
    <MemoryRouter initialEntries={["/onboarding"]}>
      <Routes>
        <Route path="/onboarding" element={<OnboardingForm />} />
        <Route path="/" element={<div>HOME</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("OnboardingForm", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockSet.mockReset();
  });

  it("saves the picked MBTI and goes to the hub", async () => {
    mockGet.mockResolvedValue({ mbti: null });
    mockSet.mockResolvedValue({ mbti: "ENFP" });
    renderForm();

    fireEvent.click(await screen.findByRole("button", { name: /ENFP/ }));
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(mockSet).toHaveBeenCalledWith({ mbti: "ENFP" }));
    expect(await screen.findByText("HOME")).toBeTruthy();
  });

  it("prefills the current MBTI when editing", async () => {
    mockGet.mockResolvedValue({ mbti: "INTJ" });
    renderForm();

    // Save is enabled immediately (a value is already selected), and saving keeps it.
    fireEvent.click(await screen.findByRole("button", { name: "保存" }));
    await waitFor(() => expect(mockSet).toHaveBeenCalledWith({ mbti: "INTJ" }));
  });
});
