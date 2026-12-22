import { TabElement } from "./element";
import { TabGroup } from "./group";
import { TabMap } from "./map";

export const Tab = {
  Group: TabGroup,
  Element: TabElement,
  Map: TabMap,
};

export type { TabModel } from "./models/tab.model";

export { TabElementVariant } from "./element/variant";
