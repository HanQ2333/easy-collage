# Life Four Cut

An English overview is available in the Chinese [README](./README.md).

This fork of [goku-open/easy-collage](https://github.com/goku-open/easy-collage) adds a local-first editor for a 4 × 6 inch sheet holding **two vertical photo bookmarks**, each with four landscape photos. Export is fixed at 1200 × 1800 px (300 DPI design) so the same layout can be printed with a Xiaomi Mi Home Photo Printer (1st generation) and cut down the middle.

## Docker

```bash
docker pull ghcr.io/hanq2333/easy-collage:latest
docker run -d --name life-four-cut --restart unless-stopped -p 8080:80 ghcr.io/hanq2333/easy-collage:latest
```

Open `http://<host>:8080`. On the Mi Home app, print the **whole exported sheet** with the borderless / 无边框 setting and cut along the middle guide.

The Docker image is built by GitHub Actions for `linux/amd64` and `linux/arm64` and published to GitHub Container Registry.

## Upstream and licence

Based on [goku-open/easy-collage](https://github.com/goku-open/easy-collage), licensed under the Apache License 2.0. The old generic collage editor remains available at `/classic`.
