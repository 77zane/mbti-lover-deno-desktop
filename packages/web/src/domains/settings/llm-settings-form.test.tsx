import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { LlmSettingsForm } from "./llm-settings-form";

vi.mock("../../foundation/api/client", () => ({
  api: { settings: { getLlm: vi.fn(), saveLlm: vi.fn(), testLlm: vi.fn() } },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const mockGet = vi.mocked(api.settings.getLlm);
const mockSave = vi.mocked(api.settings.saveLlm);

describe("LlmSettingsForm", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockSave.mockReset();
  });

  it("prefills baseURL/model and saves on submit", async () => {
    mockGet.mockResolvedValue({ baseURL: "https://a.co/v1", model: "m", hasApiKey: true });
    mockSave.mockResolvedValue({ baseURL: "https://b.co/v1", model: "m2", hasApiKey: true });
    render(<LlmSettingsForm />);

    const url = (await screen.findByLabelText("接口地址")) as HTMLInputElement;
    expect(url.value).toBe("https://a.co/v1");
    fireEvent.change(url, { target: { value: "https://b.co/v1" } });
    fireEvent.change(screen.getByLabelText("模型"), { target: { value: "m2" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({
        baseURL: "https://b.co/v1",
        apiKey: "",
        model: "m2",
      }),
    );
  });
});
