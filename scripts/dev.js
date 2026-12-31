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
