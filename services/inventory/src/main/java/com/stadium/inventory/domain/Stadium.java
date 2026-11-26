package com.stadium.inventory.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class Stadium {

    /** Stored with every Seat Map, so we always know which rules built it. */
    public static final String LAYOUT_VERSION = "stadium-v1";

    /** What differs between the Levels. Step 4 adds the Rows here. */
    private record LevelShape(Level level, int firstDigit) {
    }

    private static final List<LevelShape> LEVELS = List.of(
            new LevelShape(Level.LOWER, 1),
            new LevelShape(Level.CLUB, 2),
            new LevelShape(Level.UPPER, 3));

    private static final int BLOCKS_PER_LEVEL = 40;

    private Stadium() {
    }

    public static SeatMap seatMapFor(long matchId, Map<Tier, BigDecimal> basePrices) {
        List<Block> blocks = new ArrayList<>();
        for (LevelShape shape : LEVELS) {
            for (int position = 0; position < BLOCKS_PER_LEVEL; position++) {
                String id = String.format("%d%02d", shape.firstDigit(), position + 1); /* yours: first digit + (position + 1) in 2 digits */;
                blocks.add(new Block(id, shape.level(), position, null, null, null, List.of()));
            }
        }
        return new SeatMap(matchId, blocks);
    }
}