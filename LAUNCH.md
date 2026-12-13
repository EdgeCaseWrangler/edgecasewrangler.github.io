# Launch Day Steps

One step at a time. Tick each box when it's done, and paste anything strange into its **What Happened** line so we can sort it out together.

Steps marked **Claude** are ones I do after your yes. The site lives in your EdgeCaseWrangler organization. Steps marked **You** happen in your own accounts, because they need your sign-in.

---

## Step 1 · You · Make the Private Repo in Your Organization

The site lives in your **EdgeCaseWrangler** organization, in a repo named `edgecasewrangler.github.io`. That name is what makes it the organization's main GitHub Pages site.

1. On github.com, open the **+** menu (top right), then click **New repository**.
2. In the **Owner** dropdown, choose **EdgeCaseWrangler**.
3. Name it `edgecasewrangler.github.io` and choose **Private**.
4. Leave README, .gitignore and license unticked, since the site has its own. Click **Create repository**.

- [ ] Done

What Happened:

---

## Step 2 · You · Let Claude Reach the Organization

1. Open https://github.com/apps/claude/installations/select_target
2. Choose **EdgeCaseWrangler** and give the app access to `edgecasewrangler.github.io` (or all of the organization's repos).

- [ ] Done

What Happened:

---

## Step 3 · Claude · Push the Site

- [ ] Once you tell me the repo exists, I push the site to it as one fresh commit. It stays private.

What Happened:

---

## Already Done · You · Prove You Own the Domain on GitHub

- [x] Dec 6: you verified `edgecasewrangler.com` for the EdgeCaseWrangler organization with a TXT record in Cloudflare. Leave that TXT record in place forever, because GitHub keeps checking it.

---

## Step 4 · You Say Yes · Claude · Go Public

Only after a clean launch check and your yes:

- [ ] I scan the whole history for secrets and personal details.
- [ ] I make the repo public and set GitHub Pages to publish with **GitHub Actions**. If my access can't change that setting, you do it: repo **Settings**, then **Pages** in the left sidebar, then under **Build and deployment** set **Source** to **GitHub Actions**.
- From then on, every push runs the launch check first and publishes only when it passes. Watch it on the repo's **Actions** tab: green means live, red means the last good version is still up.

What Happened:

---

## Step 5 · You · Point Your Domain at GitHub

1. In Cloudflare, go to **edgecasewrangler.com**, then **DNS**, then **Records**.
2. Add four records with **Type** `A`, **Name** `@`, one for each of these:
   `185.199.108.153` · `185.199.109.153` · `185.199.110.153` · `185.199.111.153`
3. Add four records with **Type** `AAAA`, **Name** `@`, one for each of these:
   `2606:50c0:8000::153` · `2606:50c0:8001::153` · `2606:50c0:8002::153` · `2606:50c0:8003::153`
4. Add one record with **Type** `CNAME`, **Name** `www`, **Target** `edgecasewrangler.github.io`.
5. On each of these records, set the **Proxy status** cloud to grey (**DNS only**), so GitHub can make your HTTPS certificate. (This is the usual advice for GitHub Pages behind Cloudflare; I couldn't confirm it in either company's docs.)

- [ ] Done

What Happened:

---

## Step 6 · You · Turn On HTTPS

1. On github.com, open the `EdgeCaseWrangler/edgecasewrangler.github.io` repo, click **Settings**, then **Pages** in the left sidebar.
2. Under **Custom domain**, type `edgecasewrangler.com` and click **Save**. (Publishing through a workflow ignores the `CNAME` file, so the domain has to be set here.)
3. Tick **Enforce HTTPS**. GitHub says this can take up to 24 hours to appear.

- [ ] Done

What Happened:

---

## Step 7 · You · Turn On DNSSEC

1. In Cloudflare, open **edgecasewrangler.com**, then **DNS**, then **Settings**.
2. Click **Enable DNSSEC**. Your domain is also registered with Cloudflare, so I expect it to finish without any extra steps, but I haven't confirmed that.

- [ ] Done

What Happened:

---

## Sources

- GitHub Docs, managing a custom domain (record addresses, add the domain before DNS, CNAME file, Enforce HTTPS): https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
- GitHub Docs, verifying your custom domain (Settings, Pages, Add a domain, TXT record, Verify): https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages
- GitHub Docs, publishing with a custom GitHub Actions workflow (Source: GitHub Actions): https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
