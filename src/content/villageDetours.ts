import type { MapDef } from "./types";

// Original desktop layouts. The scene entrances and the cache keep their
// documented GUT event coordinates.
function clearing(mapId: string, layout: string, exitX: number): MapDef {
  const rows = layout
    .trim()
    .split("\n")
    .map((row) => row.trim());
  const width = rows[0].length;
  if (rows.some((row) => row.length !== width))
    throw Error("支路地图行宽不一致");
  return {
    mapId,
    width,
    height: rows.length,
    blocked: rows.map((row) => row.replaceAll("#", "1").replaceAll(".", "0")),
    tiles: rows.map((row) => Array<number>(row.length).fill(0)),
    events: { 1: [[exitX, 7]] },
  };
}

export const foolRetreatMap = clearing(
  "1-31",
  `
  ####################
  ####################
  ####################
  ####################
  ####################
  ####################
  #########...########
  ######..........####
  #####..........#####
  #####....###....####
  ######....##...#####
  #######.......######
  ####################
  ####################
`,
  15,
);

export const wangyouGravesMap = clearing(
  "1-32",
  `
  ######################
  ######################
  ######################
  ############......####
  ###########..####..###
  ###########..####..###
  #########..........###
  ####..........#...####
  #####....####.....####
  ######...........#####
  #######...##....######
  #########.....########
  ######################
  ######################
`,
  4,
);
