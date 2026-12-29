import test from "node:test";
import assert from "node:assert/strict";

import { samples } from "./data.js";
import { formatStockCode, getIndexChange, getIndexDirection, summarizeIndexDays } from "./marketContext.js";

test("按样本日期返回所选指数的涨跌幅", () => {
  assert.equal(getIndexChange("2026-07-09", "000300.SH"), 0.025398);
  assert.equal(getIndexDirection(0.025398), "up");
  assert.equal(getIndexDirection(-0.0001), "down");
  assert.equal(getIndexDirection(0), "flat");
});

test("按所选指数的涨跌方向汇总全部样本", () => {
  const summary = summarizeIndexDays(samples, "000300.SH");
  const expectedCounts = samples.reduce((counts, row) => {
    counts[getIndexDirection(getIndexChange(row.d, "000300.SH"))] += 1;
    return counts;
  }, { up: 0, down: 0, flat: 0 });

  assert.equal(summary.up.count, expectedCounts.up);
  assert.equal(summary.down.count, expectedCounts.down);
  assert.equal(summary.flat.count, expectedCounts.flat);
  assert.equal(summary.up.count + summary.down.count + summary.flat.count, samples.length);
  assert.ok(Number.isFinite(summary.up.averagePremium));
  assert.ok(Number.isFinite(summary.down.averagePremium));
});

test("股票代码以中文标注所属交易所", () => {
  assert.equal(formatStockCode("600000.SH"), "600000 沪市");
  assert.equal(formatStockCode("000001.SZ"), "000001 深市");
  assert.equal(formatStockCode("830799.BJ"), "830799 京市");
  assert.equal(formatStockCode("未知代码"), "未知代码");
});
