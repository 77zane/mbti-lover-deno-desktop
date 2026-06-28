// Test-facing entry: fakes that let consumers (e.g. @mbti/client's integration
// tests) build a fully working app via DI without a database or Better Auth.
export { FakeAuth } from "./adapters/auth/fake-auth";
export { InMemoryAppConfigRepository } from "./adapters/db/in-memory-app-config-repository";
export { InMemoryMessageRepository } from "./adapters/db/in-memory-message-repository";
export { InMemoryTargetMemoryRepository } from "./adapters/db/in-memory-target-memory-repository";
export { InMemoryTargetReportRepository } from "./adapters/db/in-memory-target-report-repository";
export { InMemoryTargetRepository } from "./adapters/db/in-memory-target-repository";
export { InMemoryUserProfileRepository } from "./adapters/db/in-memory-user-profile-repository";
export { FakeEmail } from "./adapters/email/fake-email";
export { FakeLLM } from "./adapters/llm/fake-llm";
export { ConfigurableLLM } from "./adapters/llm/configurable-llm";
export { FakeLlmProbe } from "./adapters/llm/fake-llm-probe";
