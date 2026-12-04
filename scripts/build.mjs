#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const EXT_DIR = path.join(ROOT, 'extension');
const DIST_DIR = path.join(ROOT, 'dist');
const ZIP_PATH = path.join(ROOT, 'cheesefork-english-chrome-edge.zip');

function copyDirSync(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const srcPath = path.join(src, entry.name);
        const dstPath = path.join(dst, entry.name);
        if (entry.isDirectory()) {
            copyDirSync(srcPath, dstPath);
        } else {
            fs.copyFileSync(srcPath, dstPath);
        }
    }
}

function validateExtension(dir) {
    const manifestPath = path.join(dir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
        throw new Error('Missing manifest.json in ' + dir);
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.manifest_version !== 3) {
        throw new Error('Expected manifest_version 3');
    }

    const filesToCheck = [];
    if (manifest.icons) {
        filesToCheck.push(...Object.values(manifest.icons));
    }
    if (manifest.action?.default_popup) {
        filesToCheck.push(manifest.action.default_popup);
    }
    if (manifest.action?.default_icon) {
        filesToCheck.push(...Object.values(manifest.action.default_icon));
    }
    if (manifest.background?.service_worker) {
        filesToCheck.push(manifest.background.service_worker);
    }
    for (const cs of manifest.content_scripts || []) {
        filesToCheck.push(...(cs.js || []), ...(cs.css || []));
    }
    for (const rr of manifest.declarative_net_request?.rule_resources || []) {
        filesToCheck.push(rr.path);
        const rulesPath = path.join(dir, rr.path);
        const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
        for (const rule of rules) {
            if (rule.action?.redirect?.extensionPath) {
                filesToCheck.push(rule.action.redirect.extensionPath.replace(/^\//, ''));
            }
        }
    }

    for (const rel of filesToCheck) {
        const full = path.join(dir, rel);
        if (!fs.existsSync(full)) {
            throw new Error(`Referenced extension asset missing: ${rel}`);
        }
    }
    return manifest;
}

fs.rmSync(DIST_DIR, { recursive: true, force: true });
copyDirSync(EXT_DIR, DIST_DIR);
const manifest = validateExtension(DIST_DIR);

const dataDir = path.join(DIST_DIR, 'data');
const dataFiles = fs.existsSync(dataDir) ? fs.readdirSync(dataDir) : [];
console.log(`Built ${manifest.name} v${manifest.version} -> ${DIST_DIR}`);
console.log(`Bundled data files (${dataFiles.length}): ${dataFiles.join(', ') || 'none yet'}`);

if (process.argv.includes('--zip')) {
    if (fs.existsSync(ZIP_PATH)) {
        fs.unlinkSync(ZIP_PATH);
    }
    if (process.platform === 'win32') {
        execFileSync('powershell.exe', [
            '-NoProfile',
            '-Command',
            `$ProgressPreference = 'SilentlyContinue'; Compress-Archive -Path '${DIST_DIR}\\*' -DestinationPath '${ZIP_PATH}' -Force`
        ], { stdio: 'inherit' });
    } else {
        execFileSync('zip', ['-rq', ZIP_PATH, '.'], { cwd: DIST_DIR, stdio: 'inherit' });
    }
    console.log(`Packaged zip -> ${ZIP_PATH}`);
}
