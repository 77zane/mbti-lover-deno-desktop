import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { HubPage } from "./hub-page";

vi.mock("../../foundation/api/client", () => ({
  api: {
    targets: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
  },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const t = (id: string, nickname: string) => ({
  id,
  nickname,
  mbti: "ENFP" as const,
  stage: "acquaintance" as const,
  createdAt: new Date().toISOString(),
});

const list = vi.mocked(api.targets.list);
const create = vi.mocked(api.targets.create);
const remove = vi.mocked(api.targets.remove);

function renderHub() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<HubPage />} />
        <Route path="/targets/:id/report" element={<div>REPORT PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("HubPage", () => {
  beforeEach(() => {
    list.mockReset();
    create.mockReset();
    remove.mockReset();
  });

  it("lists the user's targets", async () => {
    list.mockResolvedValue([t("1", "小红"), t("2", "小蓝")]);
    renderHub();
    expect(await screen.findByText("小红")).toBeTruthy();
    expect(screen.getByText("小蓝")).toBeTruthy();
  });

  it("shows an empty state when there are no targets", async () => {
    list.mockResolvedValue([]);
    renderHub();
    expect(await screen.findByText(/还没有心动对象/)).toBeTruthy();
  });

  it("creates a target through the add dialog", async () => {
    list.mockResolvedValue([]);
    create.mockResolvedValue(t("9", "小绿") as never);
    renderHub();
    await screen.findByText(/还没有心动对象/);

    fireEvent.click(screen.getByRole("button", { name: "+ 添加对象" }));
    fireEvent.change(screen.getByLabelText("对方昵称"), { target: { value: "小绿" } });
    fireEvent.click(screen.getByRole("button", { name: /INFP/ }));
    fireEvent.click(screen.getByRole("button", { name: "添加" }));

    await waitFor(() => expect(create).toHaveBeenCalledWith({ nickname: "小绿", mbti: "INFP" }));
  });

  it("navigates to the report page from the row", async () => {
    list.mockResolvedValue([t("1", "小红")]);
    renderHub();

    fireEvent.click(await screen.findByRole("button", { name: "报告" }));

    expect(await screen.findByText("REPORT PAGE")).toBeTruthy();
  });

  it("deletes a target after confirming", async () => {
    list.mockResolvedValue([t("1", "小红")]);
    remove.mockResolvedValue(undefined);
    renderHub();
    fireEvent.click(await screen.findByRole("button", { name: "删除" }));

    // Confirm dialog → the destructive "删除" button.
    const confirm = screen.getAllByRole("button", { name: "删除" }).at(-1);
    fireEvent.click(confirm as HTMLElement);

    await waitFor(() => expect(remove).toHaveBeenCalledWith("1"));
  });
});
