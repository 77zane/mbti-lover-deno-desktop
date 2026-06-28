import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { ChatPage } from "./chat-page";

vi.mock("../../foundation/api/client", () => ({
  api: { targets: { messages: vi.fn(), chatStream: vi.fn() } },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const messages = vi.mocked(api.targets.messages);
const chatStream = vi.mocked(api.targets.chatStream);

function renderChat() {
  return render(
    <MemoryRouter initialEntries={["/targets/t1/chat"]}>
      <Routes>
        <Route path="/targets/:id/chat" element={<ChatPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ChatPage", () => {
  beforeEach(() => {
    messages.mockReset();
    chatStream.mockReset();
  });

  it("renders the conversation history", async () => {
    messages.mockResolvedValue([
      { id: "1", role: "user", content: "在吗", createdAt: new Date().toISOString() },
      { id: "2", role: "assistant", content: "在的", createdAt: new Date().toISOString() },
    ]);
    renderChat();
    expect(await screen.findByText("在吗")).toBeTruthy();
    expect(screen.getByText("在的")).toBeTruthy();
  });

  it("streams a reply (thinking + answer) on send", async () => {
    messages.mockResolvedValue([]);
    chatStream.mockImplementation(async function* () {
      yield { type: "reasoning", text: "想一下" };
      yield { type: "text", text: "你好呀" };
    });
    renderChat();
    await screen.findByPlaceholderText("说点什么…");

    fireEvent.change(screen.getByPlaceholderText("说点什么…"), { target: { value: "嗨" } });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));

    await waitFor(() => expect(chatStream).toHaveBeenCalledWith("t1", "嗨", expect.anything()));
    expect(await screen.findByText("你好呀")).toBeTruthy(); // streamed answer landed
  });
});
