import test from "node:test";
import assert from "node:assert/strict";

import { samples } from "./data.js";
import { defaultChartFilters, filterSamples } from "./chartFilters.js";
import { getIndexChange, getIndexDirection } from "./marketContext.js";

const INDEX_CODE = "000300.SH";

test("默认图表筛选显示全部样本", () => {
  const visible = filterSamples(samples, defaultChartFilters, INDEX_CODE);

  assert.equal(visible.length, samples.length);
});

test("关闭炸板后只保留涨停收盘样本", () => {
  const visible = filterSamples(
    samples,
    { ...defaultChartFilters, broken: false },
    INDEX_CODE,
  );

  assert.equal(visible.length, samples.filter((row) => row.s === "涨停收盘").length);
  assert.ok(visible.every((row) => row.s === "涨停收盘"));
});

test("触板顺序与指数涨跌筛选同时满足才显示", () => {
  const visible = filterSamples(
    samples,
    {
      ...defaultChartFilters,
      rank2: false,
      rank3Plus: false,
      indexUp: false,
    },
    INDEX_CODE,
  );

  assert.ok(visible.length > 0);
  assert.ok(visible.every((row) => row.r === 1));
  assert.ok(visible.every((row) => (
    getIndexDirection(getIndexChange(row.d, INDEX_CODE)) === "down"
  )));
});

test("关闭全部类别后不显示任何样本", () => {
  const visible = filterSamples(
    samples,
    Object.fromEntries(Object.keys(defaultChartFilters).map((key) => [key, false])),
    INDEX_CODE,
  );

  assert.equal(visible.length, 0);
});
