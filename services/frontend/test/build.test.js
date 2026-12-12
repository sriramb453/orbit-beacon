
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');

test('frontend build copies all required files correctly', () => {
    execFileSync(process.execPath, [path.join(root, 'build.js')]);

    const files = ['index.html', 'app.js', 'style.css'];

    for (const file of files) {
        const source = fs.readFileSync(path.join(src, file), 'utf8');
        const output = fs.readFileSync(path.join(dist, file), 'utf8');

        assert.strictEqual(output, source, `${file} was not copied correctly`);
    }
});
