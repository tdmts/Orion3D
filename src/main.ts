import './style.css';
import { Orion3DApp } from '../engine/ui/Orion3DApp';

const params = new URLSearchParams(window.location.search);
const assemblySlug = params.get('assembly') || 'icees-labo-pc';

const appRoot = document.getElementById('app');
if (appRoot) {
  const app = new Orion3DApp(appRoot);
  void app.load(`./assemblies/${assemblySlug}/assembly.json`);
}
