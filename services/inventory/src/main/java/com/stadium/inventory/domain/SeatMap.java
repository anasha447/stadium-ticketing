package com.stadium.inventory.domain;

import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public record SeatMap(long matchId, List<Block> blocks) {
    private static final Pattern SEAT_ID = Pattern.compile("([1-3][0-9]{2})-R([0-9]{2})-([0-9]{2})");
    private record SeatPlace(Block block, int row, int seat) {
    }
    public SeatMap {
        blocks = List.copyOf(blocks);
    }

    public int seatCount() {
        return blocks.stream().mapToInt(Block::seatCount).sum();

    }

    public boolean contains(String seatId) {

        return locate(seatId).isPresent();
    }
    private Optional<SeatPlace> locate(String seatId) {
        Matcher m = SEAT_ID.matcher(seatId);
        if (!m.matches()) {
            return Optional.empty();
        }
        String blockId = m.group(1);
        int row = Integer.parseInt(m.group(2));
        int seat = Integer.parseInt(m.group(3));
        return blocks.stream()
                .filter(b -> b.id().equals(blockId))
                .findFirst()
                .filter(b -> row >= 1 && row <= b.rowSeats().size())
                .filter(b -> seat >= 1 && seat <= b.rowSeats().get(row - 1))
                .map(b -> new SeatPlace(b, row, seat));
    }

    public int offsetOf(String seatId) {
        SeatPlace place = locate(seatId)
                .orElseThrow(() -> new IllegalArgumentException("No such Seat: " + seatId));
        int seatsInFront = 0;
        for (int row = 1; row < place.row(); row++) {
            seatsInFront += place.block().rowSeats().get(row - 1);
        }
        return seatsInFront + place.seat() - 1;
    }

}