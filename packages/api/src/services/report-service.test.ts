import { describe, expect, it } from "vitest";
import { InMemoryTargetReportRepository } from "../adapters/db/in-memory-target-report-repository";
import { FakeLLM } from "../adapters/llm/fake-llm";
import type { Target } from "../shared";
import { ReportService } from "./report-service";

const target: Target = {
  id: "t1",
  nickname: "小红",
  mbti: "ENFP",
  stage: "acquaintance",
  createdAt: new Date().toISOString(),
};

function make(reply = "REPORT") {
  const reports = new InMemoryTargetReportRepository();
  return { reports, svc: new ReportService(new FakeLLM(reply), reports) };
}

describe("ReportService", () => {
  it("has no report until one is generated", async () => {
    const { svc } = make();
    expect(await svc.get(target.id)).toBeNull();
  });

  it("generates, persists, and reads back the report", async () => {
    const { svc, reports } = make();

    const { report } = await svc.generate({ selfMbti: "INTJ", target });

    expect(report).toBe("REPORT");
    expect((await svc.get(target.id))?.content).toBe("REPORT"); // persisted + readable
    expect((await reports.get(target.id))?.content).toBe("REPORT");
  });

  it("clears the report (e.g. after an MBTI change) so it regenerates", async () => {
    const { svc } = make();
    await svc.generate({ selfMbti: "INTJ", target });

    await svc.clearForTarget(target.id);

    expect(await svc.get(target.id)).toBeNull();
  });
});
