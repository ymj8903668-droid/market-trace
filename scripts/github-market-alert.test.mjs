import test from "node:test";
import assert from "node:assert/strict";

import manageMarketAlert from "./github-market-alert.cjs";

function fixture(openIssues = []) {
  const calls = { create: [], createComment: [], update: [], notices: [] };
  return {
    calls,
    github: {
      rest: {
        issues: {
          listForRepo: async () => ({ data: openIssues }),
          create: async (input) => { calls.create.push(input); return { data: { number: 41 } }; },
          createComment: async (input) => { calls.createComment.push(input); },
          update: async (input) => { calls.update.push(input); },
        },
      },
    },
    context: { repo: { owner: "ymj8903668-droid", repo: "market-trace" } },
    core: { notice: (message) => calls.notices.push(message) },
  };
}

const details = {
  workflowName: "更新市场数据",
  summary: "依赖安全审计失败",
  runUrl: "https://github.com/ymj8903668-droid/market-trace/actions/runs/123",
  now: "2026-08-16T04:00:00.000Z",
};

test("没有未关闭告警时，失败会新建一条指派给所有者的告警", async () => {
  const runtime = fixture();
  await manageMarketAlert({ ...runtime, state: "failure", ...details });

  assert.equal(runtime.calls.create.length, 1);
  assert.deepEqual(runtime.calls.create[0].assignees, ["ymj8903668-droid"]);
  assert.match(runtime.calls.create[0].body, /@ymj8903668-droid/);
  assert.match(runtime.calls.create[0].body, /依赖安全审计失败/);
  assert.equal(runtime.calls.createComment.length, 0);
});

test("重复失败时在已有告警下追加评论", async () => {
  const runtime = fixture([{ number: 7, title: "🚨 市场追踪 数据更新异常" }]);
  await manageMarketAlert({ ...runtime, state: "failure", ...details });

  assert.equal(runtime.calls.create.length, 0);
  assert.equal(runtime.calls.createComment.length, 1);
  assert.equal(runtime.calls.createComment[0].issue_number, 7);
});

test("恢复后追加恢复评论并关闭已有告警", async () => {
  const runtime = fixture([{ number: 7, title: "🚨 市场追踪 数据更新异常" }]);
  await manageMarketAlert({ ...runtime, state: "recovered", ...details });

  assert.equal(runtime.calls.createComment.length, 1);
  assert.match(runtime.calls.createComment[0].body, /恢复/);
  assert.deepEqual(runtime.calls.update[0], {
    owner: "ymj8903668-droid",
    repo: "market-trace",
    issue_number: 7,
    state: "closed",
    state_reason: "completed",
  });
});

test("没有未关闭告警时，恢复不做任何操作", async () => {
  const runtime = fixture();
  await manageMarketAlert({ ...runtime, state: "recovered", ...details });

  assert.equal(runtime.calls.create.length, 0);
  assert.equal(runtime.calls.createComment.length, 0);
  assert.equal(runtime.calls.update.length, 0);
});

test("更新失败与数据断更使用不同标题，互不影响", async () => {
  const runtime = fixture([{ number: 7, title: "🚨 市场追踪 自动更新失败" }]);
  await manageMarketAlert({
    ...runtime,
    state: "failure",
    alertTitle: "🚨 市场追踪 数据断更",
    ...details,
  });

  assert.equal(runtime.calls.createComment.length, 0);
  assert.equal(runtime.calls.create.length, 1);
  assert.equal(runtime.calls.create[0].title, "🚨 市场追踪 数据断更");
});

test("仍能识别并关闭旧标题的告警", async () => {
  const runtime = fixture([{ number: 44, title: "🚨 Market Trace 数据断更" }]);
  await manageMarketAlert({
    ...runtime,
    state: "recovered",
    alertTitle: "🚨 市场追踪 数据断更",
    ...details,
  });

  assert.equal(runtime.calls.update.length, 1);
  assert.equal(runtime.calls.update[0].issue_number, 44);
});
