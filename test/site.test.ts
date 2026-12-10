import { describe, expect, test } from "vitest"
import home from "../index.html?raw"
import globe from "../globe/index.html?raw"
import sitemap from "../public/sitemap.xml?raw"
import robots from "../public/robots.txt?raw"
import llms from "../public/llms.txt?raw"
import headers from "../public/_headers?raw"

// The site's addresses, as the pages, the sitemap, robots.txt and llms.txt give them to search engines and AI engines:
// the portfolio at the root, the Weather Globe app at /globe/. One address per page everywhere, or they hold two copies
// of a page apart.
const SITE = "https://josephsalhi.com/"
const GLOBE = `${SITE}globe/`

const attr = (page: string, pattern: RegExp): string | undefined => page.match(pattern)?.[1]
const graph = (page: string) =>
  (JSON.parse(attr(page, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/) ?? "{}") as { "@graph": Array<{ url?: string }> })["@graph"]

describe("the site's addresses", () => {
  test("each page names its own as canonical and on its share card", () => {
    // each page has its own share picture: the portfolio's city, the globe's Earth
    for (const [page, url, image] of [[home, SITE, "og-home.jpg"], [globe, GLOBE, "og-image.jpg"]]) {
      expect(attr(page, /<link rel="canonical" href="([^"]+)"/)).toBe(url)
      expect(attr(page, /<meta property="og:url" content="([^"]+)"/)).toBe(url)
      expect(attr(page, /<meta property="og:image" content="([^"]+)"/)).toBe(`${SITE}${image}`)
      expect(attr(page, /<meta name="twitter:image" content="([^"]+)"/)).toBe(`${SITE}${image}`)
    }
  })

  test("are the ones the structured data, the sitemap, robots.txt and llms.txt name", () => {
    expect(graph(home).map((n) => n.url)).toEqual([SITE, SITE])
    expect(graph(globe).map((n) => n.url)).toEqual([SITE, GLOBE])
    expect(sitemap).toContain(`<loc>${SITE}</loc>`)
    expect(sitemap).toContain(`<loc>${GLOBE}</loc>`)
    expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`)
    expect(llms).toContain(`(${GLOBE})`)
  })

  test("are the only addresses of its own any of them gives", () => {
    const own = [home, globe, sitemap, robots, llms].join("\n").match(/https:\/\/[a-z0-9.-]*salhi\.com/g) ?? []
    expect(new Set(own)).toEqual(new Set([SITE.slice(0, -1)]))
  })

  test("the portfolio links to the globe", () => {
    expect(home).toContain('href="/globe/"')
  })
})

describe("the app manifest", () => {
  test("is served as one (application/manifest+json)", () => {
    expect(headers).toMatch(/^\/site\.webmanifest\s*\n\s+Content-Type: application\/manifest\+json\s*$/m)
  })
})

describe("the selected work", () => {
  test("has a screen in the scene for each project on the page", async () => {
    const { PROJECT_AT } = await import("../src/site/scene")
    const listed = home.match(/<li data-project="\d+"/g) ?? []
    const articles = home.match(/<article id="project-\d+"/g) ?? []
    expect(listed).toHaveLength(PROJECT_AT.length)
    expect(articles).toHaveLength(PROJECT_AT.length)
  })
})
