import { useInfiniteQuery } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { useSession } from "@/modules/auth/use-session";
import { OptionRow } from "@/modules/search/components/OptionRow";
import { PackageSearchForm } from "@/modules/search/components/PackageSearchForm";
import { Message, Placeholders } from "@/modules/search/components/ResultsParts";
import { formatWeekday } from "@/modules/search/dates";
import { packageSearchParams, readPackageSearch, type PackageSearchParams } from "@/modules/search/package-search";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";
import { fonts } from "@/theme/fonts";

import { PackageCard } from "../components/PackageCard";
import { PackageFiltersSheet } from "../components/PackageFiltersSheet";
import { PackagesHeader } from "../components/PackagesHeader";
import { getPackageResults, noPackageFilters, placeName, type PackageSort } from "../package-results";

const sortOptions: { value: PackageSort; label: string }[] = [
  { value: "PRICE_LOW_TO_HIGH", label: "Price: Low to High" },
  { value: "PRICE_HIGH_TO_LOW", label: "Price: High to Low" },
  { value: "DURATION_LOW_TO_HIGH", label: "Shortest first" },
  { value: "DURATION_HIGH_TO_LOW", label: "Longest first" },
];

export function PackagesScreen() {
  const insets = useSafeAreaInsets();
  const { isSignedIn, isPartner } = useSession();
  const search = readPackageSearch(useLocalSearchParams<PackageSearchParams>());
  const [filters, setFilters] = useState(noPackageFilters);
  const [sort, setSort] = useState<PackageSort>("PRICE_LOW_TO_HIGH");
  const [sheet, setSheet] = useState<"filters" | "sort" | "edit" | null>(null);

  // White clock and battery on the dark header, only while this screen is on top.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  const params = packageSearchParams(search);
  const query = useInfiniteQuery({
    // Travel partners get their own prices, so guest results can't be reused after sign-in.
    queryKey: ["package-results", isSignedIn, isPartner, params, filters, sort],
    queryFn: ({ pageParam, signal }) => getPackageResults({ search, filters, sort }, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextPage,
  });
  const { data, error, isPending, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage } = query;

  const packages = data?.pages.flatMap((page) => page.packages) ?? [];
  const found = count(data?.pages[0].total ?? 0, "package");
  const filterCount = filters.stars.length + (filters.budget ? 1 : 0) + (filters.duration ? 1 : 0);
  const { travellers } = search;
  const guests = count(travellers.adults + travellers.childAges.length, "guest");

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <PackagesHeader
        from={placeName(search.from.name)}
        to={placeName(search.to?.name) || "All destinations"}
        about={`${formatWeekday(search.date)} · ${guests} · ${count(travellers.rooms, "room")}`}
        onEdit={() => setSheet("edit")}
        chips={[
          {
            icon: "sort",
            text: "Sort",
            name: `Sort by: ${sortOptions.find(({ value }) => value === sort)?.label}`,
            onPress: () => setSheet("sort"),
          },
          { text: filterCount ? `Filters (${filterCount})` : "Filters", active: filterCount > 0, onPress: () => setSheet("filters") },
          { text: filters.budget?.label ?? "Budget", active: !!filters.budget, onPress: () => setSheet("filters") },
          { text: filters.duration?.label ?? "Duration", active: !!filters.duration, onPress: () => setSheet("filters") },
          {
            text: filters.stars.length ? `${[...filters.stars].sort().join(", ")} star` : "Hotel stars",
            active: filters.stars.length > 0,
            onPress: () => setSheet("filters"),
          },
        ]}
      />
      <View style={styles.body}>
        <FlatList
          data={packages}
          keyExtractor={({ id }) => id}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <PackageCard
                trip={item}
                travellers={guests}
                onPress={() => router.push({ pathname: "/package-details", params: { ...params, packageId: item.id } })}
              />
            </View>
          )}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          onEndReached={() => {
            if (hasNextPage && !isFetching && !isFetchNextPageError) query.fetchNextPage();
          }}
          ListHeaderComponent={
            <Text style={styles.found} accessibilityLiveRegion="polite">
              {isPending ? "Finding packages…" : data ? found : "Packages"}
            </Text>
          }
          ListEmptyComponent={
            isPending ? (
              <Placeholders />
            ) : error ? (
              <Message title="Could not load packages" text={error.message}>
                <Button label="Try again" variant="outline" loading={isFetching} onPress={() => query.refetch()} />
              </Message>
            ) : filterCount ? (
              <Message title="No matching packages" text="Try clearing your filters.">
                <Button label="Clear filters" variant="outline" onPress={() => setFilters(noPackageFilters)} />
              </Message>
            ) : (
              <Message title="No packages available" text="Try a later departure date or another destination.">
                <Button label="Edit search" variant="outline" onPress={() => setSheet("edit")} />
              </Message>
            )
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator style={styles.more} color={colors.action} />
            ) : isFetchNextPageError ? (
              <Message title="Could not load more packages" text={error?.message ?? ""}>
                <Button label="Try again" variant="outline" onPress={() => query.fetchNextPage()} />
              </Message>
            ) : undefined
          }
        />
      </View>
      {sheet === "filters" ? (
        <PackageFiltersSheet
          filters={filters}
          onChange={setFilters}
          showLabel={data ? `Show ${found}` : "Show results"}
          loading={isPending}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "sort" ? (
        <BottomSheet title="Sort by" onClose={() => setSheet(null)}>
          {sortOptions.map(({ value, label }) => (
            <OptionRow
              key={value}
              role="radio"
              label={label}
              selected={value === sort}
              onPress={() => {
                setSort(value);
                setSheet(null);
              }}
            />
          ))}
        </BottomSheet>
      ) : null}
      {sheet === "edit" ? (
        <BottomSheet title="Edit search" onClose={() => setSheet(null)}>
          <PackageSearchForm
            initial={search}
            onSearch={(next) => {
              setSheet(null);
              setFilters(noPackageFilters);
              router.setParams(packageSearchParams(next));
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { flex: 1, backgroundColor: colors.canvas },
  item: { marginHorizontal: 16, marginBottom: 16 },
  found: { paddingHorizontal: 16, paddingVertical: 14, fontFamily: fonts.extrabold, fontSize: 16, color: colors.text },
  more: { marginVertical: 16 },
});
