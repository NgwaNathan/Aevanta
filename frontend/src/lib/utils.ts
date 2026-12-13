import { createCn } from "cn/config";

/** Class merger aware of the AEVANTA display type scale (see globals.css @theme). */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["display-2xl", "display-xl", "display-lg", "display-md"] },
      ],
    },
  },
});
