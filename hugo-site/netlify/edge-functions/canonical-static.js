// 301 the original request only. A forced redirect from the .html file is
// reapplied when Pretty URLs serves /x from x.html, and a forced /x/ -> /x
// rule also matches /x. Both loop. This function sees the browser path.

const HANDOUTS = new Set([
  "alcohol-use-disorder",
  "antihistamines-anticholinergics",
  "atypical-antipsychotics",
  "behavioral-activation",
  "benzodiazepines",
  "boundaries",
  "bupropion",
  "calming-anxiety",
  "cannabis-use-disorder",
  "carbamazepine",
  "clozapine",
  "communication",
  "dementia-behaviors",
  "dementia-caregiver-care",
  "dementia-communication",
  "dementia-home-safety",
  "dementia-later-stages",
  "dementia-planning",
  "diet-exercise",
  "domestic-violence",
  "domestic-violence-resources",
  "exposure-hierarchies",
  "gabapentinoids",
  "grounding",
  "healthy-habits-gratitude",
  "hypnotics",
  "insomnia-sleep-hygiene",
  "lamotrigine",
  "lithium",
  "maois",
  "methamphetamine-use-disorder",
  "mirtazapine",
  "mood-tracking",
  "nicotine-dependence",
  "opioid-use-disorder",
  "oxcarbazepine",
  "progressive-relaxation",
  "safety-plan",
  "self-care-plan",
  "smart-goals",
  "snris",
  "ssris",
  "stimulants",
  "stress-burnout",
  "tcas",
  "typical-antipsychotics",
  "understanding-dementia",
  "valproate",
  "worry-management"
]);

const LEGAL = ["privacy", "legal-disclaimer", "editorial-policy", "about", "contact", "support"];

export function canonicalPath(pathname) {
  if (!pathname || pathname === "/") return null;

  // Directory index. Named handouts stay extensionless with no trailing slash.
  // Redirect only when the browser path differs, so /handouts/ is not sent to itself.
  if (
    pathname === "/handouts" ||
    pathname === "/handouts/" ||
    pathname === "/handouts/index" ||
    pathname === "/handouts/index/" ||
    pathname === "/handouts/index.html" ||
    pathname === "/handouts/index.html/"
  ) {
    return "/handouts/";
  }

  for (let i = 0; i < LEGAL.length; i++) {
    const page = LEGAL[i];
    if (
      pathname === "/" + page ||
      pathname === "/" + page + "/" ||
      pathname === "/" + page + ".html" ||
      pathname === "/" + page + ".html/" ||
      pathname === "/" + page + "/index.html"
    ) {
      return "/" + page;
    }
  }

  const index = pathname.match(/^\/handouts\/([a-z0-9-]+)\/index\.html$/);
  if (index && HANDOUTS.has(index[1])) return "/handouts/" + index[1];

  let path = pathname;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const hand = path.match(/^\/handouts\/([a-z0-9-]+)(?:\.html)?$/);
  if (hand && HANDOUTS.has(hand[1])) return "/handouts/" + hand[1];
  return null;
}

export default async (request, context) => {
  const url = new URL(request.url);
  const canonical = canonicalPath(url.pathname);
  if (!canonical || canonical === url.pathname) return context.next();
  url.pathname = canonical;
  return Response.redirect(url, 301);
};

export const config = {
  onError: "bypass",
  path: [
    "/handouts",
    "/handouts/",
    "/handouts/*",
    "/privacy",
    "/privacy/",
    "/privacy.html",
    "/privacy.html/",
    "/privacy/index.html",
    "/legal-disclaimer",
    "/legal-disclaimer/",
    "/legal-disclaimer.html",
    "/legal-disclaimer.html/",
    "/legal-disclaimer/index.html",
    "/editorial-policy",
    "/editorial-policy/",
    "/editorial-policy.html",
    "/editorial-policy.html/",
    "/editorial-policy/index.html",
    "/about",
    "/about/",
    "/about.html",
    "/about.html/",
    "/about/index.html",
    "/contact",
    "/contact/",
    "/contact.html",
    "/contact.html/",
    "/contact/index.html",
    "/support",
    "/support/",
    "/support.html",
    "/support.html/",
    "/support/index.html"
  ]
};
