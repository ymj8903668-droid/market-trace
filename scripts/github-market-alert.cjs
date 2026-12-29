const ALERT_TITLE = "🚨 市场追踪 数据更新异常";
const ALERT_PREFIX = "🚨 市场追踪 ";
const LEGACY_ALERT_PREFIX = "🚨 Market Trace ";

function legacyTitle(title) {
  return title.startsWith(ALERT_PREFIX)
    ? `${LEGACY_ALERT_PREFIX}${title.slice(ALERT_PREFIX.length)}`
    : null;
}

function clean(value, maxLength = 1_000) {
  return String(value || "").replaceAll("\0", "").slice(0, maxLength);
}

function failureBody({ owner, repo, workflowName, summary, runUrl, now }) {
  return [
    `@${owner} 市场追踪自动更新或数据新鲜度检查失败。`,
    "",
    `- 工作流：${clean(workflowName, 200)}`,
    `- 时间：${clean(now, 100)}`,
    `- 原因：${clean(summary)}`,
    `- 运行记录：[打开自动化运行记录](${clean(runUrl, 500)})`,
    "",
    `请检查数据接口、依赖安全审计、提交和网站部署状态。参见[自动更新与告警手册](https://github.com/${owner}/${repo}#自动更新与告警)。`,
  ].join("\n");
}

async function manageMarketAlert({
  github,
  context,
  core,
  state,
  alertTitle = ALERT_TITLE,
  workflowName,
  summary,
  runUrl,
  now = new Date().toISOString(),
}) {
  if (state !== "failure" && state !== "recovered") {
    throw new Error(`未知的告警状态：${state}`);
  }

  const { owner, repo } = context.repo;
  const issueTitle = clean(alertTitle, 200);
  if (!issueTitle) throw new Error("告警标题不能为空");
  const { data: openIssues } = await github.rest.issues.listForRepo({
    owner,
    repo,
    state: "open",
    per_page: 100,
  });
  const previousTitle = legacyTitle(issueTitle);
  const existing = openIssues.find((issue) => !issue.pull_request && issue.title === issueTitle)
    || openIssues.find((issue) => !issue.pull_request && previousTitle && issue.title === previousTitle);

  if (state === "failure") {
    const body = failureBody({ owner, repo, workflowName, summary, runUrl, now });
    if (existing) {
      await github.rest.issues.createComment({ owner, repo, issue_number: existing.number, body });
      core.notice(`已更新市场数据告警 #${existing.number}`);
      return existing.number;
    }

    const { data: created } = await github.rest.issues.create({
      owner,
      repo,
      title: issueTitle,
      body,
      assignees: [owner],
    });
    core.notice(`已创建市场数据告警 #${created.number}`);
    return created.number;
  }

  if (!existing) {
    core.notice("没有需要关闭的市场数据告警");
    return null;
  }

  await github.rest.issues.createComment({
    owner,
    repo,
    issue_number: existing.number,
    body: `✅ 数据更新链路已恢复。\n\n- 工作流：${clean(workflowName, 200)}\n- 时间：${clean(now, 100)}\n- 运行记录：[打开自动化运行记录](${clean(runUrl, 500)})`,
  });
  await github.rest.issues.update({
    owner,
    repo,
    issue_number: existing.number,
    state: "closed",
    state_reason: "completed",
  });
  core.notice(`已关闭恢复正常的市场数据告警 #${existing.number}`);
  return existing.number;
}

module.exports = manageMarketAlert;
