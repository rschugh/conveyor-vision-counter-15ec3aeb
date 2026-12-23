# Deploying Conveyor Vision Counter on a VPS

The app is a Next.js 16 app with no database and no server-side secrets. Everything
(including the AI detection model) runs in the visitor's browser, so a single Node
process behind a reverse proxy is all the server needs.

**HTTPS is required.** The live camera uses `getUserMedia`, which browsers only
allow on a secure origin. `http://<server-ip>` will show the simulated belt but the
camera button will not work. Use a domain with a TLS certificate.

## Quick path — one script

On a fresh Ubuntu 22.04 / 24.04 server, with a domain already pointing at its IP:

```bash
sudo bash scripts/vps-setup.sh conveyor.example.com conveyor-vision-source-v3.zip
```

The second argument is the name of the archive you downloaded — rename it on the
server if yours is different. Confirm the script is inside before you start:

```bash
unzip -l conveyor-vision-source-v3.zip | grep vps-setup.sh
# must print:  conveyor-vision/scripts/vps-setup.sh
```

That installs nginx, Node 22, bun and pm2, unpacks the code into
`/var/www/conveyor`, builds it, starts it under pm2 and requests a Let's Encrypt
certificate. Pass a third argument (your email) to receive expiry notices. Re-running
it keeps the existing install and just rebuilds.

The manual steps below do the same thing; use them if you want to see each stage or
if your server is not Ubuntu.

## 1. Server packages

Ubuntu 22.04 / 24.04:

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx unzip curl

# Next.js 16 needs Node >= 20.9. The nodejs package in Ubuntu 22.04 (12.x)
# and 24.04 (18.x) is too old, so install Node 22 from NodeSource:
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # must print v20.9.0 or higher

curl -fsSL https://bun.sh/install | bash   # bun is used only for installing deps
```

## 2. Get the code

Either unzip a copy you downloaded, or clone the repository (it is private, so you
need a GitHub personal access token or an SSH deploy key):

```bash
sudo mkdir -p /var/www/conveyor
# option A — from a zip you uploaded
sudo unzip conveyor-vision-source-v3.zip -d /var/www/
sudo mv /var/www/conveyor-vision/* /var/www/conveyor/
sudo chown -R "$USER":"$USER" /var/www/conveyor

# option B — clone
sudo git clone https://github.com/<owner>/<repo>.git /var/www/conveyor
sudo chown -R "$USER":"$USER" /var/www/conveyor
```

## 3. Configure and build

```bash
cd /var/www/conveyor
echo "APP_BASE_URL=https://your-domain.com" > .env   # used for shared-link previews
export PATH="$HOME/.bun/bin:$PATH"                   # bun installs into ~/.bun/bin
bun install
node node_modules/.bin/next build                    # build with node, never bun
```

`.env` is git-ignored and never ships in the zip. `APP_BASE_URL` is the only
setting the app reads (see `.env.example`); leave it out and the app still works,
but shared links will have no preview image.

## 4. Keep it running (PM2)

```bash
sudo npm install -g pm2
pm2 start "node node_modules/.bin/next start -p 3000 -H 127.0.0.1" --name conveyor
pm2 save
pm2 startup        # then run the command it prints
```

Binding to `127.0.0.1` keeps the app off the public internet; nginx is the only
thing listening on ports 80/443.

## 5. nginx + TLS

`/etc/nginx/sites-available/conveyor`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/conveyor /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.com    # adds the certificate and the 443 block
```

Open `https://your-domain.com`, click **Start camera**, and allow camera access.

## Notes

- The detection model downloads its weights from a public CDN the first time a
  browser opens the page. The visitor's browser needs outbound internet access.
- Updating the app later: `git pull && bun install && node node_modules/.bin/next build && pm2 restart conveyor`.
- The source archive is served by the app itself from
  `assets/conveyor-vision-source.bin` (kept out of `public/` because the
  deployment pipeline strips `*.zip` static assets). It answers at both
  `/conveyor-vision-source.zip`, `/conveyor-vision-source-v2.zip` and the current
  `/conveyor-vision-source-v3.zip`, and the
  console header has a **Download source** link to the current one. Rebuild it with
  `python3 scripts/make-zip.py` after any code change, so the download matches the
  app. Anyone with the link can download your source — delete the routes and the
  archive once you have your copy.
