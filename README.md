# 人生四格 · 6 寸双联书签

把 8 张照片排成左右两条四格书签，直接导出一张 **1200 × 1800 px、300 DPI、2:3 竖版** 的 6 寸印刷图。适合小米米家照片打印机 1 代：米家 App 选「无边框」打印整张图，沿中线裁开就是两条四格书签。

这个仓库是 [goku-open/easy-collage](https://github.com/goku-open/easy-collage) 的 fork，新首页专为「人生四格」重做；原项目的通用拼图保留在 `/classic`。照片全部在浏览器本地处理，不上传服务器。

## 功能

- **小红书同款版式**：2 列 × 4 行、黑底、每格 3:2 横图，6 寸纸排两条，底部留黑区。
- **8 图独立上传**：JPG / PNG / WebP / GIF；可逐个替换、拖拽换位，或把左列复制到右列。
- **不拉伸照片**：默认等比填满并居中裁切，支持缩放与横向/纵向构图；也可以直接在预览图上拖动。
- **轻量电影调色**：暖胶片、冷胶片、褪色、浓郁、黑白 5 个预设，加上明暗、对比、饱和、色温、褪色、颗粒 6 个滑块。
- **可选小字**：书签底部可印标题和日期，默认不加字，保持原帖的干净黑边。
- **固定尺寸导出**：始终输出 1200 × 1800 px，不受窗口大小影响；可选带不带裁切线，另有 PNG 与校准页。
- **米家操作提示**：内置 4 步打印说明和米家 1 代约 1 mm 出血的安全区提示。
- **Docker 镜像**：GitHub Actions 自动构建 `linux/amd64` 与 `linux/arm64` 镜像并发布到 GHCR。

## 在 Debian 上用 Docker 运行

不需要在 Debian 上安装 Node.js，也不需要在 Debian 上编译。镜像由 GitHub Actions 构建好。

### 直接 `docker run`

```bash
docker pull ghcr.io/hanq2333/easy-collage:latest

docker run -d \
  --name life-four-cut \
  --restart unless-stopped \
  -p 8080:80 \
  ghcr.io/hanq2333/easy-collage:latest
```

然后浏览器打开 `http://<这台 Debian 的 IP>:8080`。如果在 Debian 本机打开，就是 `http://127.0.0.1:8080`。

### 用 Docker Compose

把仓库里的 [`docker-compose.yml`](./docker-compose.yml) 复制到 Debian 任意目录：

```bash
mkdir -p ~/life-four-cut && cd ~/life-four-cut
# 把 docker-compose.yml 放进来
docker compose up -d
docker compose ps
```

默认映射到 **8080** 端口；要换端口：

```bash
APP_PORT=9000 docker compose up -d
```

更新到最新镜像：

```bash
docker compose pull && docker compose up -d
```

镜像里没有数据库，没有需要挂载的卷，也没有服务端上传。升级/重建容器不会丢任何东西，因为照片只在你打开网页的浏览器内存里。

> 如果 GHCR 包暂时是私有的，先 `docker login ghcr.io -u HanQ2333`（密码填一个只带 `read:packages` 权限的 GitHub token），再 `docker pull`。

## 打印方法：米家照片打印机 1 代

1. 在网页里上传 8 张照片、调整完成，点 **下载 6 寸印刷版 JPG**（或 PNG）。
2. 把整张图传到手机。
3. 米家 App → 照片打印机 → **打印照片** → 选这张整页图。
4. 打印设置选择 **无边框**；不要裁切，不要再叠加米家 App 里的滤镜。
5. 用裁纸器沿中间白线裁开，得到两条四格书签。

**第一次一定先导出「校准页」打印一张。** 校准页不带照片，只带占位框、刻度和裁切线，用来确认你的米家 App 没有裁掉两侧、底部留白和中间裁切通道。

官方资料：

- [小米米家照片打印机 1 代规格](https://www.mi.com/photoprinter/specs)：100 × 148 mm、300 × 300 dpi
- [小米帮助中心：照片图像打印不全](https://www.mi.com/service/smart/photoprint/Troubleshooting)：无边框打印约有 1 mm 出血位
- [小米帮助中心：打印方式](https://www.mi.com/service/smart/photoprint/use)：米家 App、AirPrint、PC 无线打印

米家 1 代没有 SELPHY 的「书签」模式，所以本软件直接生成整页印刷图。版式的设计参考来自[小红书原帖](https://xhslink.com/o/ihSvkgKlOy)：SELPHY「书签」布局，两条各约 44.5 × 119 mm，黑色背景。当前导出规格为 **1200 × 1800 px**；实际打印出纸为 100 × 148 mm。

### 注意

- 米家无边框打印的约 1 mm 出血已通过 3 mm 安全区和校准页考虑进去；但每台 App 版本/裁纸器可能有差异，**仍需你自己试印校准一次**。
- 刷新或关闭页面会清空当前编辑结果，请先导出再刷新；本版本没有做浏览器自动保存。
- 浏览器能解码的图片格式取决于浏览器本身。建议先转成 JPG / PNG；HEIC 在部分浏览器不能解码。
- 本软件不会直接调用打印机，也不包含米家 App 的自动打印接口。

## 版式与导出

| 项目 | 数值 |
| --- | --- |
| 画布 | 1200 × 1800 px，竖版 2:3，300 DPI 设计稿 |
| 6 寸纸 | 约 4 × 6 英寸，米家实际出纸 100 × 148 mm |
| 两条书签 | 各 526 × 1406 px（设计参考约 44.5 × 119 mm） |
| 照片槽 | 每条 4 个，462 × 308 px（3:2 横图），共 8 个 |
| 安全区 | 页面边缘 36 px（约 3 mm） |
| 去边顺序 | 左列 01→04，右列 05→08 |

导出始终使用**独立于屏幕的 1200 × 1800 离屏画布**，预览与导出调用同一套绘制代码。

## 本地开发

要求 Node.js `^20.19.0 || >=22.12.0`。推荐 Node 24。

```bash
npm ci --ignore-scripts
npm run dev        # 开发服务器
npm run type-check # vue-tsc 类型检查
npm test           # Vitest：当前 101 个测试
npm run build      # 类型检查 + 生产构建，输出 dist/
```

目录中主要新增文件：

```text
src/life-four-cut/model.ts             版式坐标、裁切算法、调色预设
src/life-four-cut/render.ts            预览/导出共用的 Canvas 绘制
src/life-four-cut/model.spec.ts        版式与裁切单元测试
src/views/LifeFourCutView.vue          新的「人生四格」操作界面
Dockerfile + docker/nginx.conf         静态站点镜像
docker-compose.yml                     Debian 部署示例
.github/workflows/docker-image.yml     CI + GHCR 多架构镜像发布
```

## Docker 镜像的 GitHub Actions 流程

[`.github/workflows/docker-image.yml`](./.github/workflows/docker-image.yml) 在以下情况运行：

- push 到 `main`：跑类型检查、测试、构建，然后推送 `latest`、`main`、`sha-xxxxxxx` 标签；
- push 到 `v*` 标签：推送同名版本标签；
- `workflow_dispatch`：在 Actions 页面手动触发；
- pull request：跑检查但不推送镜像。

镜像支持 `linux/amd64` 和 `linux/arm64`。推送到 `main` 后，工作流还会拉取刚发布的镜像、启动 Nginx 容器，探测 `/healthz`、首页、`/classic` 路由和 CSP 响应头，确认容器真的可以运行。当前 GHCR 包可以直接匿名拉取。

## 来源、许可与改动说明

- 上游项目：[goku-open/easy-collage](https://github.com/goku-open/easy-collage)，Apache License 2.0。
- 本 fork：[HanQ2333/easy-collage](https://github.com/HanQ2333/easy-collage)。
- 保留上游版权与 `LICENSE`。本 fork 在原项目基础上新增「人生四格」界面、版式/裁切/调色/固定尺寸导出、校准页和 Docker 发布流程。
- 移除了页面里的 Google Fonts 和 Tally 反馈脚本；当前默认页面没有第三方统计或跟踪脚本。

原项目的 `src/` 通用拼图代码和设计资产仍然保留，访问 `/classic` 可使用。
