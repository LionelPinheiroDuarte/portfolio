const path = require("node:path");
const syntaxHighlight = require("@11ty/eleventy-plugin-syntaxhighlight");
const {EleventyI18nPlugin} = require('@11ty/eleventy');
const browserslist = require("browserslist");
const { bundle, browserslistToTargets } = require("lightningcss");

module.exports = function (eleventyConfig) {
  eleventyConfig.addPlugin(syntaxHighlight);
  eleventyConfig.addPlugin(EleventyI18nPlugin, {
    defaultLanguage: 'fr'
  });
  const byOrder = (a, b) => (a.data.order ?? 99) - (b.data.order ?? 99);
  eleventyConfig.addCollection("projects_en", function(collection) {
    return collection.getFilteredByGlob("src/en/projects/*.md").sort(byOrder);
  });
  eleventyConfig.addCollection("projects_fr", function(collection) {
    return collection.getFilteredByGlob("src/fr/projects/*.md").sort(byOrder);
  });
  // The bundled styles.css keeps design/fonts.css's relative url(fonts/…): LightningCSS
  // does not rebase it, so the fonts are served next to the bundle, at /styles/fonts/.
  eleventyConfig.addPassthroughCopy({ "./src/styles/design/fonts": "styles/fonts" });
  eleventyConfig.addPassthroughCopy("./src/images");
  eleventyConfig.addPassthroughCopy("./src/scripts.js");
  eleventyConfig.addPassthroughCopy("./src/media.js");

  // CSS: each entry file (no leading underscore) is bundled with its @imports
  // and minified; _partials and the vendored design-system files (styles/design/)
  // are only inlined, never written on their own.
  const cssTargets = browserslistToTargets(browserslist("defaults"));
  eleventyConfig.addExtension("css", {
    outputFileExtension: "css",
    compile: function (inputContent, inputPath) {
      if (path.basename(inputPath).startsWith("_")) return;
      if (inputPath.split(path.sep).join("/").includes("/styles/design/")) return;
      return () => {
        const { code } = bundle({ filename: inputPath, minify: true, targets: cssTargets });
        return code.toString();
      };
    },
  });

  eleventyConfig.addShortcode("year", () => `${new Date().getFullYear()}`);
  eleventyConfig.addFilter("isoDate", (date) => new Date(date).toISOString().substring(0, 10));
  eleventyConfig.addFilter("startsWith", (str, prefix) => str.startsWith(prefix));
  // Previous and next items around `url` in a collection (project pager)
  eleventyConfig.addFilter("neighbors", (collection, url) => {
    const i = collection.findIndex(item => item.url === url);
    return { prev: i > 0 ? collection[i - 1] : null, next: i >= 0 ? collection[i + 1] || null : null };
  });

  // One collection per tag and language (e.g. star_fr, webdev_en),
  // sorted by the `order` front matter field
  const categories = ["star", "automatisation", "webdev"];
  const languages = ["fr", "en"];

  categories.forEach(category => {
    languages.forEach(lang => {
      eleventyConfig.addCollection(`${category}_${lang}`, function(collectionApi) {
        return collectionApi.getFilteredByTag(category)
          .filter(item => item.url.startsWith(`/${lang}/`))
          .sort(byOrder);
      });
    });
  });

  return {
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    templateFormats: ["html", "njk", "md", "css"],
    dir: {
      input: "src",
      includes: "_includes",
    },
  };
};
