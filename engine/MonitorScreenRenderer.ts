import * as THREE from 'three';
import type { MonitorScreenState } from './types';

/**
 * Genereert en cachet scherpe 1024×576 (16:9) schermtextures voor het herbruikbare 24" laboscherm
 * (uit, AMI/Gigabyte POST, "Reboot and Select proper Boot device", en realistische foutmeldingen).
 */
export class MonitorScreenRenderer {
  private cache = new Map<MonitorScreenState, THREE.CanvasTexture>();

  public getTexture(state: MonitorScreenState): THREE.CanvasTexture {
    const existing = this.cache.get(state);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 576;
    const ctx = canvas.getContext('2d')!;
    this.draw(ctx, state);

    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    this.cache.set(state, tex);
    return tex;
  }

  public getLedColor(state: MonitorScreenState): { color: number; emissive: number; intensity: number } {
    if (state === 'off') {
      return { color: 0x1e242e, emissive: 0x000000, intensity: 0 };
    }
    if (state === 'error-no-signal' || state === 'error-cpu-power') {
      return { color: 0xf59e0b, emissive: 0xf59e0b, intensity: 0.9 };
    }
    if (state === 'error-ram' || state === 'error-cpu-fan') {
      return { color: 0xef4444, emissive: 0xef4444, intensity: 0.9 };
    }
    return { color: 0x22c55e, emissive: 0x22c55e, intensity: 0.95 };
  }

  private draw(ctx: CanvasRenderingContext2D, state: MonitorScreenState): void {
    const W = 1024;
    const H = 576;

    if (state === 'off') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#0a0d13');
      grad.addColorStop(0.5, '#10151f');
      grad.addColorStop(1, '#090c11');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      // Subtiele schuine glans op uitgeschakeld IPS-paneel
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(420, 0);
      ctx.lineTo(140, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      return;
    }

    if (state === 'post-running') {
      ctx.fillStyle = '#070a10';
      ctx.fillRect(0, 0, W, H);

      // Gigabyte Ultra Durable Splash-header
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, 94);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, 92, W, 3);

      ctx.font = '900 42px Arial, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('GIGABYTE', 48, 62);
      ctx.font = '700 20px Arial, sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('ULTRA DURABLE™  •  A520M S2H', 292, 60);

      // AMI UEFI POST-regels
      ctx.font = '600 21px Consolas, monospace';
      ctx.fillStyle = '#cbd5e1';
      const lines = [
        'AMI UEFI BIOS Version F15  (C) American Megatrends, Inc.',
        '',
        'CPU     : AMD Ryzen 3 4300G with Radeon Graphics (4C/8T @ 3.80 GHz)',
        'Memory  : 8192 MB  (G.Skill DDR4-2133 Single Channel — DDR4_A1)',
        'SATA3_0 : Intenso SSD SATA III TOP 128GB (6.0 Gbps — SMART OK)',
        'USB     : 1 Keyboard (AZERTY BE) detected',
        'Fan     : CPU_FAN 1420 RPM [OK]  •  SYS_FAN1 1080 RPM [OK]',
        '',
        'Power-On Self-Test (POST) in progress...  [ OK ]'
      ];
      lines.forEach((line, i) => {
        if (line.includes('[ OK ]')) ctx.fillStyle = '#4ade80';
        else ctx.fillStyle = '#d6e0ee';
        ctx.fillText(line, 48, 152 + i * 36);
      });

      // Onderbalk met BIOS/Boot sneltoetsen
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, H - 64, W, 64);
      ctx.font = '700 19px Consolas, monospace';
      ctx.fillStyle = '#93c5fd';
      ctx.fillText('<DEL> BIOS Setup    <F12> Boot Menu    <END> Q-Flash', 48, H - 25);
      return;
    }

    if (state === 'boot-device') {
      ctx.fillStyle = '#05070b';
      ctx.fillRect(0, 0, W, H);

      // Compacte POST-samenvatting bovenaan
      ctx.fillStyle = '#0d1420';
      ctx.fillRect(0, 0, W, 74);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, 72, W, 3);
      ctx.font = '700 20px Consolas, monospace';
      ctx.fillStyle = '#86efac';
      ctx.fillText('✓ POST OK   |   A520M S2H  •  Ryzen 3 4300G  •  8 GB DDR4  •  Intenso 128 GB SSD', 36, 46);

      // Authentieke AMI/UEFI bootmelding op lege labo-SSD
      ctx.font = '600 28px Consolas, monospace';
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText('Reboot and Select proper Boot device', 48, 176);
      ctx.fillText('or Insert Boot Media in selected Boot device and press a key_', 48, 220);

      // Educatieve statuskaart onderaan voor de student
      ctx.fillStyle = 'rgba(21, 128, 61, 0.22)';
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2.5;
      ctx.fillRect(48, 360, W - 96, 146);
      ctx.strokeRect(48, 360, W - 96, 146);

      ctx.font = '800 22px Arial, sans-serif';
      ctx.fillStyle = '#4ade80';
      ctx.fillText('POST OK — OPSTARTCYCLUS NORMAAL (GEEN BESTURINGSSYSTEEM)', 76, 410, W - 152);
      ctx.font = '500 19px Arial, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Alle hardwarecomponenten zijn correct herkend zonder biepcodes of fouten.', 76, 448, W - 152);
      ctx.fillText('De melding hierboven is normaal: op de labo-SSD staat geen besturingssysteem.', 76, 480, W - 152);
      return;
    }

    if (state === 'error-no-signal') {
      ctx.fillStyle = '#080b10';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#141c2b';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 4;
      ctx.fillRect(232, 168, 560, 224);
      ctx.strokeRect(232, 168, 560, 224);

      ctx.font = '800 34px Arial, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText('HDMI 1 — NO SIGNAL', W / 2, 246);
      ctx.font = '500 22px Arial, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Controleer HDMI-kabel op moederbord (of GPU)', W / 2, 298);
      ctx.fillText('en controleer de PCIe x16-insteekkaart.', W / 2, 334);
      ctx.textAlign = 'left';
      return;
    }

    if (state === 'error-cpu-power') {
      ctx.fillStyle = '#07090e';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(180, 83, 9, 0.25)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.fillRect(88, 128, W - 176, 310);
      ctx.strokeRect(88, 128, W - 176, 310);

      ctx.font = '900 28px Arial, sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('ZWART SCHERM — GEEN CPU-VOEDING (ATX_12V)', 124, 194);
      ctx.font = '600 22px Consolas, monospace';
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText('Symptoom : Ventilatoren draaien, maar geen POST en geen beeld.', 124, 256);
      ctx.fillText('Oorzaak  : 8-pins ATX_12V stekker linksboven vergeten!', 124, 296);
      ctx.fillStyle = '#fde68a';
      ctx.fillText('Oplossing: Spanningsloos maken -> ATX_12V (4+4-pin) vastklikken.', 124, 356);
      return;
    }

    if (state === 'error-ram') {
      ctx.fillStyle = '#0a0709';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(185, 28, 28, 0.28)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.fillRect(88, 124, W - 176, 326);
      ctx.strokeRect(88, 124, W - 176, 326);

      ctx.font = '900 28px Arial, sans-serif';
      ctx.fillStyle = '#f87171';
      ctx.fillText('POST FOUT — RAM NIET GEDETECTEERD', 124, 192);
      ctx.font = '700 24px Consolas, monospace';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('Biepcode : 3× lang (of herhaalde bieptonen)', 124, 250);
      ctx.font = '600 22px Consolas, monospace';
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText('Oorzaak  : DDR4-module ontbreekt of zit niet volledig vast.', 124, 298);
      ctx.fillStyle = '#fecaca';
      ctx.fillText('Oplossing: Druk module recht in DDR4_A1 tot BEIDE klemmen klikken.', 124, 356);
      return;
    }

    // error-cpu-fan
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, W, 76);
    ctx.font = '800 28px Consolas, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('AMI UEFI BIOS — HARDWARE MONITOR ALERT', 44, 48);

    ctx.font = '700 32px Consolas, monospace';
    ctx.fillStyle = '#f87171';
    ctx.fillText('CPU Fan Error!  (0 RPM detected on CPU_FAN)', 48, 168);

    ctx.font = '600 22px Consolas, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('CPU_FAN Speed : N/A', 48, 232);
    ctx.fillText('SYS_FAN1 Speed: 1410 RPM  <-- Koeler op verkeerde header?', 48, 272);
    ctx.fillText('', 48, 312);
    ctx.fillStyle = '#fde047';
    ctx.fillText('Sluit de 4-pins kabel van de Wraith Stealth koeler aan op CPU_FAN!', 48, 354);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Press F1 to Run SETUP', 48, 444);
  }

  public dispose(): void {
    for (const tex of this.cache.values()) {
      tex.dispose();
    }
    this.cache.clear();
  }
}
