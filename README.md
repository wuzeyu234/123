# GitHub 免费 API 连接器

零构建步骤的静态页面，用 GitHub REST API 读取公开用户资料、公开仓库、请求额度，并提供一个通用接口测试台。

🌐 **在线地址**：<https://wuzeyu234.github.io/123/>

## 功能

- **用户资料**：读取任意 GitHub 公开用户的头像、简介、关注数、仓库数。
- **公开仓库列表**：默认按更新时间排序，可按 Stars / 名称切换。
- **请求额度**：实时显示当前 GitHub REST API 请求剩余额度与重置时间。
- **接口测试台（Playground）**：手动构造任意 GET 请求路径，格式化展示返回 JSON，支持一键复制结果。
- **可选 Token**：填入 Personal Access Token 提升请求额度（60 次/小时 → 5000 次/小时）。
- **友好错误提示**：用户不存在 / Token 无效 / 额度耗尽 / 网络失败 都会给出针对性提示。

## 使用

1. 打开 <https://wuzeyu234.github.io/123/>，或本地直接用浏览器打开 `index.html`。
2. 输入 GitHub 用户名，点击“连接 API”。
3. 可选填写 GitHub Personal Access Token，提高免费请求额度。
4. 在“接口测试台”输入任意 GitHub REST API 路径，例如 `/users/octocat` 或 `/search/repositories?q=stars:%3E10000&per_page=5`。

## 部署（自托管 GitHub Pages）

1. 进入仓库 `Settings → Pages`。
2. `Source` 选 `Deploy from a branch`，分支选 `main`，目录选 `/ (root)`。
3. 保存后等待几分钟，访问 `https://<你的用户名>.github.io/<仓库名>/`。

## 已接入接口

- `GET https://api.github.com/users/{username}`
- `GET https://api.github.com/users/{username}/repos`
- `GET https://api.github.com/rate_limit`
- 通用 `GET https://api.github.com/{path}` 测试台

## 请求额度

- **未授权（按 IP 限流）**：约 **60 次/小时**。
- **填写 Personal Access Token 后**：约 **5000 次/小时**。

## Token 安全说明

- Token 只保存在当前页面输入框（DOM 内存）。
- **不会**写入 `localStorage`、`sessionStorage`、Cookie 或任何形式的本地持久化存储。
- 关闭或刷新页面后 Token 即从内存中消失。
- 输入框旁的“清除”按钮可手动立即清空 Token，并把焦点放回输入框，按钮临时显示“Token 已清空”作为反馈。
- 仅向 `https://api.github.com` 发送 `Authorization: Bearer <token>` 头，不会上传到任何第三方域。

## License

MIT License — 详见 [LICENSE](./LICENSE)。
