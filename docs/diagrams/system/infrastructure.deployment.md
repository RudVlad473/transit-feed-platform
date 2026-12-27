# Infrastructure: where the platform runs

Black: traffic and admin access. Grey dashed: test only. Cylinder: registry. EXTERNAL: outside the platform. How a release gets here: [`infrastructure.release.md`](infrastructure.release.md). What runs inside `hsl-platform`: [`position-flow.dfd.md`](position-flow.dfd.md).

```mermaid
flowchart TB
  browser["Visitor's&nbsp;browser<br/>EXTERNAL"]
  letsencrypt["Let's&nbsp;Encrypt<br/>EXTERNAL"]
  hslfeed["HSL&nbsp;MQTT&nbsp;broker<br/>EXTERNAL"]
  vercel["Vercel,&nbsp;EXTERNAL<br/>the&nbsp;console's&nbsp;page,<br/>one&nbsp;project&nbsp;for&nbsp;each&nbsp;environment"]

  subgraph server["netcup-hsl: one server, Docker"]
    frontproxy("hsl-front-proxy<br/>Traefik,&nbsp;ports&nbsp;80&nbsp;and&nbsp;443<br/>TLS&nbsp;passed&nbsp;through&nbsp;with&nbsp;PROXY&nbsp;v2,<br/>HTTP&nbsp;routed&nbsp;by&nbsp;host&nbsp;name")

    subgraph prod["k3d cluster hsl-prod: prod"]
      prodlb("serverlb<br/>API&nbsp;on&nbsp;loopback&nbsp;6551")
      prodtraefik("Traefik<br/>in&nbsp;hsl-front")
      prodapp("hsl-platform<br/>services,<br/>history-reader,<br/>Kafka,&nbsp;stores")
    end

    subgraph nonprod["k3d cluster hsl: nonprod"]
      nonprodlb("serverlb<br/>platform&nbsp;API&nbsp;18473,<br/>Kubernetes&nbsp;API&nbsp;6550,<br/>loopback&nbsp;only")
      nonprodtraefik("Traefik<br/>in&nbsp;hsl-front")
      nonprodapp("hsl-platform<br/>services,<br/>history-reader,<br/>Kafka,&nbsp;stores")
      flipt("Flipt<br/>flag&nbsp;live-feed")
      testfeed["Test&nbsp;broker<br/>Eclipse&nbsp;Mosquitto<br/>TEST&nbsp;ONLY"]
    end

    registry[("hsl-registry, nonprod's<br/>loopback&nbsp;5111")]
  end

  devmachine("Developer's&nbsp;machine<br/>SSH&nbsp;tunnel&nbsp;to&nbsp;loopback&nbsp;ports,<br/>test&nbsp;scenario&nbsp;script")

  browser -- "API and stream<br/>[HTTPS, HTTP]" --> frontproxy
  letsencrypt -- "HTTP-01<br/>[HTTP]" --> frontproxy
  frontproxy -- "bare name" --> prodtraefik
  frontproxy -- "nonprod. name" --> nonprodtraefik
  prodtraefik -- "[HTTP]" --> prodapp
  nonprodtraefik -- "[HTTP]" --> nonprodapp

  hslfeed -- "[MQTT]" --> prodapp
  hslfeed -- "while live-feed is on<br/>[MQTT]" --> nonprodapp
  flipt -- "which broker<br/>[OFREP / HTTP]" --> nonprodapp
  testfeed -. "while live-feed is off<br/>[MQTT]" .-> nonprodapp
  registry -- "images" --> nonprodapp

  devmachine -- "[SSH, then Kubernetes API]" --> prodlb
  devmachine -- "[SSH, then Kubernetes API,<br/>console-server]" --> nonprodlb
  devmachine -- "images<br/>[SSH, HTTP]" --> registry
  devmachine -. "scenario<br/>[SSH, MQTT]" .-> testfeed
  browser -- "the page<br/>[HTTPS]" --> vercel

  classDef default stroke-width:3px
  classDef testMark stroke-dasharray: 5 5
  class testfeed testMark
  classDef box fill:#f3f3f3,stroke-width:3px
  classDef cluster2 fill:#ffffff,stroke-width:3px
  class server box
  class prod,nonprod cluster2
  linkStyle default stroke-width:3px
  linkStyle 9,14 stroke-dasharray: 5 5
