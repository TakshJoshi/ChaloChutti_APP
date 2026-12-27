import { FilterGroup, FiltersFrame } from "@/modules/search/components/FiltersFrame";
import { OptionRow } from "@/modules/search/components/OptionRow";

import { budgets, durations, noPackageFilters, type PackageFilters } from "../package-results";

const STARS = [3, 4, 5];

type PackageFiltersSheetProps = {
  filters: PackageFilters;
  onChange: (filters: PackageFilters) => void;
  showLabel: string;
  loading: boolean;
  onClose: () => void;
};

/** Results behind the sheet update as options are tapped. */
export function PackageFiltersSheet({ filters, onChange, ...frame }: PackageFiltersSheetProps) {
  const { budget, duration, stars } = filters;
  return (
    <FiltersFrame {...frame} onClear={() => onChange(noPackageFilters)}>
      <FilterGroup title="Total price for your group">
        {budgets.map((band) => (
          <OptionRow
            key={band.label}
            role="radio"
            label={band.label}
            selected={band === budget}
            onPress={() => onChange({ ...filters, budget: band === budget ? null : band })}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Length">
        {durations.map((length) => (
          <OptionRow
            key={length.label}
            role="radio"
            label={length.label}
            selected={length === duration}
            onPress={() => onChange({ ...filters, duration: length === duration ? null : length })}
          />
        ))}
      </FilterGroup>
      <FilterGroup title="Hotel stars">
        {STARS.map((star) => (
          <OptionRow
            key={star}
            role="checkbox"
            label={`${star} star`}
            selected={stars.includes(star)}
            onPress={() =>
              onChange({
                ...filters,
                stars: stars.includes(star) ? stars.filter((old) => old !== star) : [...stars, star].sort(),
              })
            }
          />
        ))}
      </FilterGroup>
    </FiltersFrame>
  );
}
