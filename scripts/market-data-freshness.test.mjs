import test from "node:test";
import assert from "node:assert/strict";

import {
  evaluateMarketDataFreshness,
  latestOpenDate,
} from "./market-data-freshness.mjs";

test("忽略未来交易日并返回最近一个已完成的交易日", () => {
  assert.equal(
    latestOpenDate(["20260814", "20260817", "20260818"], "20260817"),
    "20260817",
  );
});

test("工作日休市且数据与最近开市日一致时检查通过", () => {
  assert.deepEqual(
    evaluateMarketDataFreshness({ actualUpdatedAt: "2026-09-30", expectedUpdatedAt: "2026-09-30" }),
    {
      fresh: true,
      actualUpdatedAt: "2026-09-30",
      expectedUpdatedAt: "2026-09-30",
      lagDays: 0,
    },
  );
});

test("已提交的网站数据落后于最近开市日时检查失败", () => {
  assert.deepEqual(
    evaluateMarketDataFreshness({ actualUpdatedAt: "2026-08-14", expectedUpdatedAt: "2026-08-17" }),
    {
      fresh: false,
      actualUpdatedAt: "2026-08-14",
      expectedUpdatedAt: "2026-08-17",
      lagDays: 3,
    },
  );
});

test("缺少或无效的行情日期会报错", () => {
  assert.throws(() => latestOpenDate([], "20260817"), /没有已完成的交易日/);
  assert.throws(() => latestOpenDate(["20260230"], "20260817"), /没有已完成的交易日/);
  assert.throws(
    () => evaluateMarketDataFreshness({ actualUpdatedAt: "", expectedUpdatedAt: "2026-08-17" }),
    /当前数据日期无效/,
  );
  assert.throws(
    () => evaluateMarketDataFreshness({ actualUpdatedAt: "2026-02-30", expectedUpdatedAt: "2026-08-17" }),
    /当前数据日期无效/,
  );
});
