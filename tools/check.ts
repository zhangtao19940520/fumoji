import { snapshots } from "../src/platform/snapshot";
import { createGenerator } from "ts-json-schema-generator";
import Ajv from "ajv";
import { chapter } from "../src/content/chapter";
import pack from "../content/demo.json";
import save from "../tests/fixtures/save.json";
import { validate } from "../src/content/validate";
import type { ContentPack } from "../src/content/types";
function check(path: string, type: string, data: unknown) {
  const schema = createGenerator({
    path,
    type,
    tsconfig: "tsconfig.json",
    skipTypeCheck: true,
  }).createSchema(type);
  const ajv = new Ajv({ strict: false });
  if (!ajv.validate(schema, data)) throw Error(type + " " + ajv.errorsText());
}
check("src/content/types.ts", "ContentPack", chapter);
validate(chapter);
console.log(
  "章节合计",
  chapter.maps.length,
  "张地图",
  chapter.scenes.length,
  "个场景",
);
check("src/content/types.ts", "ContentPack", pack);
check("src/platform/save.ts", "SaveRecord", save);
snapshots(pack as unknown as ContentPack).decode(save, 1);
const { maps, scenes } = validate(pack as unknown as ContentPack);
console.log(
  "内容与存档结构检查通过",
  maps.size,
  "张地图",
  scenes.size,
  "个场景",
);
