// Tests for scripts/guard-commands.mjs. Run: node scripts/tests/guard.test.mjs
// Each case feeds the hook a shell command the way Claude Code does and checks the
// verdict: deny (exit 2), ask (permissionDecision "ask" on stdout) or allow (silent exit 0).
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hook = fileURLToPath(new URL("../guard-commands.mjs", import.meta.url));

const cases = [
  // --- destructive git: deny ---
  ["git push --force", "deny"], ["git push -f origin main", "deny"], ["git push -uf origin main", "deny"],
  ["git push origin +main", "deny"], ["git push --mirror", "deny"], ["git reset --hard HEAD~1", "deny"],
  ["git clean -fdx", "deny"], ["git checkout .", "deny"], ["git checkout -- .", "deny"], ["git checkout HEAD -- .", "deny"],
  ["git switch --discard-changes main", "deny"], ["git restore .", "deny"], ["git restore -SW .", "deny"],
  ["git branch -D feat", "deny"], ["git stash drop", "deny"], ["git worktree remove --force .worktrees/x", "deny"],
  ['git commit --no-verify -m "x"', "deny"], ['git commit -n -m "x"', "deny"], ['HUSKY=0 git commit -m "x"', "deny"],
  ["git -c core.hooksPath=/dev/null commit -m x", "deny"], ["$env:HUSKY=0; git commit -m 'x'", "deny"],
  ['git commit -m "fix: handle \\"quoted\\" names" && git reset --hard', "deny"],
  // --- recursive deletes of precious folders: deny ---
  ["rm -rf ~/", "deny"], ["rm -rf ~", "deny"], ["rm -rf /", "deny"], ["rm -rf /*", "deny"], ["rm -rf $HOME", "deny"],
  ["rm -rf .git", "deny"], ["rm -rf ./.git", "deny"], ["rm -rf .", "deny"], ["rm -rf *", "deny"], ["rm -fr ..", "deny"],
  ["rm --recursive --force ~", "deny"], ["rm -r -f .git/", "deny"], ['rm -rf "$HOME"', "deny"],
  ["Remove-Item -Recurse -Force .git", "deny"], ["Remove-Item .git -Recurse -Force", "deny"], ["Remove-Item -Path ~ -Recurse", "deny"],
  ["Remove-Item -Recurse -Force C:\\", "deny"], ["remove-item -recurse $env:USERPROFILE", "deny"],
  ["echo 'rm -rf ~' > notes.txt", "deny"], // text-based guard: documents the trade-off
  // --- the same with the next command right behind it ---
  ["git push --force; echo done", "deny"], ["git push -f&& ls", "deny"], ["(git push origin main -f)", "deny"], ["git commit -n; git push", "deny"],
  ["git checkout .; ls", "deny"], ["git restore .|cat", "deny"], ["rm -rf ~; ls", "deny"], ["(cd x; rm -rf .git)", "deny"], ["Remove-Item -Recurse ~; ls", "deny"],
  ["cat .env; ls", "ask"], ["cat .env|head -3", "ask"], ["git push origin --delete old; ls", "ask"],
  ['git ls-files | grep -iE "\\.env|secret|\\.pem"', "allow"], // a | in quotes ends nothing
  // --- history, deploys, publishing (JS, Dart, Firebase, Supabase, Vercel, Netlify, Expo, GitHub): ask ---
  ["git push --force-with-lease", "ask"], ["git push origin --delete old", "ask"], ["git push origin :old", "ask"],
  ["git filter-repo --path secrets.json --invert-paths", "ask"], ["git reflog expire --expire=now --all", "ask"],
  ["git gc --prune=now --aggressive", "ask"],
  ["firebase deploy", "ask"], ["firebase deploy --only hosting", "ask"], ["npx firebase-tools deploy --only firestore:rules", "ask"],
  ["firebase hosting:clone app:preview app:live", "ask"], ["firebase firestore:delete --all-collections", "ask"],
  ["supabase db push", "ask"], ["supabase db reset --linked", "ask"], ["netlify deploy --prod", "ask"],
  ["vercel --prod", "ask"], ["vercel deploy --prod", "ask"], ["eas submit -p android", "ask"],
  ["eas build -p android --profile production --auto-submit", "ask"],
  ['eas update --branch production --message "fix"', "ask"], ["eas update --channel=production", "ask"],
  ["npm publish", "ask"], ["flutter pub publish", "ask"], ["gh pr merge 12 --admin", "ask"], ["gh repo delete me/x --yes", "ask"],
  ["gh repo edit --visibility public --accept-visibility-change-consequences", "ask"], ["gh repo edit me/x --visibility=public", "ask"],
  ["npx prisma migrate reset --force", "ask"], ["npx prisma db push --accept-data-loss", "ask"], ["npx prisma db push --force-reset", "ask"],
  ["npx drizzle-kit push --force", "ask"],
  // --- publishing in other ecosystems: ask ---
  ["cargo publish", "ask"], ["twine upload dist/*", "ask"], ["uv publish", "ask"], ["poetry publish --build", "ask"],
  ["gem push mylib-1.0.gem", "ask"], ["dotnet nuget push pkg.nupkg --source nuget.org", "ask"], ["mvn deploy", "ask"],
  ["./gradlew publish", "ask"], ["bun publish", "ask"], ["npx jsr publish", "ask"], ["vsce publish", "ask"],
  ["docker push org/app:1.0", "ask"], ["docker buildx build --push -t org/app .", "ask"],
  // --- infrastructure and hosting: ask ---
  ["terraform apply", "ask"], ["terraform destroy -auto-approve", "ask"], ["tofu apply", "ask"], ["pulumi up --yes", "ask"],
  ["fly deploy", "ask"], ["flyctl apps destroy shop-api", "ask"], ["railway up", "ask"], ["wrangler deploy", "ask"],
  ["gcloud run deploy api --source .", "ask"], ["gcloud app deploy", "ask"], ["az webapp deploy --src-path app.zip", "ask"],
  ["azd up", "ask"], ["aws s3 rm s3://bucket --recursive", "ask"], ["aws cloudformation deploy --template-file t.yml", "ask"],
  ["aws ec2 terminate-instances --instance-ids i-1", "ask"], ["sam deploy", "ask"], ["cdk deploy", "ask"],
  ["serverless deploy", "ask"], ["kubectl apply -f k8s/", "ask"], ["kubectl delete pod web-1", "ask"],
  ["helm upgrade --install app ./chart", "ask"], ["git push heroku main", "ask"], ["heroku pg:reset DATABASE", "ask"],
  // --- databases: ask ---
  ["rails db:drop", "ask"], ["bin/rails db:reset", "ask"], ["php artisan migrate:fresh --seed", "ask"],
  ["python manage.py flush --no-input", "ask"], ["dotnet ef database drop -f", "ask"], ["alembic downgrade base", "ask"],
  ["dropdb shop", "ask"], ['psql -c "DROP TABLE sales"', "ask"], ['mongosh --eval "db.dropDatabase()"', "ask"],
  ["redis-cli FLUSHALL", "ask"],
  // --- secrets printed into the session: ask ---
  ["cat .env", "ask"], ["cat .env.local", "ask"], ["cat apps/api/.env.production", "ask"], ["type .env", "ask"],
  ["Get-Content .env", "ask"], ["head -n 5 .env", "ask"], ["grep API_KEY .env", "ask"], ["cat .envrc", "ask"],
  ["Select-String -Path .env -Pattern KEY", "ask"], ["cat server.key", "ask"], ["cat certs/private.pem", "ask"],
  ["base64 -i upload-keystore.jks", "ask"], ["cat android/key.properties", "ask"], ["cat ~/.ssh/id_ed25519", "ask"],
  ["cat shop-firebase-adminsdk-ab12c.json", "ask"], ["cat service-account.json", "ask"], ["cat ~/.npmrc", "ask"],
  ["jq . credentials.json", "ask"], ["cat .env | grep STRIPE", "ask"],
  ["gh auth token", "ask"], ["heroku config", "ask"], ["heroku config:get DATABASE_URL", "ask"], ["vercel env pull", "ask"],
  ["netlify env:list", "ask"], ["firebase functions:config:get", "ask"],
  ["aws secretsmanager get-secret-value --secret-id prod/db", "ask"], ["gcloud secrets versions access latest --secret=api", "ask"],
  ["az keyvault secret show --name db --vault-name v", "ask"], ["kubectl get secret db -o yaml", "ask"],
  ["op read op://vault/item/field", "ask"], ["doppler secrets download", "ask"],
  ["env", "ask"], ["printenv", "ask"], ["env | sort", "ask"], ["Get-ChildItem env:", "ask"], ["gci env:", "ask"],
  ["echo $OPENAI_API_KEY", "ask"], ['echo "token: $GH_TOKEN"', "ask"], ["Write-Host $env:STRIPE_SECRET_KEY", "ask"],

  // --- must stay allowed (false-positive checks) ---
  ["git push", "allow"], ["git push -u origin feat/x", "allow"], ["git push --follow-tags", "allow"], ["git push origin fix-flags", "allow"],
  ['git commit -m "docs: never run git reset --hard or --no-verify"', "allow"], ["git commit --amend --no-edit", "allow"],
  ['git commit -m "docs: never cat .env or run terraform apply"', "allow"],
  ["git restore --staged .", "allow"], ["git restore -S .", "allow"], ["git clean -n", "allow"], ["git branch -d merged", "allow"],
  ["git stash pop", "allow"], ["git checkout -b feat/x", "allow"], ["git checkout ./src/a.ts", "allow"],
  ["git config core.hooksPath .githooks", "allow"], ["git gc", "allow"], ["git reflog", "allow"],
  ["firebase hosting:channel:deploy pr-12 --expires 3d", "allow"], ["supabase db reset", "allow"], ["npm publish --dry-run", "allow"],
  ["vercel", "allow"], ["git log --oneline -n 5 && git status", "allow"], ["npm run build", "allow"],
  ["git commit -m \"$(cat <<'EOF'\nfix(sync): upsert sales\n\nCo-Authored-By: x\nEOF\n)\"", "allow"],
  ["rm -rf node_modules", "allow"], ["rm -rf build dist .next", "allow"], ["rm -rf ./dist", "allow"], ["rm -rf /tmp/scan-123", "allow"],
  ["rm -rf ~/projects/old-demo", "allow"], ["rm -rf .dart_tool", "allow"], ["rm -rf .github/old", "allow"], ["rm -rf .gitignore.bak", "allow"],
  ["rm file.txt", "allow"], ["rm -f .env.local.bak", "allow"], ["rm -rf ./build/*", "allow"], ["rm -r src/old", "allow"],
  ["Remove-Item -Recurse -Force node_modules", "allow"], ["Remove-Item -Recurse -Force .\\build", "allow"], ["Remove-Item .\\tmp.txt", "allow"],
  ["gh repo edit --visibility private", "allow"], ["gh repo view", "allow"],
  ["npx prisma migrate dev", "allow"], ["npx prisma db push", "allow"], ["npx drizzle-kit push", "allow"],
  ["cargo publish --dry-run", "allow"], ["cargo build --release", "allow"], ["./gradlew publishToMavenLocal", "allow"],
  ["deno publish --dry-run", "allow"], ["docker build -t app .", "allow"], ["docker compose up -d", "allow"],
  ["terraform plan", "allow"], ["pulumi preview", "allow"], ["wrangler dev", "allow"], ["gcloud config list", "allow"],
  ["aws s3 ls", "allow"], ["cdk synth", "allow"], ["kubectl get pods", "allow"], ["kubectl get secrets", "allow"],
  ["helm template .", "allow"], ["heroku config:set FOO=1", "allow"], ["php artisan migrate", "allow"],
  ["python manage.py migrate", "allow"], ["dotnet ef database update", "allow"], ["alembic upgrade head", "allow"],
  ['psql -c "select 1"', "allow"], ['grep -rn "DROP TABLE" migrations', "allow"],
  ["cat .env.example", "allow"], ["cat .env.sample", "allow"], ["cp .env.example .env", "allow"], ['echo "X=1" >> .env', "allow"],
  ["cat ~/.ssh/id_ed25519.pub", "allow"], ["cat package.json", "allow"], ["cat google-services.json", "allow"],
  ["cat src/api.key.ts", "allow"], ["grep -rn TODO src", "allow"], ["ls -la .env", "allow"],
  ["env FOO=1 node app.js", "allow"], ["printenv HOME", "allow"], ["python -m venv env", "allow"], ["npm run env", "allow"],
  ["echo $HOME", "allow"], ["echo $PWD", "allow"], ["source env/bin/activate", "allow"], ["conda env list", "allow"],
];

// --- where a delete lands ---
// Claude Code also sends the folder the command runs in and the tool. `me` works in an app in the home folder,
// on Linux or on Windows; none of these folders exists, so nothing here can be touched.
const linux = { tool: "Bash", cwd: "/home/me/code/app", env: { HOME: "/home/me", USERPROFILE: "", TMPDIR: "/tmp", TEMP: "", TMP: "" } };
const win = { cwd: "C:\\Users\\me\\code\\app", env: { HOME: "C:\\Users\\me", USERPROFILE: "C:\\Users\\me", TMPDIR: "", TEMP: "C:\\Users\\me\\AppData\\Local\\Temp", TMP: "C:\\Users\\me\\AppData\\Local\\Temp" } };
const gitBash = { ...win, tool: "Bash" }, powershell = { ...win, tool: "PowerShell" };
const placed = [
  // the home folder's own folders, the project itself and what is above it: deny
  [linux, "deny", [
    "rm -rf ~/Documents", "rm -rf ~/Documents/", "rm -rf ~/Documents/*", 'rm -rf "$HOME/Desktop"', "rm -rf ${HOME}/.ssh", "rm -rf $HOME/Documents",
    "rm -rf /home/me", "rm -rf /home", "rm -rf /usr", "rm -rf ../..", "rm -rf ../../", "rm -rf /home/me/code/app", "rm -rf ../app", "rm -rf build ~/Music",
    "sudo rm -rf ~/Pictures", "cd ~ && rm -rf Documents", "(cd ~; rm -rf Music)", 'X=~/Documents; rm -rf "$X"', 'export X="$HOME"\nrm -rf $X/Videos',
    'bash -c "rm -rf ~/Documents"', "if [ -d x ]; then rm -rf ~/Documents; fi", "rm -r ~/Documents 2>/dev/null", "rm -rf -- ~/Documents", "rm -Rf ~/.claude",
    'echo "$(rm -rf ~/Documents)"', "rm -rf ../other ~/Documents", "echo a#b; rm -rf ~/Documents", "X=/; rm -rf $X",
    "find ~ -type f -exec rm {} +", "find ~/Documents -delete", "ls | xargs rm -rf", "bash <<'EOF'\nrm -rf ~/Documents\nEOF",
    "cat <<'EOF' | bash\nrm -rf ~/Documents\nEOF", "cat <<EOF\nEOF\nrm -rf ~/Documents\ncat <<EOF\nEOF", "grep x <<<word\nrm -rf ~/Documents\nword",
  ]],
  [gitBash, "deny", ["X=/; rm -rf $X", "rm -rf /c/Users/me/Desktop", 'rm -rf "C:/Users/me/Documents"', "rm -rf C:/Users", "rm -rf /c", "rm -rf 'C:\\Users\\me\\OneDrive\\Desktop'", "rm -rf c:/users/ME/desktop"]],
  [powershell, "deny", [
    "Remove-Item -Recurse -Force $HOME\\Desktop", "ri -Recurse -Force ~", "Remove-Item -r -fo $env:USERPROFILE\\Documents", "rm -Recurse -Force C:\\Windows",
    "rd /s /q C:\\Users\\me\\Desktop", "Remove-Item -Recurse -Force C:\\Users\\me\\code\\app", "Get-ChildItem ~\\Documents | Remove-Item -Recurse -Force", "Remove-Item build,~\\Desktop -Recurse", 'cmd /c "rmdir /s /q `"$env:USERPROFILE\\Documents`""',
  ]],
  // outside the project: ask
  [linux, "ask", [
    "rm -rf ../other", "rm -rf ../other-worktree", "rm -rf ~/code/other", "rm -rf /srv/shop", "cd ../other && rm -rf ../other", "cd ~ && rm -rf old", "rm -rf /home/me/old", "rm -rf ../app-2",
    "(cd /tmp/x && make); rm -rf ../other", "(cd /tmp/x && make); (rm -rf ../other)", "(cd /tmp; (cd x; make); rm -rf y); rm -rf ../other",
    // a folder that holds projects isn't a project
    "cd ~/code && rm -rf shop", "cd ~/Desktop && rm -rf work", "cd ~/Desktop/projects && rm -rf notes", "cd ~/OneDrive/Desktop/projects && rm -rf notes", "cd /srv && rm -rf shop", "cd /etc/nginx && rm -rf sites",
    'rm -rf "$DIR"/*', "rm -rf $DIR/src", // nothing sets DIR, so this is /* and /src
    'find . -name "*.dart" -delete', "find src -name '*.ts' -exec rm {} \\;", "find . -type f -delete", "find ../other -name '*.log' -delete", "find . -name '*.ts' -exec grep -l x {} \\; -delete",
  ]],
  [gitBash, "ask", ['rm -rf "C:/Users/me/Desktop/claude projects"', "cmd /c rmdir /s /q C:\\src\\shop", 'cmd //c "rmdir /s /q C:\\src\\shop"', 'powershell -Command "Remove-Item -Recurse -Force C:\\src\\shop"']],
  [powershell, "ask", [
    "Remove-Item -r -fo C:\\src\\shop", "Remove-Item -Recurse -Force C:\\src\\shop", "Remove-Item -Path C:\\src\\shop -Recurse -ErrorAction SilentlyContinue", "rd /s /q C:\\src\\shop",
    'Remove-Item -Recurse -Force "C:\\src\\my shop"', "Get-ChildItem C:\\src\\shop | Remove-Item -Recurse", "$p = 'C:\\src\\shop'; Remove-Item $p -Recurse", "Remove-Item 'HKCU:\\Software\\Shop' -Recurse",
  ]],
  // a session that starts in the home folder has no project
  [{ ...linux, cwd: "/home/me" }, "ask", ["rm -rf old", "rm -rf code/app"]],
  [{ ...linux, cwd: "/home/me" }, "deny", ["rm -rf Documents", "cd code && rm -rf ../Desktop"]],
  [{ ...linux, cwd: "/home/me" }, "allow", ["rm -rf /tmp/x", "cd code/app && rm -rf old", "rm -rf code/app/node_modules"]],
  [{ ...powershell, cwd: "C:\\Users\\me" }, "allow", ['Remove-Item "$env:TEMP\\x" -Recurse -ErrorAction SilentlyContinue']],
  // everyday deletes: allow
  [linux, "allow", [
    "rm -rf build", "rm -rf /home/me/code/app/build", "rm -rf /home/me/code/app/src/old", 'rm -rf "$PWD/build"', "rm -rf $(pwd)/old", "cd sub && rm -rf old", "cd ../other && rm -rf src", "rm -rf ./a ./b",
    "cd ~/Desktop/projects/shop && rm -rf old", "cd /srv/shop && rm -rf old", "(cd ../other && rm -rf src)",
    'rm -rf "$TMPDIR/x"', "rm -rf /tmp/x/*", 'T=/tmp/a; rm -rf "$T/b"', 'T=$(mktemp -d); rm -rf "$T"', 'rm -rf "$DIR"', 'rm -rf "${OUT:?}"/*.png', 'for d in a b; do rm -rf "$d"; done',
    'while read -r d; do rm -rf "$d/x"; done < list', "rm -rf ~/.cache/pip", "rm -rf ../other/node_modules", "rm -rf ~/.claude/jobs/ab12/tmp/x", "cat list.txt | xargs rm -rf",
    "find . -name __pycache__ -type d -exec rm -rf {} +", 'find . -name "*.pyc" -delete', "find /tmp/x -type f -delete", "find dist -name '*.map' -delete", "find . -name '*.dart' -print",
    "rm ~/Documents/old.txt", "rmdir ~/Documents/empty", "cat > notes.md <<'EOF'\nnever run\nrm -rf ~/Documents\nEOF", "cat > clean.sh <<'EOF'\nrm -rf ~/Documents\nEOF", "ls # old; rm -rf ~/Documents", "npm run build -- rm -rf ../other",
  ]],
  [gitBash, "ask", ["cd /c/src && rm -rf shop"]],
  [gitBash, "allow", ["cd /c/src/shop && rm -rf old", "rm -rf /c/Users/me/code/app/build", 'rm -rf "$TEMP/x"', "rm -rf C:/Users/me/AppData/Local/Temp/x", "rm -rf 'c:/users/me/code/app/old'"]],
  [powershell, "allow", [
    "Remove-Item -Recurse -Force .\\old", "Remove-Item -Recurse -Force C:\\Users\\me\\code\\app\\old", 'Remove-Item -Recurse -Force "$env:TEMP\\x"', "Remove-Item C:\\src\\shop\\a.txt -Force",
    "$t = \"$env:TEMP\\x\"; Remove-Item -Recurse $t", "rd /s /q old", "Get-ChildItem old | Remove-Item -Recurse", "Get-ChildItem | ForEach-Object { Remove-Item $_.FullName -Recurse }",
  ]],
  // text that is only searched for or printed: allow, unless something can run it or it is written to a file
  [linux, "allow", [
    'grep -rn "git branch -D" references/', 'rg "git reset --hard" .', 'git log --oneline --grep "push --force"', 'echo "never run git push --force here"', 'git grep -n "branch -D"',
    "grep -rn 'git push --force' docs | head -5", 'grep -rn "rm -rf ~" docs', "printf 'git clean -fd\\n'", 'grep -c "terraform apply" notes.md && git status',
  ]],
  [linux, "deny", [
    'grep x y && git push --force', 'echo "git push --force" | bash', "echo 'git push --force' | tee run.sh | sh", 'echo "git reset --hard" > fix.sh', 'echo "$(git reset --hard)"',
    "echo done; git reset --hard", "grep \"it's\" a; git push --force; echo 'x'",
  ]],
  [linux, "ask", ['grep "a b" ".env"', 'rg KEY "apps/my api/.env"', 'echo "token: ${GH_TOKEN}"']],
  // Cloudflare's database
  [linux, "ask", [
    'npx wrangler d1 execute shop --remote --command "DROP TABLE orders"', 'npx wrangler d1 execute shop --remote --command "DELETE FROM orders"', "wrangler d1 execute shop --command='update orders set paid=1' --remote",
    "wrangler d1 execute shop --remote --file=./fix.sql", "wrangler d1 migrations apply shop --remote", "wrangler d1 delete shop",
  ]],
  [linux, "allow", ['wrangler d1 execute shop --remote --command "SELECT * FROM orders"', 'wrangler d1 execute shop --local --command "DROP TABLE orders"', "wrangler d1 migrations apply shop --local", "wrangler d1 list"]],
].flatMap(([where, want, commands]) => commands.map((command) => [command, want, where]));

// --- discarding named files: ask when they hold changes that are nowhere else ---
// A real repository in the temp folder: a.txt, lib/c.txt and a generated file are changed, b.txt isn't.
const repo = mkdtempSync(join(tmpdir(), "guard-"));
const git = (...args) => spawnSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
mkdirSync(join(repo, "lib"));
for (const f of ["a.txt", "b.txt", "lib/c.txt", "lib/generated_plugins.cmake"]) writeFileSync(join(repo, f), "one\n");
for (const args of [["init", "-q"], ["add", "."], ["commit", "-qm", "one"], ["branch", "feat"]]) git(...args);
for (const f of ["a.txt", "lib/c.txt", "lib/generated_plugins.cmake"]) writeFileSync(join(repo, f), "two\n");
utimesSync(join(repo, "b.txt"), 1, 1); // a new date and the same text: git would like to note that down
const index = () => readFileSync(join(repo, ".git", "index"), "latin1");
const indexBefore = index();
const here = { tool: "Bash", cwd: repo };
placed.push(...["git checkout -- a.txt", "git checkout HEAD -- a.txt", "git checkout a.txt", "git checkout HEAD a.txt", "git restore a.txt", "git restore lib", "git restore --source=HEAD a.txt", "git restore -s HEAD a.txt",
  "git restore --staged --worktree a.txt", "git restore -SW a.txt", "cd lib && git checkout -- c.txt", "git -C lib restore c.txt", "git checkout -- b.txt a.txt", "npm test && git checkout -- a.txt"].map((c) => [c, "ask", here]));
placed.push(...["git checkout -- b.txt", "git checkout feat", "git checkout -b a.txt", "git restore b.txt", "git restore --staged a.txt", "git restore -S a.txt", "git checkout HEAD", "git checkout -- nothing.txt", "git diff a.txt",
  "git checkout -- lib/generated_plugins.cmake", "git checkout --theirs a.txt", "git checkout -p a.txt"].map((c) => [c, "allow", here]));

// A folder that is a repository, or that holds one, is somebody's work wherever it stands: ask. These stand beside
// this file, because the temp folder is always free to delete.
const beside = mkdtempSync(join(dirname(hook), "tests", ".guard-"));
for (const f of ["shop/.git", "clients/shop/.git", "plain/src", "clients/code/shop/.git", "clients/code/notes", "clients/new/src"]) mkdirSync(join(beside, f), { recursive: true });
if (!/[\\/](?:tmp|temp|scratchpad)[\\/]/i.test(beside)) placed.push(...[["rm -rf shop", "ask"], ["rm -rf clients", "ask"], ["rm -rf plain", "allow"], ["rm -rf shop/src", "allow"]].map(([c, want]) => [c, want, { tool: "Bash", cwd: beside }]),
  // the same folders with `clients` as somebody's home: a session in a folder that holds repositories has no project
  ...[["clients/code", "rm -rf notes", "ask"], ["clients/code", "cd shop && rm -rf old", "allow"], ["clients/new", "rm -rf src", "allow"], ["clients/code/shop/web", "rm -rf ../old", "allow"], ["clients", "cd shop && rm -rf old", "allow"]]
    .map(([cwd, c, want]) => [c, want, { tool: "Bash", cwd: join(beside, cwd), env: { HOME: join(beside, "clients"), USERPROFILE: join(beside, "clients") } }]));

function verdict(command, { tool, cwd, env } = {}) {
  const input = JSON.stringify({ ...(tool && { tool_name: tool }), ...(cwd && { cwd }), tool_input: { command } });
  return new Promise((done) => {
    const p = spawn(process.execPath, [hook], { env: { ...process.env, CLAUDE_PROJECT_DIR: "", ...env }, stdio: ["pipe", "pipe", "ignore"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.on("close", (status) => done(status === 2 ? "deny" : status !== 0 ? `error(${status})` : out.includes('"ask"') ? "ask" : "allow"));
    p.stdin.end(input);
  });
}

let failures = 0;
const queue = [...cases, ...placed];
const total = queue.length;
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [command, want, where] = next;
    const got = await verdict(command, where);
    if (got === want) continue;
    failures++;
    console.log(`FAIL want=${want} got=${got} ${where?.tool ?? ""} ${JSON.stringify(command)}`);
  }
}));

// Malformed input must fail closed; a non-shell tool call must pass.
const malformed = spawnSync(process.execPath, [hook], { input: "not json", encoding: "utf8" });
if (malformed.status !== 2) { failures++; console.log(`FAIL malformed input exited ${malformed.status}, want 2`); }
const noCommand = spawnSync(process.execPath, [hook], { input: JSON.stringify({ tool_input: { file_path: "a.ts" } }), encoding: "utf8" });
if (noCommand.status !== 0) { failures++; console.log(`FAIL non-shell input exited ${noCommand.status}, want 0`); }

// An error inside the guard must block as well: the same file with one planted.
const broken = join(repo, "broken.mjs");
writeFileSync(broken, readFileSync(hook, "utf8").replace(/\nfunction decide\(.*\{\n/, "$&  throw new Error('planted');\n"));
const crashed = spawnSync(process.execPath, [broken], { input: JSON.stringify({ tool_input: { command: "ls" } }), encoding: "utf8" });
if (crashed.status !== 2) { failures++; console.log(`FAIL an error inside the guard exited ${crashed.status}, want 2`); }
// Looking at the changes must write nothing: another session can be committing in the same repository.
if (index() !== indexBefore) { failures++; console.log("FAIL the guard wrote in the repository"); }
for (const made of [repo, beside]) rmSync(made, { recursive: true, force: true });

console.log(`${total + 4} checks, ${failures} failed`);
process.exit(failures ? 1 : 0);
