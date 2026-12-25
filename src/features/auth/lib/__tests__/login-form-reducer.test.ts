import * as fc from "fast-check";
import { expect, it } from "vitest";
import { initLoginFormState, loginFormReducer, type LoginFormAction } from "../login-form-reducer";

const value = fc.string({ minLength: 1 });
const back: fc.Arbitrary<LoginFormAction> = fc.oneof(
  fc.record({ type: fc.constant("changeIdentifier" as const), value }),
  fc.constantFrom({ type: "resetToIdentifier" as const }, { type: "fullReset" as const })
);
const action: fc.Arbitrary<LoginFormAction> = fc.oneof(
  back,
  fc.record({ type: fc.constantFrom("setPassword" as const, "setConfirmPassword" as const, "setOtp" as const), value }),
  fc.record({
    type: fc.constant("setStep" as const),
    step: fc.constantFrom("identifier" as const, "password" as const, "otp" as const, "set-password" as const)
  }),
  fc.record({ type: fc.constant("advanceToOtp" as const), mustSetPassword: fc.boolean() })
);

it("never keeps a password or a code for another identifier", async () => {
  await fc.assert(
    fc.property(fc.boolean(), fc.array(action), back, (passwordSetup, actions, last) => {
      const state = [...actions, last].reduce(loginFormReducer, initLoginFormState(passwordSetup));
      expect(state).toMatchObject({ step: "identifier", password: "", confirmPassword: "", otp: "", mustSetPassword: false });
      if (last.type === "changeIdentifier") expect(state.identifier).toBe(last.value);
    })
  );
});
