import { useMemo } from "react";
import { useCatalogs } from "@/hooks/queries/useCatalogs";
import { ChoiceField } from "@/components/ui/ChoiceChips";
import { lifestyleOptions, type DrinkingType, type SmokingType } from "@/lib/data";
import type { OnboardingDraft } from "@/lib/schemas/onboarding";
import type { CatalogEntry } from "@/lib/api/types";

/**
 * Extract a flat list of option values from a catalog entry whose payload is
 * either a raw string array or `{ items: [{ id, label }] }` (the shape the
 * flatmates lifestyle catalogs ship). Returns null when the payload cannot
 * be interpreted, so callers fall back to the domain constants.
 */
function catalogOptionValues(entry: CatalogEntry | undefined): readonly string[] | null {
  if (!entry) return null;
  const payload = entry.payload as unknown;
  const items =
    Array.isArray(payload)
      ? (payload as unknown[])
      : typeof payload === "object" && payload !== null &&
          Array.isArray((payload as { items?: unknown }).items)
        ? ((payload as { items: unknown[] }).items)
        : null;
  if (!items) return null;
  const values = items
    .map((item) => {
      if (typeof item === "string") return item;
      if (typeof item === "object" && item !== null) {
        const candidate = (item as { id?: unknown }).id ?? (item as { value?: unknown }).value;
        return typeof candidate === "string" ? candidate : null;
      }
      return null;
    })
    .filter((value): value is string => Boolean(value));
  return values.length > 0 ? values : null;
}

function optionLabel(
  values: readonly string[],
  fallback: readonly { value: string; label: string }[]
): { value: string; label: string }[] {
  return values.map((value) => ({
    value,
    label: fallback.find((o) => o.value === value)?.label ?? value
  }));
}

export function OnboardingSmokingDrinkingStep({
  lifestyle,
  patchDraft
}: {
  lifestyle: OnboardingDraft["lifestyle"];
  patchDraft: (patch: Partial<OnboardingDraft>) => void;
}) {
  const { data: catalogs } = useCatalogs();

  const smokingOptions = useMemo(() => {
    const options = lifestyleOptions("smoking");
    const catalog = catalogOptionValues(
      catalogs?.find((c) => c.key === "flatmates_smoking_options")
    );
    return optionLabel(catalog ?? options.map((o) => o.value), options);
  }, [catalogs]);

  const drinkingOptions = useMemo(() => {
    const options = lifestyleOptions("drinking");
    const catalog = catalogOptionValues(
      catalogs?.find((c) => c.key === "flatmates_drinking_options")
    );
    return optionLabel(catalog ?? options.map((o) => o.value), options);
  }, [catalogs]);

  return (
    <>
      <h2 className="text-h2 text-ink">Smoking and drinking</h2>
      <div className="flex flex-col gap-6">
        <ChoiceField
          legend="Do you smoke?"
          options={smokingOptions as ReadonlyArray<{ value: SmokingType; label: string }>}
          value={lifestyle?.smoking}
          onValueChange={(smoking) => patchDraft({ lifestyle: { ...lifestyle, smoking } })}
        />
        <ChoiceField
          legend="How often do you drink?"
          options={drinkingOptions as ReadonlyArray<{ value: DrinkingType; label: string }>}
          value={lifestyle?.drinking}
          onValueChange={(drinking) => patchDraft({ lifestyle: { ...lifestyle, drinking } })}
        />
      </div>
    </>
  );
}
