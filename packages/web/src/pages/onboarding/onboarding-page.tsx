import { OnboardingForm } from "../../domains/profile/onboarding-form";

export function OnboardingPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6">
        <h1 className="text-center font-semibold text-lg">选择你的 MBTI</h1>
        <p className="mt-1 text-center text-neutral-500 text-sm">
          先告诉我你的人格类型,用于后续的兼容分析与陪伴。
        </p>
        <div className="mt-5">
          <OnboardingForm />
        </div>
      </div>
    </div>
  );
}
