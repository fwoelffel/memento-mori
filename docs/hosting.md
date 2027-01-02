# Host your life
A container serves the app and keeps your life in a file, `life.json`, so that you find it on all your devices.

> **There is no login.** Anyone who can reach the address can read and change your life. Do not expose it to the Internet: keep it on your network or behind a VPN.

An example of `compose.yaml` with Traefik. Replace the domain name and the network with yours:

```yaml
services:
  memento-mori:
    image: ghcr.io/fwoelffel/memento-mori:latest
    restart: unless-stopped
    volumes:
      - ./data:/data
    networks: [proxy]
    labels:
      - traefik.enable=true
      - traefik.http.routers.memento-mori.rule=Host(`memento-mori.example.lan`)
      - traefik.http.routers.memento-mori.tls=true
      - traefik.http.services.memento-mori.loadbalancer.server.port=8080
      - traefik.http.middlewares.memento-mori-compress.compress=true
      - traefik.http.routers.memento-mori.middlewares=memento-mori-compress
networks:
  proxy:
    external: true
```

Before the first start, create the folder of your life and give it to the user of the container (1000):

```bash
mkdir -p data && sudo chown 1000:1000 data
```

Then start it. The same command updates it:

```bash
docker compose up -d --pull always
```

- **Keep the `Host` rule and do not publish the port**: this is what stops another site, open in your browser, from reaching your life.
- **Keep HTTPS**: otherwise your moments cross your network in clear.
- **The two `compress` labels** make the page and its script 2 to 3 times lighter to send and your life about 7 times, which shows on a phone away from home. Everything works without them.
- **On ARM**, such as a Raspberry Pi: the published image is for x86-64 only. Replace the `image` line with `build: https://github.com/fwoelffel/memento-mori.git#main`, and update with `docker compose up -d --build`.
- **Another user**: add `user: "1234:1234"` to the service, and give them the folder.
- **Going back to a version**: replace `latest` with the full hash of a commit of `main`.
- **Editing the file by hand**: the app shows the new content as soon as you come back to the page. Save it in UTF-8: in another encoding, it cannot be read.
- **Moving an existing life**: export it from the old address, then import it into the new one.
- **Backups**: none are made. Export your life now and then, or back up the folder.
- **An unreadable file** is set aside, byte for byte, once a new life has taken its place: `life.unreadable.json` holds the last one.
