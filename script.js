const API_BASE = "https://api.github.com";

const searchForm = document.querySelector("#searchForm");
const usernameInput = document.querySelector("#usernameInput");
const tokenInput = document.querySelector("#tokenInput");
const apiStatus = document.querySelector("#apiStatus");
const profilePanel = document.querySelector("#profilePanel");
const rateList = document.querySelector("#rateList");
const repoList = document.querySelector("#repoList");
const repoSort = document.querySelector("#repoSort");
const refreshRateButton = document.querySelector("#refreshRateButton");
const apiForm = document.querySelector("#apiForm");
const endpointInput = document.querySelector("#endpointInput");
const jsonOutput = document.querySelector("#jsonOutput");
const copyJsonButton = document.querySelector("#copyJsonButton");
const clearTokenButton = document.querySelector("#clearTokenButton");
const connectButton = document.querySelector("#connectButton");
const apiSubmitButton = apiForm.querySelector('button[type="submit"]');
const quickActionButtons = document.querySelectorAll("[data-endpoint]");

let lastUser = usernameInput.value.trim();
let lastRepos = [];
let lastJsonText = "";

const ORIGINAL_CONNECT_TEXT = connectButton ? connectButton.textContent : "连接 API";
const ORIGINAL_CLEAR_TEXT = clearTokenButton ? clearTokenButton.textContent : "清除";
const ORIGINAL_COPY_TEXT = copyJsonButton ? copyJsonButton.textContent : "复制结果";
const ORIGINAL_API_SUBMIT_TEXT = apiSubmitButton ? apiSubmitButton.textContent : "发送请求";
const EMPTY_JSON_PLACEHOLDER =
  "暂无结果。点击上方按钮发起请求后，JSON 会显示在这里。";

let connectInFlight = false;
let runApiInFlight = false;
let copyInFlight = false;
let clearTokenResetTimer = null;
let copyResetTimer = null;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function authHeaders() {
  const token = tokenInput.value.trim();
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function normalizeEndpoint(value) {
  const trimmed = (value || "").trim();
  if (!trimmed) return "/users/octocat";
  if (trimmed.startsWith("https://api.github.com/")) {
    return trimmed.replace("https://api.github.com", "");
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

async function githubFetch(path) {
  let response;
  try {
    response = await fetch(`${API_BASE}${normalizeEndpoint(path)}`, {
      headers: authHeaders(),
    });
  } catch (networkError) {
    const wrapped = new Error(networkError?.message || "Network request failed");
    wrapped.status = 0;
    wrapped.cause = networkError;
    throw wrapped;
  }

  if (!response.ok) {
    let detail = {};
    try {
      detail = await response.json();
    } catch (_parseError) {
      detail = {};
    }
    const message = detail.message || `HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.detail = detail;
    throw error;
  }

  try {
    return await response.json();
  } catch (parseError) {
    const wrapped = new Error("响应不是合法 JSON。");
    wrapped.status = response.status;
    wrapped.cause = parseError;
    throw wrapped;
  }
}

function formatError(error, context) {
  const status = error?.status;
  const raw = error?.message || "未知错误";
  const isRateLimit =
    /rate limit/i.test(raw) ||
    /api rate limit/i.test(raw) ||
    (status === 403 && /limit/i.test(raw));
  const isBadCreds = /bad credentials/i.test(raw);

  if (status === 0) {
    return "网络连接失败：无法访问 api.github.com，请检查网络后重试。";
  }
  if (status === 401 || isBadCreds) {
    return "Token 无效或权限不足，请检查 Personal Access Token 是否正确、是否过期。";
  }
  if (isRateLimit) {
    return "GitHub 请求额度已用完。等待重置，或填写 Token 提升到 5000 次/小时。";
  }
  if (status === 404) {
    if (context === "user") return "找不到这个用户，请检查用户名拼写。";
    return "找不到该资源（404）。请检查接口路径。";
  }
  if (status === 403) {
    return "请求被拒绝（403）：可能是权限不足或被防滥用机制拦截。";
  }
  if (status === 422) {
    return "请求参数无效（422）。请检查接口路径与查询字符串。";
  }
  if (typeof status === "number" && status >= 500) {
    return `GitHub 服务异常（${status}）。请稍后再试。`;
  }
  return `请求失败：${raw}`;
}

function setStatus(text, mode = "") {
  apiStatus.textContent = text;
  apiStatus.className = `status-pill ${mode}`.trim();
}

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function renderProfile(user) {
  const displayName = escapeHtml(user.name || user.login);
  const login = escapeHtml(user.login);
  const bio = escapeHtml(user.bio || "这个用户没有公开简介。");
  const avatarUrl = escapeHtml(user.avatar_url || "");

  profilePanel.innerHTML = `
    <div class="profile-card">
      <img class="avatar" src="${avatarUrl}" alt="${login} 的头像" referrerpolicy="no-referrer" />
      <div>
        <h2 class="profile-name">${displayName}</h2>
        <p class="profile-login">@${login}</p>
        <p class="profile-bio">${bio}</p>
        <div class="stats">
          <div class="stat"><strong>${user.public_repos ?? 0}</strong><span>公开仓库</span></div>
          <div class="stat"><strong>${user.followers ?? 0}</strong><span>关注者</span></div>
          <div class="stat"><strong>${user.following ?? 0}</strong><span>正在关注</span></div>
        </div>
      </div>
    </div>
  `;
}

function repoLanguage(repo) {
  return repo.language || "未标注语言";
}

function sortedRepos() {
  const repos = [...lastRepos];
  const sort = repoSort.value;

  if (sort === "stars") {
    return repos.sort((a, b) => (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0));
  }

  if (sort === "name") {
    return repos.sort((a, b) => a.name.localeCompare(b.name));
  }

  return repos.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
}

function renderRepos() {
  const repos = sortedRepos();

  if (!repos.length) {
    repoList.innerHTML = `<div class="empty-state">这个用户没有公开仓库。</div>`;
    return;
  }

  repoList.innerHTML = repos
    .map((repo) => {
      const name = escapeHtml(repo.name);
      const description = escapeHtml(repo.description || "暂无描述。");
      const language = escapeHtml(repoLanguage(repo));
      const url = escapeHtml(repo.html_url);

      return `
        <article class="repo-card">
          <div class="repo-title-row">
            <a href="${url}" target="_blank" rel="noreferrer">${name}</a>
            <span>${repo.private ? "私有" : "公开"}</span>
          </div>
          <p class="repo-description">${description}</p>
          <div class="repo-meta">
            <span>${language}</span>
            <span>${repo.stargazers_count ?? 0} stars</span>
            <span>${repo.forks_count ?? 0} forks</span>
            <span>更新于 ${formatDate(repo.updated_at)}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderRate(rate) {
  const core = rate?.resources?.core || rate?.rate;
  const resetDate = core?.reset ? new Date(core.reset * 1000) : null;

  rateList.innerHTML = `
    <div><dt>剩余</dt><dd>${core?.remaining ?? "-"}</dd></div>
    <div><dt>总额度</dt><dd>${core?.limit ?? "-"}</dd></div>
    <div><dt>重置时间</dt><dd>${resetDate ? formatDate(resetDate) : "-"}</dd></div>
  `;
}

function renderError(message) {
  profilePanel.innerHTML = `<div class="error-message">${escapeHtml(message)}</div>`;
  repoList.innerHTML = `<div class="empty-state">连接成功后会重新加载仓库。</div>`;
}

function renderJson(data) {
  if (data === undefined || data === null) {
    lastJsonText = "";
    jsonOutput.textContent = EMPTY_JSON_PLACEHOLDER;
    return;
  }
  let text;
  try {
    text = JSON.stringify(data, null, 2);
  } catch (_e) {
    text = String(data);
  }
  if (!text) {
    lastJsonText = "";
    jsonOutput.textContent = EMPTY_JSON_PLACEHOLDER;
    return;
  }
  lastJsonText = text;
  jsonOutput.textContent = text;
}

async function refreshRate() {
  const rate = await githubFetch("/rate_limit");
  renderRate(rate);
}

async function loadUser(username) {
  setStatus("连接中");
  profilePanel.innerHTML = `<div class="empty-state">正在读取 GitHub API...</div>`;
  repoList.innerHTML = `<div class="empty-state">正在读取仓库...</div>`;

  // refreshRate 与主请求解耦：rate_limit 失败不应该让 profile / repos 一起失败。
  refreshRate().catch((error) => {
    console.warn("refreshRate failed:", error);
  });

  const [user, repos] = await Promise.all([
    githubFetch(`/users/${encodeURIComponent(username)}`),
    githubFetch(`/users/${encodeURIComponent(username)}/repos?per_page=30&sort=updated`),
  ]);

  lastUser = username;
  lastRepos = repos;
  renderProfile(user);
  renderRepos();
  renderJson({ user, repos });
  setStatus("已连接", "connected");
}

function setApiBusy(busy) {
  if (apiSubmitButton) {
    apiSubmitButton.disabled = busy;
    apiSubmitButton.textContent = busy ? "请求中..." : ORIGINAL_API_SUBMIT_TEXT;
  }
  quickActionButtons.forEach((btn) => {
    btn.disabled = busy;
  });
}

async function runApiRequest(endpoint) {
  if (runApiInFlight) return;
  runApiInFlight = true;
  setApiBusy(true);

  const normalized = normalizeEndpoint(endpoint);
  endpointInput.value = normalized;
  // 进入请求即清空上一轮结果，避免请求中点"复制结果"拿到旧 JSON。
  lastJsonText = "";
  jsonOutput.textContent = "请求中...";
  setStatus("请求中");

  try {
    const data = await githubFetch(normalized);
    renderJson(data);
    refreshRate().catch(() => {});
    setStatus("已连接", "connected");
  } catch (error) {
    lastJsonText = "";
    const friendly = formatError(error, "playground");
    jsonOutput.textContent = `请求失败：${friendly}`;
    setStatus("请求失败", "error");
  } finally {
    runApiInFlight = false;
    setApiBusy(false);
  }
}

function setConnectingState(isConnecting) {
  if (!connectButton) return;
  connectButton.disabled = isConnecting;
  connectButton.textContent = isConnecting ? "连接中..." : ORIGINAL_CONNECT_TEXT;
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (connectInFlight) return;

  const username = usernameInput.value.trim();
  if (!username) return;

  connectInFlight = true;
  setConnectingState(true);

  try {
    await loadUser(username);
  } catch (error) {
    const friendly = formatError(error, "user");
    setStatus("连接失败", "error");
    renderError(friendly);
  } finally {
    connectInFlight = false;
    setConnectingState(false);
  }
});

apiForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await runApiRequest(endpointInput.value);
});

repoSort.addEventListener("change", renderRepos);

refreshRateButton.addEventListener("click", async () => {
  try {
    await refreshRate();
    setStatus(lastUser ? "已连接" : "已刷新", "connected");
  } catch (error) {
    const friendly = formatError(error, "rate");
    setStatus("刷新失败", "error");
    renderError(friendly);
  }
});

quickActionButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    await runApiRequest(button.dataset.endpoint);
  });
});

copyJsonButton.addEventListener("click", async () => {
  if (copyInFlight) return;
  copyInFlight = true;
  copyJsonButton.disabled = true;

  if (copyResetTimer) {
    window.clearTimeout(copyResetTimer);
    copyResetTimer = null;
  }

  try {
    if (!lastJsonText) {
      copyJsonButton.textContent = "暂无结果可复制";
      return;
    }
    try {
      await navigator.clipboard.writeText(lastJsonText);
      copyJsonButton.textContent = "已复制";
    } catch (_clipboardError) {
      copyJsonButton.textContent = "复制失败";
    }
  } finally {
    copyResetTimer = window.setTimeout(() => {
      copyJsonButton.textContent = ORIGINAL_COPY_TEXT;
      copyResetTimer = null;
    }, 1200);
    copyInFlight = false;
    copyJsonButton.disabled = false;
  }
});

if (clearTokenButton) {
  clearTokenButton.addEventListener("click", () => {
    tokenInput.value = "";
    tokenInput.focus();
    if (clearTokenResetTimer) {
      window.clearTimeout(clearTokenResetTimer);
    }
    clearTokenButton.textContent = "Token 已清空";
    clearTokenResetTimer = window.setTimeout(() => {
      clearTokenButton.textContent = ORIGINAL_CLEAR_TEXT;
      clearTokenResetTimer = null;
    }, 1500);
  });
}

(async function bootstrap() {
  if (!lastUser) {
    setStatus("未连接");
    return;
  }
  connectInFlight = true;
  setConnectingState(true);
  try {
    await loadUser(lastUser);
  } catch (error) {
    const friendly = formatError(error, "user");
    setStatus("连接失败", "error");
    renderError(friendly);
  } finally {
    connectInFlight = false;
    setConnectingState(false);
  }
})();
