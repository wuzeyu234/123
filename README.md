# GitHub 免费 API 连接器

这是一个无需构建步骤的静态页面，用 GitHub REST API 读取公开用户资料、公开仓库、请求额度，并提供一个通用接口测试台。

## 使用

1. 直接用浏览器打开 `index.html`。
2. 输入 GitHub 用户名，点击“连接 API”。
3. 可选填写 GitHub Personal Access Token，提高免费请求额度。
4. 在“接口测试台”输入任意 GitHub REST API 路径，例如 `/users/octocat` 或 `/search/repositories?q=stars:%3E10000&per_page=5`。

## 已接入接口

- `GET https://api.github.com/users/{username}`
- `GET https://api.github.com/users/{username}/repos`
- `GET https://api.github.com/rate_limit`
- 通用 `GET https://api.github.com/{path}` 测试台

未填写 Token 时，GitHub 通常按 IP 提供较低的免费请求额度；填写 Token 后额度会更高。Token 只保存在当前页面输入框中，不会写入本地文件。
