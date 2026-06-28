import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { ReportPanel } from "./report-panel";

vi.mock("../../foundation/api/client", () => ({
  api: { targets: { report: vi.fn(), generateReport: vi.fn() } },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const report = vi.mocked(api.targets.report);
const generateReport = vi.mocked(api.targets.generateReport);

describe("ReportPanel", () => {
  beforeEach(() => {
    report.mockReset();
    generateReport.mockReset();
  });

  it("renders the stored report as markdown", async () => {
    report.mockResolvedValue({ report: "## 契合度\n你们很合拍" });
    render(<ReportPanel targetId="t1" />);
    expect(await screen.findByText("契合度")).toBeTruthy(); // markdown heading
    expect(screen.getByText("你们很合拍")).toBeTruthy();
  });

  it("offers generation when there's no report, then shows it", async () => {
    report.mockResolvedValue({ report: null });
    generateReport.mockResolvedValue({ report: "# 新报告" });
    render(<ReportPanel targetId="t1" />);

    fireEvent.click(await screen.findByRole("button", { name: "生成兼容报告" }));

    await waitFor(() => expect(generateReport).toHaveBeenCalledWith("t1"));
    expect(await screen.findByText("新报告")).toBeTruthy();
  });

  it("prompts to configure the model when generation returns 409", async () => {
    const { ApiError } = await import("@mbti/client");
    report.mockResolvedValue({ report: null });
    generateReport.mockRejectedValue(new ApiError(409));
    render(
      <MemoryRouter>
        <ReportPanel targetId="t1" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "生成兼容报告" }));
    expect(await screen.findByText(/配置模型/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /设置/ })).toBeTruthy();
  });
});
