# GitHub 免费 API 连接器

这是一个无需构建步骤的静态页面，用 GitHub REST API 读取公开用户资料、公开仓库、请求额度，并提供一个通用接口测试台。

## 使用

1. 直接用浏览器打开 `index.html`。
2. 输入 GitHub 用户名，点击“连接 API”。
3. 可选填写 GitHub Personal Access Token，提高免费请求额度。
4. 在“接口测试台”输入任意 GitHub REST API 路径，例如 `/users/octocat` 或 `/search/repositories?q=stars:%3E10000&per_page=5`。

## 部署（可选：GitHub Pages）

仓库本身就是可直接托管的静态站点。推荐用 GitHub Pages：

1. 进入仓库 `Settings → Pages`。
2. `Source` 选 `Deploy from a branch`，分支选 `main`，目录选 `/ (root)`。
3. 保存后等待几分钟，访问 `https://wuzeyu234.github.io/123/`。

## 已接入接口

- `GET https://api.github.com/users/{username}`
- `GET https://api.github.com/users/{username}/repos`
- `GET https://api.github.com/rate_limit`
- 通用 `GET https://api.github.com/{path}` 测试台

## 请求额度

- **未授权（按 IP 限流）**：约 **60 次/小时**。
- **填写 Personal Access Token 后**：约 **5000 次/小时**。

Token 只保存在当前页面输入框中，不会写入本地文件；输入框旁的“清除 Token”按钮可手动清空。

## License

MIT License — 详见 [LICENSE](./LICENSE)。
