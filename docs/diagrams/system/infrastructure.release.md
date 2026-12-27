# Infrastructure: how a release gets there

Blue: the release path to prod. Black: the developer's own deploys. Cylinder: registry. EXTERNAL: outside the platform. Where the platform runs: [`infrastructure.deployment.md`](infrastructure.deployment.md).

```mermaid
flowchart TB
  subgraph github["GitHub"]
    main["Repository<br/>branch&nbsp;main"]
    gatejob("gate&nbsp;workflow,&nbsp;job&nbsp;gate<br/>checks,&nbsp;tests,&nbsp;image&nbsp;scans")
    publish("gate&nbsp;workflow,&nbsp;job&nbsp;publish<br/>builds,&nbsp;renders,&nbsp;signs")
    pagejob("gate&nbsp;workflow,&nbsp;job&nbsp;page<br/>moves&nbsp;the&nbsp;page's&nbsp;branch,<br/>waits&nbsp;for&nbsp;the&nbsp;page")
  end

  sigstore["Sigstore<br/>public&nbsp;instance<br/>EXTERNAL"]
  vercel["Vercel,&nbsp;EXTERNAL<br/>builds&nbsp;and&nbsp;serves<br/>the&nbsp;console's&nbsp;page"]

  subgraph ghcr["ghcr.io, public packages"]
    images[("Three&nbsp;image&nbsp;packages")]
    manifests[("manifests<br/>the&nbsp;signed&nbsp;release")]
  end

  subgraph server["netcup-hsl: one server, Docker"]
    subgraph prod["k3d cluster hsl-prod: prod"]
      source("Flux&nbsp;source&nbsp;controller<br/>pulls,&nbsp;verifies&nbsp;the&nbsp;signature")
      kustomize("Flux&nbsp;kustomize&nbsp;controller<br/>applies&nbsp;stage&nbsp;by&nbsp;stage")
      prodapp("hsl-platform and hsl-front<br/>operators,&nbsp;platform,&nbsp;jobs,<br/>services,&nbsp;front")
    end
    registry[("hsl-registry, nonprod's<br/>loopback&nbsp;5111")]
    nonprod("k3d cluster hsl: nonprod")
  end

  subgraph devmachine["Developer's machine"]
    deploycmd("mise&nbsp;run&nbsp;nonprod:deploy<br/>Skaffold,&nbsp;the&nbsp;working&nbsp;tree")
    bootstrapcmd("mise&nbsp;run&nbsp;prod:bootstrap<br/>set&nbsp;up&nbsp;once,&nbsp;repair")
    pagecmd("mise&nbsp;run&nbsp;nonprod:deploy-page<br/>the&nbsp;page&nbsp;of&nbsp;the&nbsp;last&nbsp;commit")
  end

  main -- "push<br/>[git]" --> gatejob
  gatejob -- "if it passes" --> publish
  publish -- "images whose inputs changed<br/>[HTTPS]" --> images
  publish -- "release 0.&lt;run number&gt;.0<br/>[OCI]" --> manifests
  publish -- "signs, keyless<br/>[HTTPS]" --> sigstore
  manifests -- "pulled every minute<br/>[OCI over HTTPS]" --> source
  source -- "release files<br/>[HTTP]" --> kustomize
  kustomize -- "stages in order<br/>[Kubernetes API]" --> prodapp
  images -- "by digest<br/>[HTTPS]" --> prodapp

  deploycmd -- "builds on the server's Docker, pushes<br/>[SSH tunnel]" --> registry
  deploycmd -- "applies<br/>[SSH tunnel]" --> nonprod
  registry -- "images" --> nonprod
  bootstrapcmd -- "cluster, Flux, proxy<br/>[SSH tunnel]" --> prod
  publish -- "when it has passed" --> pagejob
  pagejob -- "branch console-prod<br/>[git]" --> vercel
  pagecmd -- "branch console-nonprod<br/>[git]" --> vercel

  classDef default stroke-width:3px
  classDef box fill:#f3f3f3,stroke-width:3px
  classDef cluster2 fill:#ffffff,stroke-width:3px
  class server box
  class prod cluster2
  class github,ghcr,devmachine cluster2
  linkStyle default stroke-width:3px
  linkStyle 0,1,2,3,4,5,6,7,8,13,14 stroke:#1f6fb2,stroke-width:4px
```
