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
const quickActionButtons = document.querySelectorAll("[data-endpoint]");

let lastUser = usernameInput.value.trim();
let lastRepos = [];
let lastJsonText = "";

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
  const trimmed = value.trim();
  if (!trimmed) return "/users/octocat";
  if (trimmed.startsWith("https://api.github.com/")) {
    return trimmed.replace("https://api.github.com", "");
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

async function githubFetch(path) {
  const response = await fetch(`${API_BASE}${normalizeEndpoint(path)}`, {
    headers: authHeaders(),
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    const message = detail.message || `HTTP ${response.status}`;
    throw new Error(message);
  }

  return response.json();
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
          <div class="stat"><strong>${user.public_repos}</strong><span>公开仓库</span></div>
          <div class="stat"><strong>${user.followers}</strong><span>关注者</span></div>
          <div class="stat"><strong>${user.following}</strong><span>正在关注</span></div>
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
            <span>${repo.stargazers_count} stars</span>
            <span>${repo.forks_count} forks</span>
            <span>更新于 ${formatDate(repo.updated_at)}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderRate(rate) {
  const core = rate.resources?.core || rate.rate;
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
  lastJsonText = JSON.stringify(data, null, 2);
  jsonOutput.textContent = lastJsonText;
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

async function runApiRequest(endpoint) {
  const normalized = normalizeEndpoint(endpoint);
  endpointInput.value = normalized;
  jsonOutput.textContent = "请求中...";
  setStatus("请求中");

  try {
    const data = await githubFetch(normalized);
    renderJson(data);
    await refreshRate();
    setStatus("已连接", "connected");
  } catch (error) {
    lastJsonText = "";
    jsonOutput.textContent = `请求失败：${error.message}`;
    setStatus("请求失败", "error");
  }
}

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  if (!username) return;

  try {
    await loadUser(username);
  } catch (error) {
    setStatus("连接失败", "error");
    renderError(error.message);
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
    setStatus("刷新失败", "error");
    renderError(error.message);
  }
});

quickActionButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    await runApiRequest(button.dataset.endpoint);
  });
});

copyJsonButton.addEventListener("click", async () => {
  if (!lastJsonText) return;
  await navigator.clipboard.writeText(lastJsonText);
  copyJsonButton.textContent = "已复制";
  window.setTimeout(() => {
    copyJsonButton.textContent = "复制 JSON";
  }, 1200);
});

if (clearTokenButton) {
  clearTokenButton.addEventListener("click", () => {
    tokenInput.value = "";
    tokenInput.focus();
  });
}

loadUser(lastUser).catch((error) => {
  setStatus("连接失败", "error");
  renderError(error.message);
});
