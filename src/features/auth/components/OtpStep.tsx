import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { maskIdentifier } from "@/lib/lastAuthMethod";
import { ResendOtp } from "./ResendOtp";
import type { UseResendTimerReturn } from "@/features/auth/hooks/useResendTimer";

const EXPECTED_OTP_LENGTH = 6;

interface OtpStepProps {
  label: string;
  submitLabel: string;
  otp: string;
  /** Where the code went. Shown masked. */
  identifier: string;
  submitting: boolean;
  resendTimer: UseResendTimerReturn;
  resending: boolean;
  onOtpChange: (value: string) => void;
  onBack: () => void;
  onSubmit: () => void;
  onResend: () => void;
}

export function OtpStep({
  label,
  submitLabel,
  otp,
  identifier,
  submitting,
  resendTimer,
  resending,
  onOtpChange,
  onBack,
  onSubmit,
  onResend,
}: OtpStepProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <Input
        label={label}
        placeholder={`${EXPECTED_OTP_LENGTH}-digit code`}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={EXPECTED_OTP_LENGTH}
        value={otp}
        onChange={(e) => onOtpChange(e.target.value.replace(/\D/g, "").slice(0, EXPECTED_OTP_LENGTH))}
        className="mt-4"
        autoFocus
        helperText={`Sent to ${maskIdentifier(identifier)}`}
      />
      <div className="mt-4 flex gap-3">
        <Button type="button" variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button
          type="submit"
          className="flex-1"
          loading={submitting}
          disabled={otp.length < EXPECTED_OTP_LENGTH}
        >
          {submitLabel}
        </Button>
      </div>
      <ResendOtp timer={resendTimer} onResend={onResend} loading={resending} />
    </form>
  );
}
