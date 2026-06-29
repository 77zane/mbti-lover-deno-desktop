import { OnboardingForm } from "../../domains/profile/onboarding-form";

export function OnboardingPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6">
        <h1 className="text-center font-semibold text-lg">完善你的资料</h1>
        <p className="mt-1 text-center text-neutral-500 text-sm">
          填写你的名字与 MBTI,用于后续的兼容分析与陪伴。
        </p>
        <div className="mt-5">
          <OnboardingForm />
        </div>
      </div>
    </div>
  );
}
