package com.stadium.inventory.domain;

import java.math.BigDecimal;
import java.util.List;

public record Block(String id, Level level, int position, Side side, Tier tier,
                    BigDecimal basePrice, List<Integer> rowSeats) {

    public Block {
        rowSeats = List.copyOf(rowSeats);
    }

    public int seatCount() {
        return rowSeats.stream().mapToInt(Integer::intValue).sum();

    }
}