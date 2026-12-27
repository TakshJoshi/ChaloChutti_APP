import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { ListingCard } from "@/components/ListingCard";
import { useSession } from "@/modules/auth/use-session";
import { getPopularHotels } from "@/modules/home/listings";
import { HotelSearchForm } from "@/modules/search/components/HotelSearchForm";
import { OptionRow } from "@/modules/search/components/OptionRow";
import { ResultsHeader } from "@/modules/search/components/ResultsHeader";
import { Message, Placeholders, ResultsControls } from "@/modules/search/components/ResultsParts";
import { formatShortDay } from "@/modules/search/dates";
import {
  hotelSearchParams,
  readHotelSearch,
  type HotelSearch,
  type HotelSearchParams,
} from "@/modules/search/hotel-search";
import { count } from "@/modules/search/travellers";
import { colors } from "@/theme/colors";

import { FiltersSheet } from "../components/FiltersSheet";
import { HotelCard } from "../components/HotelCard";
import { getHotelResults, noFilters, type HotelResult, type HotelSort } from "../hotel-results";

const sortOptions: { value: HotelSort; label: string }[] = [
  { value: "POPULARITY", label: "Popularity" },
  { value: "PRICE_ASC", label: "Price: Low to High" },
  { value: "PRICE_DESC", label: "Price: High to Low" },
  { value: "RATING_DESC", label: "Highest Guest Rating" },
  { value: "PRICE_ASC_RATING_DESC", label: "Best Value" },
];

export function HotelsScreen() {
  const insets = useSafeAreaInsets();
  const search = readHotelSearch(useLocalSearchParams<HotelSearchParams>());

  // White clock and battery on the dark header, only while this screen is on top.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle("dark");
    }, []),
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.body}>{search ? <SearchResults search={search} /> : <PopularHotels />}</View>
    </View>
  );
}

function SearchResults({ search }: { search: HotelSearch }) {
  const insets = useSafeAreaInsets();
  const { isSignedIn, isPartner } = useSession();
  const [filters, setFilters] = useState(noFilters);
  const [chosenSort, setSort] = useState<HotelSort | null>(null);
  const [sheet, setSheet] = useState<"filters" | "sort" | "edit" | null>(null);

  // Searching for one hotel by name lists it first, until another order is chosen.
  const byName = search.place.type === "HOTEL";
  const sort = chosenSort ?? (byName ? null : "POPULARITY");
  const sortLabel = sortOptions.find(({ value }) => value === sort)?.label ?? "Best match";
  const filterCount = filters.stars.length + (filters.price ? 1 : 0) + (filters.type ? 1 : 0);

  const query = useInfiniteQuery({
    // Travel partners get their own prices, so guest results can't be reused after sign-in.
    queryKey: ["hotel-results", isSignedIn, isPartner, hotelSearchParams(search), filters, sort],
    queryFn: ({ pageParam, signal }) => getHotelResults({ search, filters, sort }, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextPage,
  });
  const { data, error, isPending, isFetching, isFetchingNextPage, isFetchNextPageError, hasNextPage } = query;

  const hotels = data?.pages.flatMap((page) => page.hotels) ?? [];
  const total = data?.pages[0].total ?? null;
  const found =
    total === null && hasNextPage
      ? `${hotels.length}+ properties`
      : count(total ?? hotels.length, "property", "properties");
  const title = isPending ? "Finding properties…" : data ? found : "Properties";

  const openDetails = (hotel: HotelResult) =>
    router.push({
      pathname: "/hotel-details",
      params: { ...hotelSearchParams(search), hotelId: hotel.id, name: hotel.name },
    });

  return (
    <>
      <FlatList
        data={hotels}
        keyExtractor={(hotel) => hotel.id}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <HotelCard hotel={item} onPress={() => openDetails(item)} />
          </View>
        )}
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        onEndReached={() => {
          if (hasNextPage && !isFetching && !isFetchNextPageError) query.fetchNextPage();
        }}
        ListHeaderComponent={
          <>
            <ResultsHeader
              title={byName ? search.place.name : `Hotels in ${search.place.name}`}
              search={{
                dates: `${formatShortDay(search.checkIn)} – ${formatShortDay(search.checkOut)}`,
                travellers: search.travellers,
              }}
              onEdit={() => setSheet("edit")}
            />
            <ResultsControls
              title={title}
              filterCount={filterCount}
              sortLabel={sortLabel}
              onFilters={() => setSheet("filters")}
              onSort={() => setSheet("sort")}
            />
          </>
        }
        ListEmptyComponent={
          isPending ? (
            <Placeholders />
          ) : error ? (
            <Message title="Could not load hotels" text={error.message}>
              <Button label="Try again" variant="outline" loading={isFetching} onPress={() => query.refetch()} />
            </Message>
          ) : filterCount ? (
            <Message title="No matching properties" text="Try clearing your filters.">
              <Button label="Clear filters" variant="outline" onPress={() => setFilters(noFilters)} />
            </Message>
          ) : (
            <Message title="No properties available" text="Try other dates or another destination.">
              <Button label="Edit search" variant="outline" onPress={() => setSheet("edit")} />
            </Message>
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator style={styles.more} color={colors.action} />
          ) : isFetchNextPageError ? (
            <Message title="Could not load more hotels" text={error?.message ?? ""}>
              <Button label="Try again" variant="outline" onPress={() => query.fetchNextPage()} />
            </Message>
          ) : undefined
        }
      />
      {sheet === "filters" ? (
        <FiltersSheet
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
          <HotelSearchForm
            initial={search}
            onSearch={(next) => {
              setSheet(null);
              setFilters(noFilters);
              setSort(null);
              router.setParams(hotelSearchParams(next));
            }}
          />
        </BottomSheet>
      ) : null}
    </>
  );
}

/** "View all" on Home: the API can't search without a place, so list its picks. */
function PopularHotels() {
  const insets = useSafeAreaInsets();
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["popular-hotels"],
    queryFn: ({ signal }) => getPopularHotels(signal),
  });
  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(listing) => listing.key}
      renderItem={({ item }) => (
        <View style={styles.item}>
          <ListingCard listing={item} />
        </View>
      )}
      contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      ListHeaderComponent={
        <View style={styles.popularHeader}>
          <ResultsHeader title="Popular hotels" />
        </View>
      }
      ListEmptyComponent={
        error ? (
          <Message title="Could not load hotels" text={error.message}>
            <Button label="Try again" variant="outline" loading={isFetching} onPress={() => refetch()} />
          </Message>
        ) : data ? (
          <Message title="No hotels to show" text="Search for a destination on the home screen." />
        ) : (
          <Placeholders />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy },
  body: { flex: 1, backgroundColor: colors.canvas },
  popularHeader: { marginBottom: 20 },
  item: { marginHorizontal: 16, marginBottom: 16 },
  more: { marginVertical: 16 },
});
