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
