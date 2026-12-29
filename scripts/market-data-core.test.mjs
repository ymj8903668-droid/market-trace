import test from "node:test";
import assert from "node:assert/strict";

import {
  buildIndexByDate,
  buildMonthChunks,
  denseRankByTouchTime,
  resolveSnapshotDates,
  toSiteSample,
} from "./market-data-core.mjs";

test("只保留已有次日开盘行情的触板日", () => {
  const openDates = ["20260709", "20260710", "20260713", "20260714"];

  assert.deepEqual(resolveSnapshotDates(openDates, "20260714"), {
    dataAsOf: "20260714",
    triggerEnd: "20260713",
  });
  assert.deepEqual(resolveSnapshotDates(openDates, "20260712"), {
    dataAsOf: "20260710",
    triggerEnd: "20260709",
  });
});

test("已完成交易日不足两个时报错", () => {
  assert.throws(() => resolveSnapshotDates(["20260714"], "20260714"), /至少需要两个已完成的交易日/);
});

test("长时间回补按月拆分且日期不重叠", () => {
  assert.deepEqual(buildMonthChunks("20260115", "20260302"), [
    { startDate: "20260115", endDate: "20260131" },
    { startDate: "20260201", endDate: "20260228" },
    { startDate: "20260301", endDate: "20260302" },
  ]);
});

test("同秒触板的样本排名相同", () => {
  const ranked = denseRankByTouchTime([
    { ts_code: "B", first_touch_seconds: 34200 },
    { ts_code: "A", first_touch_seconds: 34200 },
    { ts_code: "C", first_touch_seconds: 35100 },
  ]);

  assert.deepEqual(ranked.map(({ ts_code, touch_rank }) => ({ ts_code, touch_rank })), [
    { ts_code: "A", touch_rank: 1 },
    { ts_code: "B", touch_rank: 1 },
    { ts_code: "C", touch_rank: 2 },
  ]);
  assert.ok(ranked.every((row) => row.daily_candidate_count === 3));
});

test("生成网页图表使用的紧凑样本", () => {
  assert.deepEqual(toSiteSample({
    trigger_date: "2026-07-13",
    ts_code: "000001.SZ",
    name: "示例股票",
    limit_status: "涨停收盘",
    first_touch_time: "10:02:03",
    first_touch_seconds: 36123,
    touch_rank: 2,
    turnover_yi: 123.456,
    next_open_premium: 0.0123456,
  }), {
    d: "2026-07-13",
    c: "000001.SZ",
    n: "示例股票",
    s: "涨停收盘",
    t: "10:02:03",
    x: 36123,
    r: 2,
    a: 123.5,
    p: 0.012346,
  });
});

test("每个触板日都保留全部所选指数", () => {
  const definitions = [
    { code: "000300.SH", field: "index_hs300_pct_chg" },
    { code: "000001.SH", field: "index_sse_pct_chg" },
  ];
  const records = [{
    trigger_date: "2026-07-13",
    index_hs300_pct_chg: 0.01,
    index_sse_pct_chg: -0.02,
  }];

  assert.deepEqual(buildIndexByDate(records, definitions), {
    "2026-07-13": { "000300.SH": 0.01, "000001.SH": -0.02 },
  });
});
