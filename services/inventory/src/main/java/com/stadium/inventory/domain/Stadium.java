package com.stadium.inventory.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class Stadium {

    /** Stored with every Seat Map, so we always know which rules built it. */
    public static final String LAYOUT_VERSION = "stadium-v1";

    /** What differs between the Levels. Step 4 adds the Rows here. */
    private record LevelShape(Level level, int firstDigit, int rows, int frontRowSeats, int backRowSeats) {
    }

    private static final List<LevelShape> LEVELS = List.of(
            new LevelShape(Level.LOWER, 1, 24, 18, 24),
            new LevelShape(Level.CLUB, 2, 12, 22, 25),
            new LevelShape(Level.UPPER, 3, 28, 22, 30));

    private static final int BLOCKS_PER_LEVEL = 40;

    private static List<Integer> rowSeatsOf(LevelShape shape) {
        List<Integer> rowSeats = new ArrayList<>();
        int growth = shape.backRowSeats() - shape.frontRowSeats();
        for (int row = 0; row < shape.rows(); row++) {
            double exact = shape.frontRowSeats() + (double) growth * row / (shape.rows() - 1);
            rowSeats.add((int) Math.round(exact));
        }
        return rowSeats;
    }

    private Stadium() {
    }

    public static SeatMap seatMapFor(long matchId, Map<Tier, BigDecimal> basePrices) {
        List<Block> blocks = new ArrayList<>();
        for (LevelShape shape : LEVELS) {
            for (int position = 0; position < BLOCKS_PER_LEVEL; position++) {
                String id = String.format("%d%02d", shape.firstDigit(), position + 1);
                blocks.add(new Block(id, shape.level(), position, null, null, null, rowSeatsOf(shape)));
            }
        }
        return new SeatMap(matchId, blocks);
    }

}