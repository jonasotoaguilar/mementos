---
title: Deployment
owner: mementos
sources: [deploy/Dockerfile, deploy/docker-compose.yml, deploy/tailscale-serve.md]
verified: 0000000
status: current
---
```mermaid
flowchart LR
  Tailnet[Tailnet device] -->|HTTPS 443| TS[Tailscale Serve]
  TS -->|127.0.0.1:8787| Container[mementos container]
  Container --> Data[(/data volume: mementos.db + uploads)]
```
Container binds 8787 and compose publishes only `127.0.0.1:8787:8787`. Private HTTPS is provided by Tailscale Serve (`deploy/tailscale-serve.md`); Funnel and public/LAN ports are not used.
