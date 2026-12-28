import archive from "./maps.json";

// Keep the original house footprint. Extend the yard past its south facade
// so both side paths lead to a shared landing in front of the door.
const yard = archive["1-24"];
const lawn = [24, 24, 24, 23, ...Array(16).fill(1), 51, 24, 24, 24];
export const manorMap = {
  ...yard,
  height: yard.height + 3,
  events: {
    ...yard.events,
    2: [
      [6, 13],
      [7, 13],
      [8, 13],
    ],
  },
  tiles: [
    ...yard.tiles.slice(0, 14),
    lawn,
    lawn,
    lawn,
    ...yard.tiles.slice(14),
  ],
  blocked: [
    ...yard.blocked.slice(0, 13),
    "111101000100000001101111",
    ...Array<string>(3).fill("111100000000000000001111"),
    ...yard.blocked.slice(14),
  ],
};
const hall = archive["2-15"];
export const mainRoomMap = {
  ...hall,
  events: {
    1: [
      [11, 21],
      [12, 21],
    ],
  },
};
