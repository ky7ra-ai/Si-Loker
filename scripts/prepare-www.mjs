// Menyalin Leaflet dan MarkerCluster dari node_modules ke www/vendor
// supaya aplikasi tidak bergantung pada CDN saat dijalankan di HP.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const out = join(root, 'www', 'vendor');

const leaflet = join(nm, 'leaflet', 'dist');
const cluster = join(nm, 'leaflet.markercluster', 'dist');

for (const dir of [leaflet, cluster]) {
  if (!existsSync(dir)) {
    console.error(`Tidak ditemukan: ${dir}\nJalankan "npm install" dulu.`);
    process.exit(1);
  }
}

mkdirSync(join(out, 'leaflet'), { recursive: true });
mkdirSync(join(out, 'markercluster'), { recursive: true });

cpSync(join(leaflet, 'leaflet.js'), join(out, 'leaflet', 'leaflet.js'));
cpSync(join(leaflet, 'leaflet.css'), join(out, 'leaflet', 'leaflet.css'));
cpSync(join(leaflet, 'images'), join(out, 'leaflet', 'images'), { recursive: true });
cpSync(join(cluster, 'leaflet.markercluster.js'), join(out, 'markercluster', 'leaflet.markercluster.js'));
cpSync(join(cluster, 'MarkerCluster.css'), join(out, 'markercluster', 'MarkerCluster.css'));

console.log('Leaflet dan MarkerCluster disalin ke www/vendor');
