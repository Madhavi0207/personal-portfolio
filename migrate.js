// Run once from the repo root: node migrate.js
'use strict';
const fs = require('fs');
const path = require('path');

const PAGES = ['index', 'resume', 'projects', 'contact'];
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s.trimStart()); };
const rm = f => fs.rmSync(f, { recursive: true, force: true });
const walk = d => !fs.existsSync(d) ? [] : fs.readdirSync(d, { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

if (!fs.existsSync('src/pug/index.pug')) throw new Error('Run this in the old repo root (src/pug not found).');

// Stop before touching anything if dist/ holds files the build cannot recreate
const known = new Set([...PAGES.map(p => `${p}.html`), 'css/styles.css', 'js/scripts.js']);
const extra = walk('dist').map(f => path.relative('dist', f).split(path.sep).join('/'))
    .filter(f => !known.has(f) && !f.startsWith('assets/'));
if (extra.length) throw new Error(`Move these out of dist/ first (e.g. into src/assets): ${extra.join(', ')}`);
if (fs.existsSync('dist/assets')) fs.cpSync('dist/assets', 'src/assets', { recursive: true, force: false });

// Pages: keep your content exactly, move the shared parts into one layout
for (const name of PAGES) {
    const src = read(`src/pug/${name}.pug`);
    const title = src.match(/^\s*title (.*)$/m)[1].trim();
    const bodyClass = src.match(/^\s*body\.(\S+)/m)[1].split('.').join(' ');
    let body = src.split(/include includes\/navbar\.pug[^\n]*\n/)[1];
    let [content, after] = body.split(/include includes\/footer\.pug/);
    content = content.replace(/\n\s*\/\/ Footer\s*$/, '\n').replace(/include includes\//g, 'include ../partials/');
    after = after.split(/include includes\/scripts\.pug/)[1];
    const indent = (block, n) => {
        const lines = block.replace(/^\s*\n/, '').trimEnd().split('\n');
        const min = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
        return lines.map(l => l.trim() ? ' '.repeat(n) + l.slice(min) : '').join('\n');
    };
    let out = `extends ../layouts/base.pug\n\nblock config\n    - var title = ${JSON.stringify(title)}\n    - var bodyClass = '${bodyClass}'\n\nblock content\n${indent(content, 4)}\n`;
    if (after.trim()) out += `\nblock scripts\n${indent(after, 4)}\n`;
    write(`src/pages/${name}.pug`, out);
}

for (const f of ['navbar', 'footer', 'scripts', 'svg-dots']) {
    write(`src/partials/${f}.pug`, read(`src/pug/includes/${f}.pug`));
}
write('src/partials/styles.pug', read('src/pug/includes/css.pug'));

write('src/layouts/base.pug', `
block config

doctype html
html(lang='en')
    head
        include ../partials/chat-widget.pug
        include ../partials/analytics.pug
        meta(charset='utf-8')
        meta(name='viewport', content='width=device-width, initial-scale=1, shrink-to-fit=no')
        meta(name='description', content='')
        meta(name='author', content='')
        title= title
        link(rel='icon', type='image/x-icon', href='assets/favicon.ico')
        include ../partials/styles.pug
    body(class=bodyClass)
        noscript
            iframe(src='https://www.googletagmanager.com/ns.html?id=GTM-KMLDWCKP', height='0', width='0', style='display:none;visibility:hidden')
        main.flex-shrink-0
            include ../partials/navbar.pug
            block content
        include ../partials/footer.pug
        include ../partials/scripts.pug
        block scripts
`);

// These existed only in dist/*.html, so a rebuild would have erased them
write('src/partials/analytics.pug', `
// Google Tag Manager
script.
    (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
    new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
    j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
    'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
    })(window,document,'script','dataLayer','GTM-KMLDWCKP');
// Google Analytics
script(async, src='https://www.googletagmanager.com/gtag/js?id=G-GNM9162Z49')
script.
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-GNM9162Z49');
`);
write('src/partials/chat-widget.pug', `
link(rel='stylesheet', href='https://omnichannel.tingting.io/static/webchat/chat-widget.css?v=21')
script(src='https://omnichannel.tingting.io/static/webchat/chat-widget.js?v=21')
script.
    OmniChat.init({
        baseUrl: "https://omnichannel.tingting.io",
        clientToken: "a5rryw4y2ood0qowvbpg6aqzgk5wnrkc",
        primaryColor: "#b33737",
        backgroundColor: "#ffffff",
        textColor: "#333333",
        agentName: "Madhu",
        greeting: "Hello, this is madhavi. How can i help you",
        iconUrl: ""
    });
`);

write('scripts/build.js', `
'use strict';
const fs = require('fs');
const path = require('path');
const pug = require('pug');
const sass = require('sass');
const postcss = require('postcss');
const autoprefixer = require('autoprefixer');
const prettier = require('prettier');

process.chdir(path.join(__dirname, '..'));

function build() {
    fs.rmSync('dist', { recursive: true, force: true });
    fs.mkdirSync('dist/css', { recursive: true });

    for (const file of fs.readdirSync('src/pages')) {
        const html = pug.renderFile(path.join('src/pages', file));
        // Prettier's line breaks affect spacing between inline elements, so keep it
        fs.writeFileSync(path.join('dist', file.replace('.pug', '.html')), prettier.format(html, {
            parser: 'html', printWidth: 1000, tabWidth: 4, htmlWhitespaceSensitivity: 'ignore',
        }));
    }

    const { css } = sass.compile('src/scss/styles.scss', { loadPaths: ['node_modules'] });
    const result = postcss([autoprefixer]).process(css, { from: undefined });
    fs.writeFileSync('dist/css/styles.css', result.css);

    fs.cpSync('src/js', 'dist/js', { recursive: true });
    fs.cpSync('src/assets', 'dist/assets', { recursive: true });
    console.log('Built dist/');
}

module.exports = build;
if (require.main === module) build();
`);
write('scripts/dev.js', `
'use strict';
const browserSync = require('browser-sync').create();
const build = require('./build');

build();
browserSync.init({ server: 'dist', online: false });

let timer;
browserSync.watch('src/**/*', { ignoreInitial: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        try { build(); browserSync.reload(); } catch (err) { console.error(err.message); }
    }, 300);
});
`);

const old = JSON.parse(read('package.json'));
write('package.json', JSON.stringify({
    name: 'madhavi-portfolio',
    version: '1.0.0',
    private: true,
    license: 'MIT',
    scripts: { build: 'node scripts/build.js', start: 'node scripts/dev.js' },
    dependencies: old.dependencies,
    devDependencies: Object.fromEntries(['autoprefixer', 'browser-sync', 'postcss', 'prettier', 'pug', 'sass']
        .map(d => [d, old.devDependencies[d]])),
}, null, 2) + '\n');

write('.gitignore', 'node_modules/\ndist/\n.DS_Store\n*.log\n');
write('README.md', `
# Madhavi Paudel: Portfolio

Built with Pug, SCSS and Bootstrap 5.

    npm install
    npm start        # local preview with live reload
    npm run build    # production files in dist/

Edit pages in \`src/pages\`, shared parts in \`src/partials\`, images in \`src/assets\`.

Based on the Start Bootstrap "Personal" template (MIT, see LICENSE).
`);

['src/pug', 'dist', 'package-lock.json', ...['build-assets', 'build-pug', 'build-scripts', 'build-scss', 'clean',
    'render-assets', 'render-pug', 'render-scripts', 'render-scss', 'sb-watch', 'start', 'start-debug']
    .map(s => `scripts/${s}.js`), __filename].forEach(rm);
console.log('Done. Now run: npm install && npm start');
