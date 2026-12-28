import { createContext, useContext } from "react";

/**
 * On a phone a decision takes two touches in two places: the first marks the answer, the second
 * is the button under the page. Turning pages quickly can therefore never decide anything.
 */
export type ArmedChoice = { key: string; label: string; commit: () => void };

export const ChoiceArmContext = createContext<{
  armed: ArmedChoice | null;
  arm: (choice: ArmedChoice | null) => void;
} | null>(null);

export function useChoiceArm() {
  const context = useContext(ChoiceArmContext);
  return {
    isArmed: (key: string) => context?.armed?.key === key,
    choose: (choice: ArmedChoice) => {
      if (context) context.arm(choice);
      else choice.commit();
    },
  };
}
