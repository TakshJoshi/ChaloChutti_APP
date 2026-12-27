import { FilterGroup, FiltersFrame } from "@/modules/search/components/FiltersFrame";
import { OptionRow } from "@/modules/search/components/OptionRow";

import { noFilters, priceBands, propertyTypes, type HotelFilters } from "../hotel-results";

const STARS = [3, 4, 5];

type FiltersSheetProps = {
  filters: HotelFilters;
  onChange: (filters: HotelFilters) => void;
  /** Label for the button that closes the sheet, e.g. "Show 4 properties". */
  showLabel: string;
  loading: boolean;
  onClose: () => void;
};

/** Results behind the sheet update as options are tapped. */
export function FiltersSheet({ filters, onChange, showLabel, loading, onClose }: FiltersSheetProps) {
  const { price, type, stars } = filters;
  return (
    <FiltersFrame showLabel={showLabel} loading={loading} onClear={() => onChange(noFilters)} onClose={onClose}>
        <FilterGroup title="Price per night">
          {priceBands.map((band) => (
            <OptionRow
              key={band.label}
              role="radio"
              label={band.label}
              selected={band === price}
              onPress={() => onChange({ ...filters, price: band === price ? null : band })}
            />
          ))}
        </FilterGroup>
        <FilterGroup title="Star category">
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
        <FilterGroup title="Property type">
          {propertyTypes.map(({ value, label }) => (
            <OptionRow
              key={value}
              role="radio"
              label={label}
              selected={value === type}
              onPress={() => onChange({ ...filters, type: value === type ? null : value })}
            />
          ))}
        </FilterGroup>
    </FiltersFrame>
  );
}
