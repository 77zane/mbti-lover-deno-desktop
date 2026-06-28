import type { LLMPort } from "../domain/llm";
import type { TargetReport, TargetReportRepository } from "../domain/target-report";
import { buildCompatibilityReportPrompt } from "../prompts/compatibility-report";
import type { Mbti, Target } from "../shared";

/**
 * Generates a compatibility report — the initial version of the relationship 画像.
 * Orchestration only: build the prompt (prompts/ layer) then call the LLM port.
 * Data fetching + authorization happen in the route; this stays trivially testable.
 *
 * The report is a standalone snapshot of the MBTI pairing — persisted so the detail
 * view shows it without re-spending tokens, and cleared when an MBTI changes (so it's
 * regenerated against the new types). It is intentionally NOT mixed into the chat
 * memory, which holds MBTI-independent relationship facts.
 */
export class ReportService {
  constructor(
    private readonly llm: LLMPort,
    private readonly reports: TargetReportRepository,
  ) {}

  /** The stored report, or null if one hasn't been generated yet. */
  get(targetId: string): Promise<TargetReport | null> {
    return this.reports.get(targetId);
  }

  async generate(input: { selfMbti: Mbti; target: Target }): Promise<{ report: string }> {
    const messages = buildCompatibilityReportPrompt({
      selfMbti: input.selfMbti,
      targetMbti: input.target.mbti,
      nickname: input.target.nickname,
    });
    const report = await this.llm.complete(messages);
    await this.reports.save(input.target.id, report);
    return { report };
  }

  /** Drop a target's report so it's regenerated (e.g. after an MBTI change). */
  clearForTarget(targetId: string): Promise<void> {
    return this.reports.remove(targetId);
  }
}
