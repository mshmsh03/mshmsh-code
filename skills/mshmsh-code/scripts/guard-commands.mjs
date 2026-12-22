#!/usr/bin/env node
// Claude Code PreToolUse hook. Blocks destructive git and delete commands, and asks
// before deletes outside the project, throwing away changed files, production deploys,
// publishes, infrastructure and database changes, and commands that print secrets into
// the session. Wire it with matcher "Bash|PowerShell"
// (see references/build/git-and-tooling.md §3). Tests: node scripts/tests/guard.test.mjs
// Fails closed: if the hook input can't be read, or the guard itself fails, the command is blocked.
// It prevents accidents; it is not a security boundary.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir, tmpdir } from "node:os";

// A command that reads a secret file and prints it: .env files (not .env.example,
// .env.sample or .env.template), private keys, keystores, signing and credential files.
const SECRET_FILE =
  String.raw`(?:\.env(?!\.(?:example|sample|template|dist|defaults)\b)(?:\.[\w-]+)?|\.envrc|[\w.-]*\.(?:pem|p12|pfx|jks|keystore|key)|key\.properties|id_(?:rsa|dsa|ecdsa|ed25519)|[\w.-]*(?:service[-_]?account|adminsdk)[\w.-]*\.json|credentials\.json|\.npmrc|\.pypirc|\.netrc|\.git-credentials)`;
const READERS = String.raw`(?:cat|type|Get-Content|gc|head|tail|less|more|bat|nl|xxd|od|strings|base64|grep|egrep|fgrep|rg|ag|sed|awk|Select-String|sls|jq|yq)`;
const SECRET_FILE_READ = new RegExp(
  String.raw`(?:^|[\s;&|(])` + READERS + String.raw`\b[^|;&]*[\s"'=/\\]` + SECRET_FILE + String.raw`(?=["'\s)]|$)`,
  "i"
);

const DENY = [
  [/\bgit\b[^|;&]*\bpush\b[^|;&]*(\s--force(?=[\s"')]|$)|\s-[a-zA-Z]*f[a-zA-Z]*(?=[\s"')]|$)|\s["']?\+[^\s"']|\s--mirror\b)/, "force-push rewrites remote history"],
  [/\bgit\b[^|;&]*\breset\b[^|;&]*--hard\b/, "reset --hard discards uncommitted work"],
  [/\bgit\b[^|;&]*\bclean\b[^|;&]*(\s-[a-zA-Z]*f|\s--force\b)/, "clean -f deletes untracked files permanently"],
  [/\bgit\b[^|;&]*\b(checkout|switch)\b[^|;&]*(\s-f\b|\s--force\b|\s--discard-changes\b)/, "checkout/switch --force discards working-tree changes"],
  [/\bgit\b[^|;&]*\bcheckout\b[^|;&]*\s(--\s+)?\.(\s|$)/, "checkout . discards working-tree changes"],
  [/\bgit\b[^|;&]*\brestore\b(?![^|;&]*(--staged|\s-S\b))[^|;&]*\s\.(\s|$)/, "restore . discards working-tree changes"],
  [/\bgit\b[^|;&]*\brestore\b(?=[^|;&]*(--worktree|\s-W\b))[^|;&]*\s\.(\s|$)/, "restore --worktree . discards working-tree changes"],
  [/\bgit\b[^|;&]*\bbranch\b[^|;&]*(\s-D\b|\s-df\b|\s-fd\b|\s-d\s+-f\b|\s-f\s+-d\b|--delete\s+--force|--force\s+--delete)/, "branch -D deletes unmerged work"],
  [/\bgit\b[^|;&]*\bstash\b\s+(drop|clear)\b/, "stash drop/clear loses stashed work"],
  [/\bgit\b[^|;&]*\bworktree\s+remove\b[^|;&]*(--force|\s-f\b)/, "worktree remove --force deletes files that exist nowhere else"],
  [/--no-verify\b|\bgit\b[^|;&]*\bcommit\b[^|;&]*\s-[a-zA-Z]*n[a-zA-Z]*(?=[\s"')]|$)|core\.hooksPath=|\bHUSKY=0\b|\$env:HUSKY\s*=\s*["']?0/, "skipping git hooks"],
  [/\brm\b(?=[^|;&]*\s-(?:[a-zA-Z]*[rR]|-recursive\b))[^|;&]*\s["']?(?:\/\*?|~\/?\*?|\$\{?HOME\}?\/?\*?|\.{1,2}\/?|\*|(?:\.\/)?\.git\/?)["']?(?=\s|$)/, "recursive delete of the home folder, the drive root, the whole folder or .git"],
  [/\bRemove-Item\b(?=[^|;&]*\s-Recurse\b)[^|;&]*\s["']?(?:~|\$HOME|\$env:USERPROFILE|[A-Za-z]:\\?|\.{1,2}|\*|(?:\.\\)?\.git)["']?(?=\s|$)/i, "recursive delete of the home folder, a drive root, the whole folder or .git"],
];

const ASK = [
  [/\bgit\b[^|;&]*\bpush\b[^|;&]*--force-with-lease\b/, "force-push (with lease) rewrites remote history"],
  [/\bgit\b[^|;&]*\bpush\b[^|;&]*(\s--delete\b|\s-d\b|\s:[^\s:])/, "deletes a remote branch or tag"],
  [/\bgit\b[^|;&]*\b(filter-branch|filter-repo)\b/, "rewrites repository history"],
  [/\bfirebase\b[^|;&]*\sdeploy\b(?![^|;&]*--only)/, "firebase deploy without --only also pushes rules, functions and indexes to the live project"],
  [/\bfirebase\b[^|;&]*\sdeploy\b[^|;&]*--only/, "deploys to the live Firebase project"],
  [/\bfirebase\b[^|;&]*\shosting:clone\b[^|;&]*:live\b/, "promotes a build to the live site"],
  [/\bfirebase\b[^|;&]*\s(firestore:delete|firestore:databases:delete|database:remove|functions:delete|hosting:disable)\b/, "deletes live Firebase data or resources"],
  [/\bsupabase\b[^|;&]*\bdb\s+push\b/, "applies migrations to the linked remote database"],
  [/\bsupabase\b[^|;&]*\bdb\s+reset\b[^|;&]*(--linked|--db-url)/, "drops every user-created object in the remote database"],
  [/\bnetlify\b[^|;&]*\bdeploy\b[^|;&]*--prod/, "deploys to the production site"],
  [/\bvercel\b[^|;&]*(--prod\b|\spromote\b|\srollback\b)/, "changes the production deployment"],
  [/\beas\b[^|;&]*\bsubmit\b/, "submits a build to the app stores"],
  [/\beas\b[^|;&]*\bupdate\b[^|;&]*(--channel|--branch)[\s=]+production\b/, "pushes an OTA update to production users"],
  [/\b(npm|pnpm|yarn)\b[^|;&]*\bpublish\b(?![^|;&]*--dry-run)|\b(dart|flutter)\s+pub\s+publish\b(?![^|;&]*--dry-run)/, "publishes a package to the registry"],
  [/\bgh\b[^|;&]*\b(pr\s+merge\b[^|;&]*--admin|repo\s+delete)\b/, "bypasses branch protection or deletes a repository"],
  [/\bgh\b[^|;&]*\brepo\s+edit\b[^|;&]*--visibility[\s=]+public\b/, "makes the repository public, including every secret ever committed to its history"],
  [/\bgit\b[^|;&]*\b(reflog\s+expire\b|gc\b[^|;&]*--prune=now)/, "destroys the reflog, the last way to recover lost commits"],
  [/\bprisma\b[^|;&]*\b(migrate\s+reset\b|db\s+push\b[^|;&]*(--force-reset|--accept-data-loss))|\bdrizzle-kit\b[^|;&]*\bpush\b[^|;&]*--force\b/, "can drop tables and data in whatever database DATABASE_URL points to"],
  [/\brails\b[^|;&]*\bdb:(drop|reset|schema:load)\b|\brake\b[^|;&]*\bdb:(drop|reset)\b|\bartisan\b[^|;&]*\b(migrate:(fresh|reset|refresh)|db:wipe)\b|\bmanage\.py\b[^|;&]*\b(flush|reset_db)\b|\bdotnet\s+ef\b[^|;&]*\bdatabase\s+drop\b|\balembic\b[^|;&]*\bdowngrade\s+base\b/, "drops or resets whatever database the app is configured for"],
  [/\b(dropdb|dropuser)\b|\b(psql|mysql|mariadb|sqlite3|sqlcmd|mongosh|mongo|duckdb)\b[^|;&]*\b(drop\s+(database|schema|table|collection)\b|truncate\s+table\b|dropDatabase\s*\()|\bredis-cli\b[^|;&]*\bflush(all|db)\b/i, "drops or empties a database"],
  // publishing in other ecosystems
  [/\bcargo\b[^|;&]*\bpublish\b(?![^|;&]*--dry-run)/, "publishes a crate to crates.io"],
  [/\b(twine\s+upload|uv\s+publish|poetry\s+publish|flit\s+publish|hatch\s+publish)\b/, "publishes a package to PyPI"],
  [/\bgem\s+push\b/, "publishes a gem to RubyGems"],
  [/\b(dotnet\s+nuget|nuget)\s+push\b/, "publishes a package to NuGet"],
  [/\bmvn\b[^|;&]*\s(deploy|release:perform)\b|\bgradlew?\b[^|;&]*\s(publish(?!ToMavenLocal\b)\w*)\b/, "publishes artifacts to a Maven repository"],
  [/\b(bun|deno|jsr)\b[^|;&]*\bpublish\b(?![^|;&]*--dry-run)|\b(vsce|ovsx)\s+publish\b|\bpod\s+trunk\s+push\b/, "publishes a package or extension"],
  [/\b(docker|podman)\b[^|;&]*\s(push|buildx\b[^|;&]*--push)\b/, "pushes an image to a registry"],
  // infrastructure and hosting
  [/\b(terraform|tofu)\b[^|;&]*\s(apply|destroy)\b|\bpulumi\b[^|;&]*\s(up|destroy)\b/, "changes real infrastructure"],
  [/\b(fly|flyctl)\b[^|;&]*\s(deploy|destroy)\b|\brailway\b[^|;&]*\s(up|down)\b|\bwrangler\b[^|;&]*\s(deploy|publish|delete)\b/, "deploys to or deletes a live app"],
  [/\bgcloud\b[^|;&]*\s(deploy|delete)\b|\baz\b[^|;&]*\s(deploy|delete)\b|\bazd\b[^|;&]*\s(up|deploy|down)\b/, "deploys to or deletes cloud resources"],
  [/\baws\b[^|;&]*\s(deploy|delete-\w+|terminate-instances|rb|rm\b[^|;&]*--recursive)\b|\bsam\b[^|;&]*\sdeploy\b|\bcdk\b[^|;&]*\s(deploy|destroy)\b|\b(serverless|sls)\b[^|;&]*\s(deploy|remove)\b/, "deploys to or deletes AWS resources"],
  [/\bwrangler\b[^|;&]*\sd1\s+(?:execute\b(?=[^|;&]*\s--remote\b)(?=[^|;&]*(?:\s--file\b|\b(?:drop|delete|truncate|update|alter|replace)\s))|migrations\s+apply\b(?=[^|;&]*\s--remote\b)|time-travel\s+restore\b)/i, "changes the live D1 database"],
  [/\bkubectl\b[^|;&]*\s(apply|delete|replace|patch|scale|rollout\s+(undo|restart))\b|\bhelm\b[^|;&]*\s(install|upgrade|uninstall|rollback|delete)\b/, "changes a Kubernetes cluster"],
  [/\bheroku\b[^|;&]*\s(releases:rollback|apps:destroy|pg:reset)\b|\bgit\b[^|;&]*\bpush\b[^|;&]*\bheroku\b/, "changes a live Heroku app"],
];

// Secrets printed into the session (and so into logs and transcripts).
const SECRETS = [
  [SECRET_FILE_READ, "prints a secret file (.env, private key, keystore, credentials) into the session; read .env.example for variable names instead"],
  [/\bgh\s+auth\s+token\b|\bheroku\s+config(?!:(set|unset|add|remove))\b|\bvercel\s+env\s+pull\b|\bnetlify\s+env:(list|get)\b|\bfirebase\b[^|;&]*\bfunctions:config:get\b|\baws\b[^|;&]*\b(secretsmanager\s+get-secret-value|ssm\s+get-parameters?\b[^|;&]*--with-decryption)|\bgcloud\b[^|;&]*\bsecrets\s+versions\s+access\b|\baz\s+keyvault\s+secret\s+show\b|\bkubectl\b[^|;&]*\bget\s+secrets?\b[^|;&]*\s-o\s*=?\s*(yaml|json|jsonpath|go-template)|\bop\s+(read|item\s+get)\b|\bdoppler\s+secrets\b/, "prints secrets from a secret store into the session"],
  [/(?:^|[;&|(]\s*)(printenv|env)(?=\s*($|[|;&)]))|\b(Get-ChildItem|gci|dir|ls)\s+env:/i, "prints every environment variable, including secrets"],
  [/\b(echo|printf|Write-Output|Write-Host)\b[^|;&]*\$(env:)?\{?\w*(KEY|TOKEN|SECRET|PASSWORD|PASSWD)\w*/i, "prints a secret from an environment variable"],
];

// --- reading a command line -----------------------------------------------------------------------

const PRINTS = new Set(["grep", "egrep", "fgrep", "rg", "ag", "findstr", "select-string", "sls", "echo", "printf", "write-output", "write-host"]);
const FILTERS = new Set(["grep", "egrep", "fgrep", "rg", "head", "tail", "sort", "uniq", "wc", "cut", "tr", "sed", "cat", "less", "more", "nl", "column", "select-string", "sls", "select-object", "select", "measure-object", "where-object", "out-string"]);
const SHELLS = new Set(["bash", "sh", "zsh", "dash", "pwsh", "powershell"]);
const LEADS = new Set(["sudo", "command", "time", "nohup", "env", "exec", "builtin", "xargs", "do", "then", "else", "if", "while", "until", "!"]);
const nameOf = (word = "") => word.split(/[\\/]/).at(-1).toLowerCase().replace(/\.exe$/, "");

// The body of a heredoc or a here-string is text, unless a shell reads it (bash <<EOF, cat <<EOF | sh): blanked,
// so that everything after it stays where it was.
const blank = (text) => text.replace(/[^\n]/g, " ");
const READS = /(?:^|[\s|;&(/])(?:ba|z|da)?sh(?=[\s|;&)]|$)/;
const withoutBodies = (line) =>
  line
    .replace(/^([^\n]*(?<!<)<<(?!<)-?\s*(["']?)(\w+)\2[^\n]*)((?:\n[^\n]*)*?)(\n[ \t]*\3[ \t]*(?=\n|$|\)))/gm, (all, first, _, tag, body, end) => (READS.test(first) ? all : first + blank(body) + end))
    .replace(/@(['"])[ \t]*\r?\n[\s\S]*?\n\1@/g, (all) => `'${blank(all.slice(1, -1))}'`);

// A command line as its simple commands: the words without their quotes, where the quoted text stands,
// whether it writes to a file, whether a pipe takes its output, and which ( and ) stand before it.
function commandsIn(line, powershell) {
  const quoted = powershell ? '"((?:[^"`]|`[^])*)"' : '"((?:[^"\\\\]|\\\\[^])*)"';
  const token = new RegExp(String.raw`'([^']*)'|${quoted}|(\d*&?(?:>>?|<{1,3}-?)(?:&\d|\s*(?:"[^"]*"|'[^']*'|[^\s;|&()<>]+))?)|(&&|\|\||[;|&()\n]|(?<![^\s;|&(])(?:[{}](?=[\s;]|$)|#[^\n]*))|\\([\s"'$;|&()<>\\])|[^\s"'\\;|&()<>{}#]+|\S`, "g");
  const commands = [];
  let now = { words: [], quotes: [] };
  let end = -1; // where the word before ends, while the next piece can still belong to it
  let groups = "";
  const close = (piped) => {
    if (now.words.length) {
      commands.push({ ...now, piped, groups });
      groups = "";
    }
    now = { words: [], quotes: [] };
  };
  for (const m of line.matchAll(token)) {
    const [text, single, double, redirect, separator, escaped] = m;
    const joined = m.index === end;
    end = -1;
    if (redirect) now.writes ||= /^\d*&?>/.test(redirect) && !/&\d$|\/dev\/null$|\$null$|\bnul$/i.test(redirect);
    else if (separator) {
      close(separator === "|");
      if (/[()]/.test(separator)) groups += separator;
    } else {
      if (single !== undefined || double !== undefined) now.quotes.push([m.index, m.index + text.length]);
      const piece = single ?? double?.replace(powershell ? /`([^])/g : /\\(["\\$`])/g, "$1") ?? (powershell ? undefined : escaped) ?? text;
      if (joined) now.words[now.words.length - 1] += piece;
      else now.words.push(piece);
      end = m.index + text.length;
    }
  }
  close(false);
  return commands;
}

// The command line without the text it only searches for or prints, so "grep 'git push --force' docs" isn't
// taken for a push. Text that a shell may run, or that goes to a file, stays.
function withoutPrintedText(line, powershell) {
  const commands = commandsIn(withoutBodies(line), powershell);
  let out = line;
  for (let i = commands.length - 1; i >= 0; i--) {
    const { words, quotes } = commands[i];
    if (!PRINTS.has(nameOf(words[0])) && !(nameOf(words[0]) === "git" && ["grep", "log"].includes(words[1]))) continue;
    let last = i;
    while (commands[last].piped && FILTERS.has(nameOf(commands[last + 1]?.words[0]))) last++;
    if (commands[last].piped || commands.slice(i, last + 1).some((c) => c.writes)) continue;
    for (const [from, to] of quotes.reverse()) {
      if (line[from] === "'" || !/\$\(|`/.test(line.slice(from, to))) out = `${out.slice(0, from)}"${" ".repeat(to - from - 2)}"${out.slice(to)}`;
    }
  }
  return out;
}

// --- where a delete lands -------------------------------------------------------------------------
// `rm -rf build` is everyday work and `rm -rf ~/Documents` isn't, and the text alone doesn't tell them apart. So
// the targets are worked out (~, cd and variables set in the same command) and placed against the home folder
// and the project; a project the command goes to with cd counts too, for what is in it. A target that can't be
// worked out is let through.

const HOME_FOLDERS = /^(?:onedrive[^/]*\/)?(?:documents|desktop|downloads|pictures|music|videos|movies|library|appdata|onedrive[^/]*|dropbox|\.ssh|\.gnupg|\.config|\.claude|\.aws|\.kube)$/i;
const SYSTEM = /^(?:[a-z]:|\/(?:bin|boot|etc|lib|opt|sbin|usr|var|home|users|system|applications|library)|[a-z]:\/(?:windows|users|programdata|program files[^/]*))?$/i;
// Folders a tool makes again: a cache anywhere in the path, a build as the folder itself.
const REBUILT = /\/(?:node_modules|\.venv|\.next|\.nuxt|\.turbo|\.cache|\.gradle|\.dart_tool|__pycache__|\.pytest_cache)(?:\/|$)|\/(?:dist|build|coverage|venv)$/i;
const GENERATED = /(?:^|\/)(?:generated[_/]|\.flutter-plugins)|\.(?:g|freezed|min)\.\w+$|\.lock$|-lock\.(?:json|yaml)$/i;
const LEFTOVERS = /^(?:\*?\.(?:pyc|pyo|log|tmp|temp|bak|orig|map|swp)|\.DS_Store|Thumbs\.db|node_modules|dist|build|coverage|__pycache__|\.pytest_cache|\.next|\.dart_tool)$/i;

// A path from its root, with forward slashes and without . and .. ; Git Bash's /c/Users is C:/Users.
function placed(path, cwd, onWindows) {
  let p = path.replace(/\\/g, "/");
  if (onWindows) p = p.replace(/^\/([a-z])(?=\/|$)/i, "$1:");
  if (!/^(?:[a-z]:|\/)/i.test(p)) p = `${cwd}/${p}`;
  const parts = [];
  for (const part of p.split("/").slice(/^\//.test(p) ? 1 : 0)) {
    if (part === ".." && parts.length > (onWindows ? 1 : 0)) parts.pop();
    else if (part && part !== "." && part !== "..") parts.push(part);
  }
  const whole = (/^\//.test(p) ? "/" : "") + parts.join("/");
  return (onWindows ? whole.toLowerCase() : whole).replace(/^\/$/, "");
}
const holds = (folder, p) => p === folder || p.startsWith(`${folder}/`);
const hasRepository = (folder) => {
  try {
    return existsSync(`${folder}/.git`) || readdirSync(folder, { withFileTypes: true }).slice(0, 300).some((d) => d.isDirectory() && existsSync(`${folder}/${d.name}/.git`));
  } catch {
    return false; // not there, or not a folder
  }
};

// The repository around a folder, below the home folder.
function repositoryAround(folder, home) {
  for (let up = folder; up.includes("/") && !holds(up, home); up = up.slice(0, up.lastIndexOf("/"))) if (existsSync(`${up}/.git`)) return up;
  return null;
}

// A folder that `cd` goes to is a project when it's in a repository, or deeper than the folders people keep their
// projects in (~/code, ~/Desktop/work, /srv).
function isProject(folder, home) {
  if (repositoryAround(folder, home)) return true;
  if (!holds(home, folder)) return folder.split("/").length > 2 && !SYSTEM.test(folder.split("/", 2).join("/"));
  const parts = folder.slice(home.length + 1).split("/");
  while (HOME_FOLDERS.test(parts[0])) parts.shift();
  return parts.length > 1;
}

function whereItLands(target, at) {
  if (/^(?:hk\w+|registry:):/i.test(target)) return ["ask", `deletes registry keys (${target})`];
  // `x/*` empties x, and `*` the folder the command runs in.
  const folder = target.replace(/\/+$/, "").replace(/(^|[\\/])(?:\*|\.\*|\*\.\*)$/, "$1");
  if (!/^(?:[a-z]:|[\\/])/i.test(folder) && at.cwd === null) return null;
  const p = placed(folder || (/^[\\/]/.test(target) ? "/" : "."), at.cwd, at.onWindows);
  if (SYSTEM.test(p) || holds(p, at.home)) return ["deny", "recursive delete of the home folder, a drive root or a system folder"];
  if ((at.temp && holds(at.temp, p)) || /\/(?:tmp|temp|scratchpad)(?:\/|$)/i.test(p)) return null;
  if (at.project && holds(p, at.project)) return ["deny", "recursive delete of the whole project"];
  if (holds(at.home, p) && HOME_FOLDERS.test(p.slice(at.home.length + 1))) return ["deny", "recursive delete of a main folder in the home folder"];
  if (REBUILT.test(p)) return null;
  if (!at.places.some((place) => place !== p && holds(place, p))) return ["ask", `deletes a folder outside this project (${p})`];
  return hasRepository(p) ? ["ask", `deletes a git repository (${p})`] : null;
}

// A word with ~ and its variables filled in; null when it can't be told. A variable that nothing sets is
// empty when the command runs, which turns "$DIR"/* into /*.
function valueOf(word, at) {
  let known = true;
  const value = word.replace(/^~(?=$|[\\/])/, at.home).replace(/\$\{(\w+)(:?[-?+=][^}]*)?\}|\$(?:env:)?(\w+)|\$\{env:(\w+)\}|\$[@*_(]|%(\w+)%/gi, (all, braced, rule, plain, env, percent) => {
    const name = braced ?? plain ?? env ?? percent;
    if (!name || rule || /^(?:\d+|_|args|psitem|psscriptroot)$/i.test(name)) known = false;
    else if (/^(?:home|userprofile)$/i.test(name)) return at.home;
    else if (/^pwd$/i.test(name)) return at.cwd ?? ((known = false), "");
    else if (at.vars.has(name)) return at.vars.get(name) ?? ((known = false), "");
    else if (/^(?:tmpdir|temp|tmp)$/i.test(name) && at.temp) return at.temp;
    else if (new RegExp(String.raw`\b(?:for|foreach|read|mapfile|readarray|select|getopts)\b[^;\n]*\b${name}\b`).test(at.line)) known = false;
    else if (process.env[name]) return process.env[name];
    else at.unset = name;
    return "";
  });
  return known ? value : null;
}

const worse = (a, b) => (!a || (b && b[0] === "deny" && a[0] !== "deny") ? b : a);

// What the deletes and discards in a command line come to: ["deny" or "ask", why], or null.
function damage(line, at) {
  // What $( ) runs is looked at on its own; what it prints isn't known.
  let text = withoutBodies(line).replace(/\$\(\s*pwd\s*\)|`pwd`/g, "$PWD");
  let verdict = null;
  for (let m; (m = /\$\(([^()]*)\)/.exec(text)); ) {
    verdict = worse(verdict, damage(m[1], { ...at, vars: new Map(at.vars) }));
    text = `${text.slice(0, m.index)}$_${text.slice(m.index + m[0].length)}`;
  }
  const commands = commandsIn(text, at.powershell);
  const outside = []; // after ( cd x; ... ) the shell is back where it was
  commands.forEach((command, i) => {
    for (const group of command.groups) {
      if (group === "(") outside.push(at.cwd);
      else if (outside.length) at.cwd = outside.pop();
    }
    const words = [...command.words];
    // NAME=value, export NAME=value and $name = value set a variable; a word such as sudo or then leads a command.
    if (at.powershell && /^\$\w+$/.test(words[0]) && words[1] === "=") return void at.vars.set(words[0].slice(1), words.length === 3 ? valueOf(words[2], at) : null);
    if (/^(?:export|local|declare|readonly)$/.test(words[0])) words.shift();
    while (words.length && (LEADS.has(words[0]) || /^\w+=/.test(words[0]) || (LEADS.has(command.words[0]) && words[0].startsWith("-")))) {
      const [, name, value] = words.shift().match(/^(\w+)=([\s\S]*)$/) ?? [];
      if (name) at.vars.set(name, valueOf(value, at));
    }
    const [head, ...args] = words;
    if (!head) return;
    verdict = worse(verdict, damageOf(nameOf(head), args, at, commands[i - 1]?.piped ? commands[i - 1].words : []));
  });
  return verdict;
}

function damageOf(name, args, at, before) {
  if (/^(?:cd|chdir|pushd|set-location|sl)$/.test(name)) {
    const to = valueOf(args.filter((a) => !/^-\w/.test(a))[0] ?? "~", at);
    at.cwd = to === null || to === "-" || (at.cwd === null && !/^(?:[a-z]:|[\\/])/i.test(to)) ? null : placed(to, at.cwd, at.onWindows);
    if (at.cwd && isProject(at.cwd, at.home)) at.places = [...at.places, at.cwd];
    return null;
  }
  if (SHELLS.has(name)) {
    const script = args[args.findIndex((a) => /^-(?:\w*c|command)$/i.test(a)) + 1];
    return script && args.some((a) => /^-(?:\w*c|command)$/i.test(a)) ? damage(script, { ...at, powershell: /^p/.test(name), vars: new Map(at.vars) }) : null;
  }
  if (name === "cmd") {
    const [, ...rest] = args.slice(args.findIndex((a) => /^\/{1,2}c$/i.test(a))).map((a) => a.replace(/^\/\/(?=[a-z]$)/i, "/"));
    return rest.length ? damage(rest.length === 1 ? rest[0] : rest.map((a) => `"${a}"`).join(" "), { ...at, powershell: true, vars: new Map(at.vars) }) : null;
  }
  if (name === "git") return discards(args, at);

  let targets = [];
  let everything = false; // find: whatever it matches, inside the project too
  if (name === "find") {
    const first = args.findIndex((a) => /^[-(!]/.test(a));
    const tests = first < 0 ? [] : args.slice(first);
    if (!tests.includes("-delete") && !tests.some((a, k) => /^-(?:exec|execdir|ok)$/.test(a) && nameOf(tests[k + 1]) === "rm")) return null;
    const names = tests.filter((_, k) => /^-i?name$/.test(tests[k - 1]));
    everything = !names.length || !names.every((n) => LEFTOVERS.test(n));
    targets = first === 0 ? ["."] : args.slice(0, first);
  } else if (/^(?:rm|ri|rd|rmdir|del|erase|remove-item)$/.test(name)) {
    const recursive = args.some((a) => (name === "rm" && !at.powershell ? /^(?:--recursive|-[a-zA-Z]*[rR][a-zA-Z]*)$/ : /^(?:-r(?:e(?:c(?:u(?:r(?:se?)?)?)?)?)?(?::\$true)?|-rf|-fr|\/s)$/i).test(a));
    if (!recursive) return null;
    const path = args.filter((a, k) => (args.indexOf("--") >= 0 && k > args.indexOf("--")) || (!/^-/.test(a) && !(name !== "rm" && /^\/[a-z]$/i.test(a)) && !(at.powershell && /^-(?:e(?:rrora|a)|wa|warninga|inc|exc|fi)/i.test(args[k - 1] ?? ""))));
    targets = at.powershell ? path.flatMap((a) => a.split(",")).filter(Boolean) : path;
    // Get-ChildItem x | Remove-Item deletes what is in x.
    if (!targets.length && /^(?:get-childitem|gci|ls|dir)$/.test(nameOf(before[0]))) targets = [before.slice(1).filter((a) => !/^-/.test(a))[0] ?? "."];
  } else return null;

  return targets.reduce((verdict, target) => {
    at.unset = undefined;
    const value = valueOf(target, at);
    if (!value) return verdict;
    let landing = whereItLands(value, at);
    if (!landing && everything && at.cwd !== null) {
      const p = placed(value, at.cwd, at.onWindows);
      if (!REBUILT.test(p) && !(at.temp && holds(at.temp, p)) && !/\/(?:tmp|temp|scratchpad)(?:\/|$)/i.test(p)) landing = ["ask", `find deletes everything it matches under ${p}`];
    }
    // Everywhere under the project is where find -name __pycache__ belongs.
    if (landing?.[1].endsWith("the whole project") && name === "find") landing = everything ? ["ask", "find deletes everything it matches in the project"] : null;
    return worse(verdict, landing && at.unset ? ["ask", `$${at.unset} isn't set in this command; if it is empty, this ${landing[1]}`] : landing);
  }, null);
}

// git checkout <files> and git restore <files>: ask when the files hold changes that are nowhere else, other than
// files a tool writes again (a lock file, generated code).
function discards(args, at) {
  let cwd = at.cwd;
  args = [...args];
  while (args[0]?.startsWith("-")) {
    const flag = args.shift();
    if (flag === "-C") cwd = cwd && placed(valueOf(args.shift() ?? "", at) ?? "", cwd, at.onWindows);
    else if (flag === "-c") args.shift();
  }
  const verb = args.shift();
  if (!cwd || !["checkout", "restore"].includes(verb)) return null;
  if (verb === "restore" && args.some((a) => a === "--staged" || /^-\w*S/.test(a)) && !args.some((a) => a === "--worktree" || /^-\w*W/.test(a))) return null;
  if (verb === "checkout" && args.some((a) => /^(?:-[bBtmp]|--(?:orphan|track|detach|merge|patch|ours|theirs|conflict)\b.*)$/.test(a))) return null;
  const dashes = args.indexOf("--");
  const files = dashes >= 0 ? args.slice(dashes + 1) : args.filter((a, k) => !a.startsWith("-") && !/^(?:-s|--source)$/.test(args[k - 1] ?? ""));
  if (!files.length) return null;
  const { stdout } = spawnSync("git", ["--no-optional-locks", "-C", cwd, "status", "--porcelain", "--untracked-files=no", "--", ...files], { encoding: "utf8", timeout: 5000 });
  const changed = (stdout ?? "").split("\n").filter(Boolean).map((l) => l.slice(3)).filter((f) => !GENERATED.test(f));
  return changed.length ? ["ask", `discards uncommitted changes in ${changed.slice(0, 3).join(", ")}${changed.length > 3 ? ` and ${changed.length - 3} more` : ""}`] : null;
}

// --- the answer -------------------------------------------------------------------------------------

function decide(command, { tool, cwd } = {}) {
  const powershell = tool ? tool === "PowerShell" : /\bRemove-Item\b|\$env:/i.test(command);
  // Ignore commit-message text (quotes, bash heredocs inside quotes, PowerShell
  // here-strings) so "docs: never run git reset --hard" isn't blocked.
  const plain = (line) =>
    line
      .replace(/(\s-[a-zA-Z]*m|\s--message)(=|\s+)(@'[\s\S]*?'@|@"[\s\S]*?"@|"[^"]*"|'[^']*')/g, "$1 MSG")
      .replace(/\\\r?\n/g, " ") // line continuations
      .replace(/\r?\n/g, " ; ") // separate lines are separate commands
      .replace(/"(?:[^"\\]|\\.)*"|'[^']*'|[;|&)]+/g, (part) => (/^["']/.test(part) ? part : ` ${part} `)) // a command can end right at one of these: git push --force; ls
      .replace(/\s+/g, " ");
  const cmd = plain(withoutPrintedText(command, powershell));
  for (const [re, why] of DENY) if (re.test(cmd)) return ["deny", why];

  let landed = null;
  if (cwd) {
    const home = process.env.HOME || process.env.USERPROFILE || homedir();
    const onWindows = /^[a-z]:/i.test(cwd);
    const at = { powershell, onWindows, line: command, vars: new Map(), home: placed(home, "", onWindows), cwd: placed(cwd, "", onWindows) };
    at.temp = placed(process.env.TMPDIR || process.env.TEMP || process.env.TMP || tmpdir(), "", onWindows);
    // The project is the repository around the folder the command runs in, or that folder: not the home folder, and
    // only to be kept whole when it holds repositories itself.
    const repository = repositoryAround(at.cwd, at.home);
    at.project = repository ?? (holds(at.cwd, at.home) ? null : at.cwd);
    at.places = at.project && (repository || !hasRepository(at.project)) ? [at.project] : [];
    landed = damage(command.replace(/\\\r?\n/g, " "), at);
    if (landed?.[0] === "deny") return landed;
  }
  for (const [re, why] of ASK) if (re.test(cmd)) return ["ask", why];
  const all = plain(command); // the text too: a file name can stand in quotes, and echo "$TOKEN" prints it
  for (const [re, why] of SECRETS) if (re.test(all)) return ["ask", why];
  return landed;
}

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.stderr.write("guard-commands: could not parse hook input; blocking to be safe.\n");
    process.exit(2);
  }
  const command = input?.tool_input?.command;
  if (typeof command !== "string") process.exit(0); // not a shell call

  let verdict;
  try {
    verdict = decide(command, { tool: input.tool_name, cwd: input.cwd });
  } catch (error) {
    process.stderr.write(`guard-commands: it failed on this command (${error.message}); blocking to be safe.\n`);
    process.exit(2);
  }
  if (!verdict) process.exit(0);
  const [decision, why] = verdict;

  if (decision === "deny") {
    process.stderr.write(
      `Blocked by guard-commands: ${why}.\n` +
        "If the user explicitly asked for this, tell them what it will change and let them run it themselves.\n"
    );
    process.exit(2);
  }
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "ask",
        permissionDecisionReason: `guard-commands: ${why}. Confirm before running.`,
      },
    })
  );
  process.exit(0);
});
