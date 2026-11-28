package com.stadium.inventory.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.AssertionsForClassTypes.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class StadiumTest {

    static final Map<Tier, BigDecimal> PRICES = Map.of(
            Tier.CLUB_PREMIUM, new BigDecimal("650.00"),
            Tier.VIP_1, new BigDecimal("320.00"),
            Tier.VIP_2, new BigDecimal("180.00"),
            Tier.STANDARD, new BigDecimal("90.00"));

    private final SeatMap seatMap = Stadium.seatMapFor(1, PRICES);

    private Block block(String id) {
        return seatMap.blocks().stream().filter(b -> b.id().equals(id)).findFirst().orElseThrow();
    }


    @ParameterizedTest
    @ValueSource(strings = {"214-R07-12", "101-R01-01", "101-R01-18", "101-R24-24", "340-R28-30"})
    void containsARealSeat(String seatId) {
        assertThat(seatMap.contains(seatId)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"214-R13-01", "101-R01-19", "999-R01-01", "214-R00-01", "214-R07-00",
            "214-R07-5", "214-R7-05", "W-S03-R07-12", "214-R07-12 ", "214-R07-12\n", ""})
    void doesNotContain(String seatId) {
        assertThat(seatMap.contains(seatId)).isFalse();
    }

    @Test
    void hasFortyBlocksOnEachLevel() {
        assertThat(seatMap.blocks()).hasSize(120);
        assertThat(seatMap.blocks().stream().collect(Collectors.groupingBy(Block::level, Collectors.counting())))
                .containsOnly(Map.entry(Level.LOWER, 40L), Map.entry(Level.CLUB, 40L), Map.entry(Level.UPPER, 40L));
        assertThat(seatMap.blocks()).extracting(Block::id).doesNotHaveDuplicates();
        assertThat(seatMap.blocks().get(0).id()).isEqualTo("101");
        assertThat(seatMap.blocks().get(39).id()).isEqualTo("140");
        assertThat(seatMap.blocks().get(40).id()).isEqualTo("201");
        assertThat(seatMap.blocks().get(119).id()).isEqualTo("340");
    }
    @Test
    void rowsGrowEvenlyFromFrontToBack() {
        assertThat(block("101").rowSeats()).containsExactly(
                18, 18, 19, 19, 19, 19, 20, 20, 20, 20, 21, 21,
                21, 21, 22, 22, 22, 22, 23, 23, 23, 23, 24, 24);
        assertThat(block("214").rowSeats()).containsExactly(22, 22, 23, 23, 23, 23, 24, 24, 24, 24, 25, 25);
        assertThat(block("301").rowSeats()).hasSize(28).startsWith(22).endsWith(30);
    }

    @ParameterizedTest
    @CsvSource({"101, 504", "214, 282", "301, 728"})
    void seatsPerBlock(String id, int seats) {
        assertThat(block(id).seatCount()).isEqualTo(seats);
    }

    @Test
    void holds60560Seats() {
        assertThat(seatMap.seatCount()).isEqualTo(60_560);
    }
    @ParameterizedTest
    @CsvSource({
            "101, 0, WEST", "112, 11, WEST", "113, 12, NORTH", "120, 19, NORTH",
            "121, 20, EAST", "132, 31, EAST", "133, 32, SOUTH", "140, 39, SOUTH"})
    void blocksGoRoundTheBowl(String id, int position, Side side) {
        assertThat(block(id).position()).isEqualTo(position);
        assertThat(block(id).side()).isEqualTo(side);
    }

    @ParameterizedTest
    @CsvSource({
            "206, CLUB_PREMIUM", "202, VIP_1", "203, CLUB_PREMIUM",
            "210, CLUB_PREMIUM", "211, VIP_1", "214, VIP_2",
            "101, VIP_2", "103, VIP_1", "117, STANDARD",
            "301, VIP_2", "306, VIP_2", "317, STANDARD"})
    void tierFollowsThePosition(String id, Tier tier) {
        assertThat(block(id).tier()).isEqualTo(tier);
    }

    @ParameterizedTest
    @CsvSource({"CLUB_PREMIUM, 16", "VIP_1, 24", "VIP_2, 48", "STANDARD, 32"})
    void hasThisManyBlocksOfEachTier(Tier tier, int blocks) {
        assertThat(seatMap.blocks()).filteredOn(b -> b.tier() == tier).hasSize(blocks);
    }
    @ParameterizedTest
    @CsvSource({"206, 650.00", "202, 320.00", "214, 180.00", "117, 90.00"})
    void everyBlockCarriesTheBasePriceOfItsTier(String id, BigDecimal price) {
        assertThat(block(id).basePrice()).isEqualByComparingTo(price);
    }

    @Test
    void keepsItsOwnCopyOfTheRows() {
        // 1. Create a MUTABLE list (ArrayList) with [22, 23]
        List<Integer> rows = new ArrayList<>(List.of(22, 23));

        // 2. Pass that mutable list into Block
        Block block = new Block("214", Level.CLUB, 13, Side.NORTH, Tier.VIP_2, new BigDecimal("180.00"), rows);

        // 3. "Play the bad guy": mutate the original list AFTER Block was created
        rows.set(0, 99);

        // 4. Verify Block was NOT affected and still has [22, 23]
        assertThat(block.rowSeats()).containsExactly(22, 23);
    }

    @Test
    void sameStadiumEveryTime() {
        assertThat(Stadium.seatMapFor(1, PRICES).blocks()).isEqualTo(seatMap.blocks());
    }

    @ParameterizedTest
    @CsvSource({
            "101-R01-01, 0", "101-R01-18, 17", "101-R02-01, 18",
            "214-R07-12, 147", "101-R24-24, 503", "340-R28-30, 727"})
    void givesThePlaceOfASeatInItsBlock(String seatId, int offset) {
        assertThat(seatMap.offsetOf(seatId)).isEqualTo(offset);
    }

    @Test
    void refusesToLocateASeatThatDoesNotExist() {
        assertThatThrownBy(() -> seatMap.offsetOf("214-R13-01"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("214-R13-01");
    }

}