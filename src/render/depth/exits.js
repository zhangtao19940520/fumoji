// Direction from the room toward the actual threshold. Corner exits and
// teleporters cannot be inferred from the nearest map edge.
const directions = {
  garden: { court: "east", trail: "west" },
  court: {
    garden: "west",
    pass: "south",
    hall: "north",
    shop: "north",
    alchemy: "north",
    master: "north",
    senior: "north",
    home: "north",
    east: "north",
    west: "north",
    kitchen: "north",
  },
  trail: { garden: "east", grave: "north", bridge: "north" },
  grave: { trail: "south" },
  bridge: { trail: "south", ridge: "west" },
  ridge: { bridge: "east", mouth: "north" },
  mouth: { ridge: "south", vault: "north" },
  vault: {
    mouth: "south",
    lamp1: "south",
    lamp2: "south",
    lamp3: "east",
    lamp4: "east",
    lamp5: "north",
    lamp6: "north",
    lamp7: "west",
    lamp8: "west",
  },
  outskirts: { pass: "west", wangyou: "east" },
  wangyou: {
    outskirts: "west",
    murong: "south",
    south: "south",
    eastRoad: "east",
  },
  murong: { wangyou: "north" },
  pass: { court: "north", end: "south" },
};
const stairs = [
  "north",
  "south",
  "north",
  "west",
  "north",
  "south",
  "north",
  "east",
];
export function exitGuide(scene, p) {
  const id = p.to ?? "end";
  const cells = p.to
    ? scene.exits.filter((e) => e.to === id)
    : scene.triggers.filter((e) => e.eventId === p.eventId);
  const middle = (key) => {
    const values = cells.map((e) => e[key]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const x = middle("x"),
    y = middle("y");
  let dir = directions[scene.sceneId]?.[id];
  const gates = {
    "1-9": ["south", "north", "west"],
    "1-10": ["east", "west"],
    "1-11": ["north", "south"],
    "1-12": ["east"],
    "1-13": ["north", "south"],
    "1-14": ["west", "east"],
    "1-15": ["north", "south", "east", "west"],
    "1-16": ["north"],
    "1-17": ["south"],
    "1-18": ["west"],
    "1-19": ["east"],
    "1-20": ["north", "east"],
    "1-21": ["west", "east"],
    "1-22": ["south", "north"],
    "1-23": [
      "west",
      "east",
      "south",
      "south",
      "north",
      "north",
      "south",
      "north",
      "north",
      "south",
      "south",
      "north",
    ],
    "1-24": ["north", "north", "north"],
    "1-25": ["east", "west"],
    "1-26": ["west", "north"],
    "1-27": ["west", "south"],
    "1-28": ["east", "north"],
    "1-30": ["west", "north", "east", "south"],
    "1-31": ["east"],
    "1-32": ["west"],
    "1-33": ["north", "east", "north"],
  };
  if (gates[scene.mapId])
    dir = p.to
      ? gates[scene.mapId][Number(p.spawn.split("_").at(-1)) - 1]
      : scene.sceneId === "cityRoad"
        ? "north"
        : "east";
  if (scene.mapId.startsWith("2-"))
    dir =
      y <= 3
        ? "north"
        : y > scene.spawn.y
          ? "south"
          : x < scene.spawn.x
            ? "west"
            : "east";
  if (scene.sceneId.startsWith("lamp"))
    dir =
      id === scene.sceneId
        ? "north"
        : stairs[Number(scene.sceneId.slice(4)) - 1];
  return { x, y, dir, cells };
}
