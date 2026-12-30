import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { PASSWORD_POLICY_HELPER_TEXT } from "@/features/auth/lib/password-policy";

interface SetPasswordStepProps {
  passwordLabel: string;
  submitLabel: string;
  password: string;
  confirmPassword: string;
  submitting: boolean;
  onPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  onSubmit: () => void;
}

export function SetPasswordStep({
  passwordLabel,
  submitLabel,
  password,
  confirmPassword,
  submitting,
  onPasswordChange,
  onConfirmPasswordChange,
  onSubmit,
}: SetPasswordStepProps) {
  return (
    <form
      className="mt-4 flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <PasswordInput
        label={passwordLabel}
        placeholder="Min 8 characters"
        autoComplete="new-password"
        value={password}
        onChange={(e) => onPasswordChange(e.target.value)}
        autoFocus
        helperText={PASSWORD_POLICY_HELPER_TEXT}
      />
      <PasswordInput
        label="Confirm password"
        placeholder="Re-enter password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => onConfirmPasswordChange(e.target.value)}
      />
      <Button
        type="submit"
        fullWidth
        className="mt-1"
        loading={submitting}
        disabled={!password || !confirmPassword}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
