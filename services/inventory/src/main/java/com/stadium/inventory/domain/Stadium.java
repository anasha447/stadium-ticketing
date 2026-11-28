package com.stadium.inventory.domain;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public final class Stadium {

    /**
     * Stored with every Seat Map, so we always know which rules built it.
     */
    public static final String LAYOUT_VERSION = "stadium-v1";

    /**
     * What differs between the Levels. Step 4 adds the Rows here.
     */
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
                SidePlace place = sideOf(position);
                Tier tier = tierOf(shape.level(), place);
                place = sideOf(position);
                blocks.add(new Block(id, shape.level(), position, place.side(), tier, basePrices.get(tier), rowSeatsOf(shape)));
            }
        }
        return new SeatMap(matchId, blocks);
    }

    private record SideShape(Side side, int blocks) {
    }

    private static final List<SideShape> SIDES = List.of(
            new SideShape(Side.WEST, 12),
            new SideShape(Side.NORTH, 8),
            new SideShape(Side.EAST, 12),
            new SideShape(Side.SOUTH, 8));

    /**
     * Where a position is: its Side, how far along that Side (0 …), and the Side's length.
     */
    private record SidePlace(Side side, int index, int length) {
    }

    private static SidePlace sideOf(int position) {
        int start = 0;
        for (SideShape shape : SIDES) {
            if (position < start + shape.blocks()) {
                return new SidePlace(shape.side(), position - start, shape.blocks());
            }
            start += shape.blocks();
        }
        throw new IllegalArgumentException("No Block at position " + position);
    }

    private static Tier tierOf(Level level, SidePlace place) {
        boolean longSide = place.side() == Side.WEST || place.side() == Side.EAST;
        if (!longSide) {
            return switch (level) {
                case CLUB -> Tier.VIP_2;
                case LOWER, UPPER -> Tier.STANDARD;
            };
        }
        boolean atAnEnd = place.index() < 2 || place.index() >= place.length() - 2;
        return switch (level) {
            case CLUB -> atAnEnd ? Tier.VIP_1 : Tier.CLUB_PREMIUM;
            case LOWER -> atAnEnd ? Tier.VIP_2 : Tier.VIP_1;
            case UPPER -> Tier.VIP_2;
        };
    }

}

