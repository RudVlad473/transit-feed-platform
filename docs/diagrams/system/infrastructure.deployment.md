# Infrastructure: where the platform runs and how a release gets there

Blue: the release path. Grey dashed: test only. Cylinder: registry. What runs inside `hsl-platform`: [`position-flow.dfd.md`](position-flow.dfd.md).

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420}}}%%
flowchart TB
  subgraph github["GitHub"]
    main["Repository<br/>branch&nbsp;main"]
    gatejob("gate&nbsp;workflow,&nbsp;job&nbsp;gate<br/>checks,&nbsp;tests,&nbsp;image&nbsp;scans")
    publish("gate&nbsp;workflow,&nbsp;job&nbsp;publish<br/>builds,&nbsp;renders,&nbsp;signs")
  end

  sigstore["Sigstore<br/>public&nbsp;instance<br/>EXTERNAL"]

  subgraph ghcr["ghcr.io, public packages"]
    images[("Four&nbsp;image&nbsp;packages")]
    manifests[("manifests<br/>the&nbsp;signed&nbsp;release")]
  end

  subgraph devmachine["Developer's machine"]
    deploycmd("mise&nbsp;run&nbsp;nonprod:deploy<br/>Skaffold,&nbsp;the&nbsp;working&nbsp;tree")
    bootstrapcmd("mise&nbsp;run&nbsp;prod:bootstrap<br/>set&nbsp;up&nbsp;once,&nbsp;repair")
    tunnel("SSH&nbsp;tunnel<br/>loopback&nbsp;ports")
  end

  browser["Visitor's&nbsp;browser<br/>EXTERNAL"]
  letsencrypt["Let's&nbsp;Encrypt<br/>EXTERNAL"]

  subgraph server["netcup-hsl: one server, Docker"]
    frontproxy("hsl-front-proxy<br/>Traefik,&nbsp;ports&nbsp;80&nbsp;and&nbsp;443<br/>picks&nbsp;a&nbsp;cluster&nbsp;by&nbsp;host&nbsp;name")
    registry[("hsl-registry, nonprod's<br/>loopback&nbsp;5111")]

    subgraph prod["k3d cluster hsl-prod: prod"]
      prodlb("serverlb<br/>API&nbsp;on&nbsp;loopback&nbsp;6551")
      subgraph prodflux["namespace flux-system"]
        source("source-controller<br/>pulls,&nbsp;verifies&nbsp;the&nbsp;signature")
        kustomize("kustomize-controller<br/>applies&nbsp;stage&nbsp;by&nbsp;stage")
      end
      prodtraefik("Traefik<br/>namespace&nbsp;hsl-front")
      subgraph prodplatform["namespace hsl-platform"]
        prodapp("Services,&nbsp;Kafka,&nbsp;stores<br/>console-server,&nbsp;hfp-feed-ingest,<br/>refinement-processor")
        schemajob("Job<br/>schema-registration")
      end
    end

    subgraph nonprod["k3d cluster hsl: nonprod"]
      nonprodlb("serverlb<br/>console&nbsp;18473,&nbsp;API&nbsp;6550,<br/>loopback&nbsp;only")
      nonprodtraefik("Traefik<br/>namespace&nbsp;hsl-front")
      subgraph nonprodplatform["namespace hsl-platform"]
        nonprodapp("Services,&nbsp;Kafka,&nbsp;stores<br/>console-server,&nbsp;hfp-feed-ingest,<br/>refinement-processor")
        flipt("Flipt<br/>flag&nbsp;live-feed")
        testfeed["Test&nbsp;broker<br/>Eclipse&nbsp;Mosquitto<br/>TEST&nbsp;ONLY"]
      end
    end
  end

  hslfeed["HSL&nbsp;MQTT&nbsp;broker<br/>EXTERNAL"]
  scenario("scripts/feed/publish_scenario.py<br/>TEST&nbsp;ONLY")

  main -- "push<br/>[git]" --> gatejob
  gatejob -- "if it passes" --> publish
  publish -- "images whose inputs changed<br/>[HTTPS]" --> images
  publish -- "release 0.run.0<br/>[OCI]" --> manifests
  publish -- "signs, keyless<br/>[HTTPS]" --> sigstore
  manifests -- "pulled every minute<br/>[OCI over HTTPS]" --> source
  source -- "release files<br/>[HTTP]" --> kustomize
  kustomize -- "stages in order<br/>[Kubernetes API]" --> prodapp
  kustomize -- "stage jobs" --> schemajob
  kustomize -- "stage front" --> prodtraefik
  images -- "by digest<br/>[HTTPS]" --> prodapp

  browser -- "[HTTPS, HTTP]" --> frontproxy
  letsencrypt -- "HTTP-01 challenge<br/>[HTTP]" --> frontproxy
  frontproxy -- "bare name<br/>[TLS passed through, PROXY v2, or HTTP by Host]" --> prodtraefik
  frontproxy -- "nonprod. name<br/>[TLS passed through, PROXY v2, or HTTP by Host]" --> nonprodtraefik
  prodtraefik -- "[HTTP]" --> prodapp
  nonprodtraefik -- "[HTTP]" --> nonprodapp

  hslfeed -- "[MQTT]" --> prodapp
  hslfeed -- "while live-feed is on<br/>[MQTT]" --> nonprodapp
  flipt -- "which broker<br/>[OFREP / HTTP]" --> nonprodapp
  scenario -. "[MQTT]" .-> testfeed
  testfeed -. "while live-feed is off<br/>[MQTT]" .-> nonprodapp

  deploycmd -- "builds on the server's Docker, pushes<br/>[SSH, HTTP]" --> registry
  registry -- "images" --> nonprodapp
  deploycmd -- "applies" --> tunnel
  bootstrapcmd -- "cluster and Flux" --> tunnel
  bootstrapcmd -- "proxy and its networks<br/>[SSH]" --> frontproxy
  tunnel -- "[SSH, then Kubernetes API]" --> nonprodlb
  tunnel -- "[SSH, then Kubernetes API]" --> prodlb

  linkStyle default stroke-width:3px
  classDef default stroke-width:3px
  style github stroke-width:3px
  style ghcr stroke-width:3px
  style devmachine stroke-width:3px
  style server stroke-width:3px
  style prod stroke-width:3px
  style nonprod stroke-width:3px
  style prodflux stroke-width:3px
  style prodplatform stroke-width:3px
  style nonprodplatform stroke-width:3px
  classDef testMark stroke-dasharray: 5 5,opacity: 0.6
  class scenario,testfeed testMark
  linkStyle 20,21 stroke-dasharray: 5 5,opacity: 0.6
  linkStyle 0,1,2,3,4,5,6,7,8,9,10 stroke:#1f6fb2,stroke-width:4px
```
