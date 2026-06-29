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

  it("saves the name + picked MBTI and goes to the hub", async () => {
    mockGet.mockResolvedValue({ name: null, mbti: null });
    mockSet.mockResolvedValue({ name: "小明", mbti: "ENFP" });
    renderForm();

    fireEvent.change(await screen.findByLabelText("你的名字"), { target: { value: "小明" } });
    fireEvent.click(screen.getByRole("button", { name: /ENFP/ }));
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(mockSet).toHaveBeenCalledWith({ name: "小明", mbti: "ENFP" }));
    expect(await screen.findByText("HOME")).toBeTruthy();
  });

  it("trims the name before saving", async () => {
    mockGet.mockResolvedValue({ name: null, mbti: null });
    mockSet.mockResolvedValue({ name: "小红", mbti: "ENFP" });
    renderForm();

    fireEvent.change(await screen.findByLabelText("你的名字"), { target: { value: "  小红  " } });
    fireEvent.click(screen.getByRole("button", { name: /ENFP/ }));
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(mockSet).toHaveBeenCalledWith({ name: "小红", mbti: "ENFP" }));
  });

  it("prefills the current name + MBTI when editing", async () => {
    mockGet.mockResolvedValue({ name: "阿强", mbti: "INTJ" });
    renderForm();

    // Save is enabled immediately (name + MBTI already filled), and saving keeps them.
    fireEvent.click(await screen.findByRole("button", { name: "保存" }));
    await waitFor(() => expect(mockSet).toHaveBeenCalledWith({ name: "阿强", mbti: "INTJ" }));
  });
});
