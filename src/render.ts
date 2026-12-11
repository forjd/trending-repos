import type { Repo, Snapshot } from "./types";

// The cron runs every 4 hours, so this is three missed runs in a row
export const STALE_AFTER_MS = 12 * 60 * 60 * 1000;

export function isStale(fetchedAt: string, now: Date): boolean {
	return now.getTime() - Date.parse(fetchedAt) > STALE_AFTER_MS;
}

// Link previews need absolute URLs. The workers.dev address points here too
export const SITE_URL = "https://trending.ddewhurst.com";
// Part of the page's ETag: bump it when the markup changes, so browsers don't revalidate an old page to 304
export const RENDER_VERSION = "5";
const TITLE = "Trending Repos: GitHub trending, with memory";
const DESCRIPTION =
	"The repositories gaining the most stars on GitHub today, charted every four hours with how many days each has trended.";
// public/og.png, made from scripts/og-image.html
const OG_IMAGE_ALT = "Trending Repos, with blue daily star gains and green badges for new repositories.";

// History in D1 starts here, so "days on" can't count further back
const HISTORY_START = "5\u00a0Oct\u00a02026";
// Give longer histories more weight.
const MID_RUN = 4;
const LONG_RUN = 7;

// "stars" (the default) ranks by stars today, stable so ties keep GitHub's order; "github" keeps github.com/trending's own order
export type ChartOrder = "github" | "stars";

export function renderPage(snapshot: Snapshot | null, now = new Date(), order: ChartOrder = "stars"): string {
	const byStars = order === "stars";
	const repos = byStars ? [...(snapshot?.repos ?? [])].sort((a, b) => b.starsToday - a.starsToday) : (snapshot?.repos ?? []);
	const totalToday = repos.reduce((sum, r) => sum + r.starsToday, 0);
	const newCount = repos.filter((r) => r.isNew).length;
	// Only worth calling out when there is something to beat; on a tie the higher position wins
	const topGainAt =
		repos.length > 1 ? repos.reduce((best, r, i) => (r.starsToday > repos[best].starsToday ? i : best), 0) : -1;
	// Gain bars scale to the day's biggest gain, so unsorted gains still compare at a glance
	const maxGain = Math.max(0, ...repos.map((r) => r.starsToday));
	const hasHistory = repos.some((r) => r.daysTrending !== undefined);
	const chart = repos.length
		? `<div class="heads" aria-hidden="true"><span>Rank</span><span>Repository</span><span>Days trending</span><span>Stars today</span></div>
		<ol class="rows" role="list">${repos.map((r, i) => renderRow(r, i + 1, i === topGainAt, maxGain, byStars)).join("")}</ol>`
		: `<div class="empty"><p class="empty-title">No trending data yet.</p><p>The first chart is compiled on the next 4-hour run.</p></div>`;

	const when = snapshot ? chartTime(snapshot.fetchedAt) : null;
	const stale =
		snapshot && isStale(snapshot.fetchedAt, now)
			? `<p class="stale" role="status">This chart is from ${timeAgo(snapshot.fetchedAt, now)}. Updates seem to have stopped, so it may be out of date.</p>`
			: "";

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<link rel="canonical" href="${SITE_URL}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Trending Repos">
<meta property="og:url" content="${SITE_URL}/">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:image" content="${SITE_URL}/og.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${OG_IMAGE_ALT}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#10131a" media="(prefers-color-scheme: dark)">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(FAVICON)}">
<link rel="preload" href="/fonts/archivo-v25-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>${CSS}</style>
</head>
<body>
<header>
	<div>
		<h1><span class="mark" aria-hidden="true"></span>Trending Repos</h1>
		<p>What’s gaining stars on GitHub, updated every four hours.</p>
	</div>
	${when && snapshot ? `<p class="when">
		<strong class="when-ago">Updated ${timeAgo(snapshot.fetchedAt, now)}</strong>
		<span>${when.day} · <time datetime="${esc(snapshot.fetchedAt)}">${when.time} UTC</time></span>
	</p>` : ""}
</header>
${stale}
${repos.length ? `<div class="key">
	<p class="summary">
		<span>${repos.length} ${repos.length === 1 ? "repo" : "repos"}</span>
		<span>+${formatFull(totalToday)} stars today</span>
		${newCount ? `<span class="stamp">${newCount} new</span>` : ""}
	</p>
	<nav class="sort" aria-label="Chart order"><a href="/"${byStars ? ` aria-current="page"` : ""}>Stars today</a><a href="/?sort=github"${byStars ? "" : ` aria-current="page"`}>GitHub's order</a></nav>
	<p class="sr-only">${byStars ? "Ranked by stars today." : "Ranked in GitHub's own trending order, not by stars today."}</p>
</div>` : ""}
<main>
	${chart}
	${repos.length > 1 ? `<p class="bar-note">Bars compare each gain with today’s largest gain.</p>` : ""}
	${hasHistory ? `<p class="note">We count each day on GitHub Trending once, starting on ${HISTORY_START}.${newCount ? " New marks a repository’s first day on GitHub Trending." : ""}</p>` : ""}
</main>
<footer>
	<p>Data from <a href="https://github.com/trending">github.com/trending</a> and the GitHub API. Not affiliated with GitHub.</p>
	<p class="foot-links"><a href="/api/trending">JSON</a><a href="https://github.com/forjd/trending-repos">Source</a><a href="https://models.ddewhurst.com/">Trending AI models</a><a href="https://ddewhurst.com" rel="author">ddewhurst.com</a></p>
</footer>
</body>
</html>`;
}

// In stars order No. 1 is the top gain already, so the chip only marks it in GitHub's order
function renderRow(repo: Repo, position: number, isTopGain: boolean, maxGain: number, byStars: boolean): string {
	const topics = (repo.topics ?? []).slice(0, 3);
	const description = repo.description ? cleanDescription(repo.description) : "";
	// Cut on the server at a word, with a short cut for phones,
	// a longer one for wider screens. Only one prints at a time
	const cuts = { long: clip(description, 150), mid: clip(description, 104), short: clip(description, 76) };
	const homepage = repo.homepage && /^https?:\/\//i.test(repo.homepage) && !pointsBackToGitHub(repo.homepage) ? repo.homepage : null;
	const langColor = repo.languageColor && /^#[\da-f]{3,8}$/i.test(repo.languageColor) ? repo.languageColor : null;
	// Restrict CSS background URLs to GitHub's numeric avatar paths and query parameters.
	const avatar = /^https:\/\/avatars\.githubusercontent\.com\/u\/\d+(?:\?[\w=&-]+)?$/.test(repo.avatarUrl ?? "") ? repo.avatarUrl : null;
	// The smallest gain still shows a sliver; no gain shows no bar
	const bar = maxGain > 0 && repo.starsToday > 0 ? Math.max(8, Math.round((repo.starsToday / maxGain) * 100)) : 0;

	return `
		<li class="row${position === 1 ? " one" : ""}${isTopGain && !byStars ? " top" : ""}">
			<span class="pos">${position}</span>
			<span class="avatar" aria-hidden="true"${avatar ? ` style="--photo:url(${esc(avatar)})"` : ""}>${avatar ? "" : esc(repo.owner.charAt(0))}</span>
			<div class="body">
				<a class="name" href="${esc(repo.url)}"><span class="who"><span class="owner">${esc(repo.owner)}</span><span class="sep"> / </span></span><span class="repo">${esc(repo.name)}</span></a>
				${renderDescription(description, cuts)}
				<p class="by">
					${repo.language ? `<span class="lang">${langColor ? `<span class="swatch" style="background:${langColor}"></span>` : ""}${esc(repo.language)}</span>` : ""}
					<span class="total" title="${formatFull(repo.stars)} stars in total">${STAR}<span aria-hidden="true">${formatCompact(repo.stars)}</span><span class="sr-only">${formatFull(repo.stars)} stars in total</span></span>
					<span class="forks" title="${formatFull(repo.forks)} forks">${FORK}<span aria-hidden="true">${formatCompact(repo.forks)}</span><span class="sr-only">${formatFull(repo.forks)} forks</span></span>
					${homepage ? `<span class="site-slot"><a class="site" href="${esc(homepage)}" rel="nofollow ugc noopener">${esc(hostname(homepage))}${ARROW}</a></span>` : ""}
				</p>
				${topics.length ? `<p class="topics"><span class="sr-only">Topics: </span>${topics.map((t) => `<span class="t">${esc(t)}</span>`).join(" ")}</p>` : ""}
			</div>
			<span class="on">${renderDaysOn(repo)}</span>
			<p class="gain">
				<span class="gain-n">+${formatFull(repo.starsToday)}<span class="sr-only"> stars today${isTopGain ? ", the top gain" : ""}</span></span>
				<span class="bar" aria-hidden="true"><span style="width:${bar}%"></span></span>
			</p>
		</li>`;
}

const FORK = `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="4" cy="3" r="2"/><circle cx="12" cy="3" r="2"/><circle cx="8" cy="13" r="2"/><path d="M4 5v1q0 2 2 2h4q2 0 2-2V5M8 8v3"/></svg>`;
// GitHub's own mark for a star count, so the total never reads as today's gain
const STAR = `<svg class="star" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 .9l2.2 4.6 5 .7-3.6 3.5.9 5L8 12.3l-4.5 2.4.9-5L.8 6.2l5-.7z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

// A homepage on github.com or one of its subdomains only leads back to GitHub, so it adds nothing.
// GitHub Pages sites live on *.github.io and stay
function pointsBackToGitHub(url: string): boolean {
	try {
		const host = new URL(url).hostname.toLowerCase();
		return host === "github.com" || host === "www.github.com" || host.endsWith(".github.com");
	} catch {
		return false;
	}
}

// Marks a link that leaves for the project's own site
const ARROW = `<svg class="ext" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M3 1.5h5.5V7M8.5 1.5 1.5 8.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;

// Three cuts at a word, one per width: long (big screens), mid (narrow screens),
// short (phones). The full text stays in the title
function renderDescription(full: string, cuts: { long: string; mid: string; short: string }): string {
	if (!full) return `<p class="desc desc-none">No description</p>`;
	if (cuts.short === full) return `<p class="desc">${esc(full)}</p>`;
	const text = (["long", "mid", "short"] as const).map((k) => `<span class="d-${k}">${esc(cuts[k])}</span>`).join("");
	return `<p class="desc" title="${esc(full)}">${text}</p>`;
}

function renderDaysOn(repo: Repo): string {
	if (repo.isNew) {
		return `<span aria-hidden="true"><span class="stamp" title="First day on GitHub trending">New</span></span><span class="sr-only">New today</span>`;
	}
	const days = repo.daysTrending;
	if (!days) return `<span class="none" aria-hidden="true">–</span><span class="sr-only">No history yet</span>`;
	return `<span aria-hidden="true"><span class="${days >= MID_RUN ? "run" : "plain"}"><span class="on-n${days >= LONG_RUN ? " long" : days >= MID_RUN ? " mid" : ""}">${days}</span><span class="on-l">${days === 1 ? "day" : "days"}</span></span></span><span class="sr-only">Trended on ${days} ${days === 1 ? "day" : "days"}</span>`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// Spelled out, because Intl's en-GB short month is "Sept" in some runtimes and "Sep" in others
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Sun 1 Nov 2026" and "16:00", in UTC. Null for a timestamp that doesn't parse, so the masthead drops it
export function chartTime(iso: string): { day: string; time: string } | null {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return null;
	const pad = (n: number) => String(n).padStart(2, "0");
	return {
		day: `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
		time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
	};
}

// GitHub descriptions often open with an emoji or a :shortcode:, which breaks the left edge of the column,
// and some carry bare URLs, which only add noise to a one-glance summary
function cleanDescription(text: string): string {
	const cleaned = text
		.replace(/^(?:[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{FE0F}\u{200D}\u{20E3}]|\s|:[a-z0-9_+-]+:)+/u, "")
		// A bare URL goes with any bracket around it; one glued to a word ("git+https://…") is not bare, so it stays
		.replace(/(^|\s)\(?https?:\/\/[^\s)]*[^\s).,;:!?]\)?/g, "$1")
		.replace(/\s{2,}/g, " ")
		.replace(/\s+([.,;:!?])/g, "$1")
		.trim()
		// "Docs: https://…" leaves "Docs:", so a dangling separator goes too
		.replace(/\s*[:\-–—|]$/u, "")
		.trim();
	return cleaned || text.trim();
}

// Shortens text to about `width` Latin characters (a CJK character counts as two), at a word or CJK boundary,
// without trailing punctuation before the ellipsis
export function clip(text: string, width: number): string {
	// By code point, so an emoji is never split in half
	const chars = Array.from(text);
	let used = 0;
	let cut = -1;
	for (let i = 0; i < chars.length; i++) {
		const ch = chars[i];
		const wide = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch);
		used += wide ? 2 : 1;
		if (used > width) {
			const head = chars.slice(0, cut > 0 ? cut : i).join("");
			return `${head.replace(/[\s,.;:!?|\-–—(\[]+$/u, "")}…`;
		}
		// Chinese and Japanese can break after any character; Korean spaces its words, so it breaks at spaces
		const breaksAfter = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch);
		if (ch === " ") cut = i;
		else if (breaksAfter) cut = i + 1;
	}
	return text;
}

function esc(text: string): string {
	return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function formatFull(n: number): string {
	return n.toLocaleString("en-US");
}

function formatCompact(n: number): string {
	return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n).toLowerCase();
}

function hostname(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

export function timeAgo(iso: string, now: Date): string {
	const minutes = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
	if (minutes < 1) return "just now";
	if (minutes < 60) return `${minutes} min ago`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
	const days = Math.round(hours / 24);
	return `${days} day${days === 1 ? "" : "s"} ago`;
}

const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path stroke="#164aff" stroke-width="5" d="M3 26 13 6M11 26 21 6M19 26 29 6"/></svg>`;

// Unicode ranges from Google Fonts' latin and latin-ext subsets. Font files are in public/fonts
const LATIN =
	"U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const LATIN_EXT =
	"U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF";

// Archivo is a variable font, so one file covers every weight we use
const fontFace = (family: string, file: string, weight: string, range: string) =>
	`@font-face { font-family: "${family}"; font-style: normal; font-weight: ${weight}; font-display: swap; src: url(/fonts/${file}) format("woff2"); unicode-range: ${range}; }`;

const CSS = `
${fontFace("Archivo", "archivo-v25-latin.woff2", "400 800", LATIN)}
${fontFace("Archivo", "archivo-v25-latin-ext.woff2", "400 800", LATIN_EXT)}
:root {
	color-scheme: light dark;
	--sheet: #ffffff;
	--ink: #10131a;
	--muted: #525969;
	--blue: #1046ed;
	--wash: #eff5ff;
	--rule: #dce1e9;
	--track: #e1e5ee;
	--head: #eef1f6;
	--mint: #d2fbe4;
	--green: #00663f;
}
@media (prefers-color-scheme: dark) {
	:root {
		--sheet: #10131a;
		--ink: #f4f6fc;
		--muted: #bbc3d3;
		--blue: #87acff;
		--wash: #182640;
		--rule: #303847;
		--track: #39445a;
		--head: #202633;
		--mint: #123e33;
		--green: #82efbc;
	}
}
* { box-sizing: border-box; }
body {
	margin: auto; max-width: 1240px; padding: 40px min(4%, 50px) 32px;
	background: var(--sheet); color: var(--ink);
	font: 15px/1.45 Archivo, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", "Noto Sans SC", sans-serif; font-variant-numeric: tabular-nums;
}
h1, p, ol { margin: 0; padding: 0; }
a { color: inherit; text-decoration: none; }
a:hover { text-decoration: underline; text-underline-offset: 3px; }
a:focus-visible { outline: 2px solid var(--blue); outline-offset: 3px; }
.sr-only, .topics { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
header, .key, footer { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
header { align-items: flex-start; color: var(--muted); font-size: 17px; }
h1 {
	display: flex; align-items: center; gap: .4em; margin-bottom: 7px;
	color: var(--ink); font-size: clamp(34px, 4.4vw, 56px); font-weight: 800; line-height: 1.05; letter-spacing: -.055em;
}
.mark {
	width: .92em; height: .7em; margin-inline: .18em; transform: skew(-28deg);
	background: linear-gradient(90deg, var(--blue) 23%, transparent 23% 38.5%, var(--blue) 38.5% 61.5%, transparent 61.5% 77%, var(--blue) 77%);
}
.when { text-align: right; font-size: 14px; margin-top: 6px; }
.when-ago { display: block; color: var(--ink); font-size: 17px; margin-bottom: 3px; }
.when-ago::before { content: ""; display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: #22bf65; margin-right: 9px; }
body:has(.stale) .when-ago::before { background: #ef952a; }
.stale, .empty { margin-top: 24px; padding: 20px; background: var(--head); }
.empty-title { font-size: 24px; font-weight: 700; }
.key { margin: 34px 0 22px; flex-wrap: wrap; }
.summary { display: flex; align-items: center; flex-wrap: wrap; gap: 18px; font-weight: 700; font-size: 19px; letter-spacing: -.02em; }
.summary span + span { border-left: 1px solid var(--rule); padding-left: 18px; }
.stamp { display: inline-block; background: var(--mint); color: var(--green); font-weight: 700; padding: 3px 10px; border-radius: 7px; font-size: 15px; }
.summary .stamp { border: none; padding: 3px 10px; font-size: .9em; }
.sort { display: flex; background: var(--head); border-radius: 9px; font-weight: 600; }
.sort a { flex: 1 0 auto; text-align: center; border-radius: inherit; padding: 11px 21px; }
.sort a:focus-visible { position: relative; z-index: 1; outline-color: var(--ink); }
.sort [aria-current], .top .gain-n { background: #1046ed; color: white; }
.heads, .row {
	display: grid; grid-template-columns: 60px minmax(0,1fr) 15% 22%;
	grid-template-areas: "rank repo days stars"; gap: 12px; align-items: center; padding: 14px 18px;
}
.heads { background: var(--head); font-weight: 700; position: sticky; top: 0; z-index: 1; padding-block: 11px; }
.heads :nth-child(3), .on { text-align: center; }
.row { border-bottom: 1px solid var(--rule); scroll-margin-top: 54px; }
.one, .row:hover, .row:focus-within { background: var(--wash); }
.pos { grid-area: rank; padding-left: 4px; font: 17px monospace; color: var(--muted); }

.row:nth-child(-n+9) .pos::before { content: "0" / ""; }
.avatar, .body { grid-area: repo; }
.avatar { width: 48px; height: 48px; display: grid; place-items: center; background: var(--head); font-weight: 700; text-transform: uppercase; border-radius: 10px; box-shadow: 0 0 0 1px var(--rule); }
@media (min-width: 761px) {
	.avatar { background: var(--head) var(--photo, none) center/cover; }
}
.body { margin-left: 65px; overflow-wrap: anywhere; }
.name { font-size: 19px; line-height: 1.2; letter-spacing: -.02em; font-weight: 500; scroll-margin-top: 65px; }
.repo { font-weight: 800; }
.sep, .desc, .by, .on, .note, footer { color: var(--muted); }
.desc { margin: 3px 0 7px; line-height: 1.35; }
.desc-none { font-style: italic; }
.d-mid, .d-short { display: none; }
.by, .by > span, .site { display: flex; align-items: center; gap: 5px; }
.by { flex-wrap: wrap; gap: 4px 16px; font-size: 13px; }
.swatch { width: 10px; height: 10px; border-radius: 50%; }
.site { color: var(--blue); scroll-margin-top: 60px; }
.site-slot { border-left: 1px solid var(--rule); padding-left: 14px; min-width: 0; }
.on { grid-area: days; font-size: 17px; }
.on-l { margin-left: .25em; }
.run { color: var(--ink); font-weight: 600; }
.long { font-weight: 800; }
.gain { grid-area: stars; color: var(--blue); font-size: 24px; font-weight: 800; letter-spacing: -.025em; }
.top .gain-n { padding: 2px 6px; border-radius: 5px; }
.bar, .bar span { display: block; height: 8px; border-radius: 6px; }
.bar { background: var(--track); margin-top: 6px; }
.bar span { background: var(--blue); }
.bar-note, .note, footer { color: var(--muted); font-size: 13px; margin-top: 20px; }
.bar-note + .note { margin-top: 3px; }
footer { align-items: baseline; flex-wrap: wrap; }
footer a { color: var(--ink); font-weight: 600; }
.foot-links { display: flex; flex-wrap: wrap; gap: 14px; }
@media (forced-colors: active) {
	.sort [aria-current] { text-decoration: underline double; }
	.bar span { background: CanvasText; forced-color-adjust: none; }
}
@media (max-width: 1000px) {
	.heads, .row { grid-template-columns: 44px minmax(0,1fr) 115px 17%; padding-inline: 10px; }
	.d-long { display: none; }
	.d-mid { display: inline; }
	.summary { font-size: 16px; gap: 12px; }
	.sort a { padding-inline: 14px; }
	.avatar { width: 36px; height: 36px; }
	.body { margin-left: 49px; }
}
@media (min-width: 761px) and (max-width: 1000px) {
	.topics { position: static; width: auto; height: auto; overflow: visible; clip-path: none; font-size: 12px; color: var(--muted); margin-top: 4px; }
	.t + .t::before { content: "· " / ""; }
}
@media (max-width: 760px) {
	body { padding: 24px 16px; }
	header, .key { display: block; }
	header { font-size: 14px; }
	.when { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 4px; margin-top: 12px; font-size: 12px; }
	.when-ago { font-size: 13px; margin-right: 5px; }
	.when-ago::before { width: 7px; height: 7px; margin-right: 5px; }
	.key { margin: 20px 0 14px; }
	.summary { gap: 10px; margin-bottom: 12px; font-size: clamp(13px, 4vw, 17px); }
	.summary span + span { padding-left: 10px; }
	.heads, .row { margin-inline: -8px; grid-template-columns: 32px minmax(0,1fr) auto; column-gap: 9px; padding-inline: 8px; }
	.heads { display: flex; font-size: 12px; }
	.heads :nth-child(3), .avatar, .d-mid { display: none; }
	.heads :last-child { margin-left: auto; }
	.row { grid-template-areas: "rank repo stars" "rank repo days"; align-items: start; row-gap: 6px; grid-template-rows: auto 1fr; }
	.body { margin: 0; }
	.pos { font-size: 14px; padding-top: 2px; }
	.name { display: inline-block; font-size: 17px; padding-block: 5px; margin-block: -5px; }
	.site { min-height: 32px; }
	.repo { text-decoration: underline; text-underline-offset: 3px; }
	.owner { font-size: 14px; }
	.desc { font-size: 14px; }
	.d-short { display: inline; }
	.by { gap: 5px 10px; font-size: 12px; }
	.site-slot { border: none; padding: 0; }
	.gain, .on { text-align: right; }
	.gain { font-size: 18px; line-height: 1.25; min-width: 65px; }
	.bar, .bar span { height: 5px; }
	.on, .stamp { font-size: 13px; }
	.foot-links a { padding-block: 8px; }
}
@media (max-width: 380px) {
	h1 { font-size: 9vw; }
	.sort a { font-size: 14px; }
	.summary { gap: 6px; }
}
`;
