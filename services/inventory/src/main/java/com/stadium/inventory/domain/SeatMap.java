package com.stadium.inventory.domain;

import java.util.List;

public record SeatMap(long matchId, List<Block> blocks) {

    public SeatMap {
        blocks = List.copyOf(blocks);
    }

    public int seatCount() {
        return blocks.stream().mapToInt(Block::seatCount).sum();

    }

    public boolean contains(String seatId) {

        return false;   // Step 9
    }

    public int offsetOf(String seatId) {
        return 0;   // Step 10
    }

}