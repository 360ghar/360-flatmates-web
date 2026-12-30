import type { SearchFilters } from "@/lib/api/types";
import type { AlertFormState } from "@/features/alerts/components/AlertFormModal";

export const EMPTY_FORM: AlertFormState = {
  name: "",
  city: "",
  locality: "",
  priceMin: "",
  priceMax: "",
};

/** `base` with the form's fields in place of its own. Filters the form does not show, such as bedrooms, stay. */
export function buildFilters(form: AlertFormState, base: SearchFilters): SearchFilters {
  const min = form.priceMin.trim();
  const max = form.priceMax.trim();
  return {
    ...base,
    city: form.city.trim() || undefined,
    locality: form.locality.trim() || undefined,
    price_min: min ? Number(min) : undefined,
    price_max: max ? Number(max) : undefined,
  };
}

export function formFromFilters(name: string, filters: SearchFilters): AlertFormState {
  return {
    name,
    city: filters.city ?? "",
    locality: filters.locality ?? "",
    priceMin: filters.price_min !== undefined ? String(filters.price_min) : "",
    priceMax: filters.price_max !== undefined ? String(filters.price_max) : "",
  };
}
