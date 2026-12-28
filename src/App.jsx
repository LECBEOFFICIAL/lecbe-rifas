import React, { useState, useMemo, useEffect, useRef, memo } from 'react';
import { 
  User, Lock, CheckCircle2, Info, Settings, UserPlus, LogOut, Edit3, Trash2, 
  Phone, Instagram, DollarSign, CreditCard, Check, X, Shield, ArrowLeft, Mail, HelpCircle, Eye, EyeOff,
  Menu, Bell, Home, MessageSquare, Briefcase, Search, Wallet, Coins, Clover, HeartHandshake, Users, History,
  Camera, Share2, Smile, Sliders, Plus, Trophy, Link2, Copy, ClipboardPaste,
  Download, Upload, HardDrive, Loader2
} from 'lucide-react';

// Paleta de colores para asignar dinámicamente a personas
const COLOR_PALETTE = [
  { name: 'Azul Indigo', bg: 'bg-indigo-600', text: 'text-indigo-600', border: 'border-indigo-600', bgLight: 'bg-indigo-50', badge: 'bg-indigo-100 text-indigo-800' },
  { name: 'Esmeralda', bg: 'bg-emerald-600', text: 'text-emerald-600', border: 'border-emerald-600', bgLight: 'bg-emerald-50', badge: 'bg-emerald-100 text-emerald-800' },
  { name: 'Púrpura', bg: 'bg-purple-600', text: 'text-purple-600', border: 'border-purple-600', bgLight: 'bg-purple-50', badge: 'bg-purple-100 text-purple-800' },
  { name: 'Ámbar', bg: 'bg-amber-600', text: 'text-amber-600', border: 'border-amber-600', bgLight: 'bg-amber-50', badge: 'bg-amber-100 text-amber-800' },
  { name: 'Rosa Neon', bg: 'bg-rose-600', text: 'text-rose-600', border: 'border-rose-600', bgLight: 'bg-rose-50', badge: 'bg-rose-100 text-rose-800' }
];

// Equivalentes hex de la paleta para las capturas en Canvas
const TAILWIND_BG_HEX = {
  'bg-indigo-600': '#4f46e5',
  'bg-emerald-600': '#059669',
  'bg-purple-600': '#9333ea',
  'bg-amber-600': '#d97706',
  'bg-rose-600': '#e11d48'
};

// Configuración de almacenamiento 100% local (IndexedDB + fallback a localStorage)
const DB_NAME = 'lecbe_rifas_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'snapshot_v1';
const LS_FALLBACK_KEY = 'lecbe_rifas_local_backup_v1';

const openLecbeDB = () => new Promise((resolve, reject) => {
  if (typeof window === 'undefined' || !window.indexedDB) {
    reject(new Error('IndexedDB no está disponible.'));
    return;
  }
  const request = window.indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = (event) => {
    const db = event.target.result;
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      db.createObjectStore(STORE_NAME);
    }
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error('No se pudo abrir IndexedDB.'));
});

const loadAppState = async () => {
  try {
    const db = await openLecbeDB();
    const data = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (data && typeof data === 'object') return data;
  } catch (e) {
    // Continúa al fallback de localStorage
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
  } catch (e) {
    return null;
  }
  return null;
};

const saveAppState = async (snapshot) => {
  try {
    const db = await openLecbeDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(snapshot, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return { ok: true, engine: 'indexeddb' };
  } catch (dbErr) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(snapshot));
        return { ok: true, engine: 'localstorage' };
      }
    } catch (lsErr) {
      return { ok: false, engine: 'none', error: lsErr?.message || dbErr?.message || 'Memoria llena' };
    }
    return { ok: false, engine: 'none', error: dbErr?.message || 'Sin almacenamiento disponible' };
  }
};

// Redimensiona y recorta al centro una imagen en formato Base64 ligero (JPEG)
const resizeImageToBase64 = (file, maxSize = 200, quality = 0.78) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
  reader.onload = (ev) => {
    const img = new Image();
    img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        const side = Math.min(srcW, srcH);
        const sx = Math.max(0, (srcW - side) / 2);
        const sy = Math.max(0, (srcH - side) / 2);
        const target = Math.min(maxSize, side);

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(target));
        canvas.height = Math.max(1, Math.round(target));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (err) {
        reject(err);
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

// =========================================================================
// UTILIDADES CANVAS PARA CAPTURAS DE ESTADO DE WHATSAPP (1080 × 1920, 100% LOCAL)
// =========================================================================
const STATUS_W = 1080;
const STATUS_H = 1920;

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const truncateTextToWidth = (ctx, text, maxWidth) => {
  const str = String(text || '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ellipsis = '…';
  let len = str.length;
  while (len > 0 && ctx.measureText(str.slice(0, len) + ellipsis).width > maxWidth) {
    len -= 1;
  }
  return str.slice(0, Math.max(0, len)) + ellipsis;
};

const getInitials = (name) => {
  const clean = String(name || 'P').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
};

const loadImageSafe = (src) => new Promise((resolve) => {
  if (!src || src.startsWith('blob:')) {
    resolve({ img: null, corsBlocked: false });
    return;
  }
  const img = new Image();
  let settled = false;
  const timer = setTimeout(() => {
    if (!settled) {
      settled = true;
      resolve({ img: null, corsBlocked: !src.startsWith('data:') });
    }
  }, 3500);

  if (!src.startsWith('data:')) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    if (!settled) {
      settled = true;
      clearTimeout(timer);
      resolve({ img, corsBlocked: false });
    }
  };
  img.onerror = () => {
    if (!settled) {
      settled = true;
      clearTimeout(timer);
      resolve({ img: null, corsBlocked: !src.startsWith('data:') });
    }
  };
  img.src = src;
});

const preloadAvatarMap = async (urls) => {
  const unique = [...new Set(urls.filter((url) => url && !url.includes('ui-avatars.com/')))];
  const map = new Map();
  let hadCorsIssue = false;
  await Promise.all(
    unique.map(async (url) => {
      const res = await loadImageSafe(url);
      if (res.corsBlocked) hadCorsIssue = true;
      if (res.img) map.set(url, res.img);
    })
  );
  return { map, hadCorsIssue };
};

const drawCircularAvatar = (ctx, img, cx, cy, r, fallbackLabel, borderHex = '#ffffff', borderW = 3) => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img) {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const side = Math.min(srcW, srcH);
    const sx = (srcW - side) / 2;
    const sy = (srcH - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.font = `800 ${Math.round(r * 0.85)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(fallbackLabel), cx, cy + 1);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = borderW;
  ctx.stroke();
  ctx.restore();
};

const createStatusCanvas = () => {
  const canvas = document.createElement('canvas');
  canvas.width = STATUS_W;
  canvas.height = STATUS_H;
  const ctx = canvas.getContext('2d');
  // Fondo suave slate
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, STATUS_W, STATUS_H);
  return { canvas, ctx };
};

const drawStatusHeader = (ctx, { title, subtitle, pageIndex, totalPages }) => {
  const headerH = 240;
  const grad = ctx.createLinearGradient(0, 0, STATUS_W, headerH);
  grad.addColorStop(0, '#061026');
  grad.addColorStop(0.55, '#0b1b3d');
  grad.addColorStop(1, '#040b1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STATUS_W, headerH);

  // Ondas decorativas sutiles
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, STATUS_W, headerH);
  ctx.clip();
  ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
  ctx.beginPath();
  ctx.arc(980, 40, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.10)';
  ctx.beginPath();
  ctx.arc(100, 240, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Línea dorada inferior
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, headerH - 6, STATUS_W, 6);

  // Insignia LECBE RIFAS
  drawRoundedRect(ctx, 48, 36, 224, 42, 21);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ LECBE RIFAS', 160, 58);

  // Indicador de parte si hay varias capturas
  if (totalPages > 1) {
    const partLabel = `PARTE ${pageIndex + 1} DE ${totalPages}`;
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    const badgeW = ctx.measureText(partLabel).width + 44;
    const badgeX = STATUS_W - 48 - badgeW;
    drawRoundedRect(ctx, badgeX, 36, badgeW, 42, 21);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(partLabel, badgeX + badgeW / 2, 58);
  }

  // Título principal
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(truncateTextToWidth(ctx, title, STATUS_W - 96), 48, 148);

  // Subtítulo
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(truncateTextToWidth(ctx, subtitle, STATUS_W - 96), 48, 198);

  return headerH;
};

const drawStatusFooter = (ctx, leftText, rightText) => {
  const footerY = STATUS_H - 76;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(48, footerY, STATUS_W - 96, 2);
  ctx.fillStyle = '#475569';
  ctx.font = '700 23px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(leftText, 48, footerY + 38);
  ctx.fillStyle = '#b45309';
  ctx.textAlign = 'right';
  ctx.fillText(rightText, STATUS_W - 48, footerY + 38);
};

// Extrae un nombre legible desde un link de Instagram/Facebook o texto plano
const extractSocialInfo = (socialInput, fallbackName) => {
  const raw = (socialInput || '').trim();
  const displayFallback = (fallbackName || '').trim() || 'Participante';

  if (!raw) {
    return {
      handle: displayFallback,
      avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(displayFallback)}&background=0f172a&color=fbbf24&bold=true`
    };
  }

  let handle = raw;
  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const url = new URL(raw);
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        handle = parts[0].replace('@', '');
        if (handle === 'profile.php' && url.searchParams.get('id')) {
          handle = displayFallback;
        }
      }
    } else {
      handle = raw.replace('@', '');
    }
  } catch (e) {
    handle = raw.replace('@', '');
  }

  const finalName = displayFallback !== 'Participante' ? displayFallback : handle;

  return {
    handle,
    avatarUrl: `https://unavatar.io/${encodeURIComponent(handle)}?fallback=https://ui-avatars.com/api/?name=${encodeURIComponent(finalName)}&background=0f172a&color=fbbf24&bold=true`
  };
};

// Genera capturas 1080×1920 del Tablero LECBE
const generateBoardCaptures = async ({
  grid,
  people,
  startNumber,
  endNumber,
  totalFree,
  totalOccupied,
  totalNumbers,
  compactMode
}) => {
  const urls = [];
  grid.forEach((cell) => {
    if (!cell) return;
    const socialInfo = extractSocialInfo(cell.instagram, cell.fullName);
    const src = cell.avatarUrl || socialInfo.avatarUrl;
    if (src) urls.push(src);
  });
  const { map: avatarMap, hadCorsIssue } = await preloadAvatarMap(urls);

  const isCompact = Boolean(compactMode && totalNumbers <= 100);
  const cols = isCompact ? 10 : 5;
  const maxRows = 10;
  const perPage = cols * maxRows;
  const totalPages = Math.max(1, Math.ceil(grid.length / perPage));
  const pages = [];

  for (let p = 0; p < totalPages; p += 1) {
    const startIdx = p * perPage;
    const slice = grid.slice(startIdx, startIdx + perPage);
    const rangeStart = startNumber + startIdx;
    const rangeEnd = startNumber + startIdx + slice.length - 1;

    const { canvas, ctx } = createStatusCanvas();
    drawStatusHeader(ctx, {
      title: `Tablero LECBE (${startNumber} al ${endNumber})`,
      subtitle: totalPages > 1
        ? `Números ${rangeStart}–${rangeEnd}  •  Libres: ${totalFree}  •  Ocupados: ${totalOccupied}`
        : `Libres: ${totalFree}  •  Ocupados: ${totalOccupied}  •  Total: ${totalNumbers}`,
      pageIndex: p,
      totalPages
    });

    // Tarjeta blanca contenedora
    const cardX = 32;
    const cardY = 264;
    const cardW = STATUS_W - 64;
    const cardH = 1546;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.stroke();

    const padX = isCompact ? 16 : 22;
    const padY = isCompact ? 20 : 22;
    const gapX = isCompact ? 8 : 14;
    const gapY = isCompact ? 10 : 12;
    const usableW = cardW - padX * 2;
    const usableH = cardH - padY * 2;

    const cellW = (usableW - gapX * (cols - 1)) / cols;
    const actualRows = Math.max(1, Math.ceil(slice.length / cols));
    const maxRowH = (usableH - gapY * (maxRows - 1)) / maxRows;
    const cellH = Math.min(maxRowH, (usableH - gapY * (actualRows - 1)) / actualRows);

    const gridStartY = cardY + padY + (actualRows < maxRows ? (usableH - (actualRows * cellH + (actualRows - 1) * gapY)) / 2 : 0);

    slice.forEach((cell, localIdx) => {
      const col = localIdx % cols;
      const row = Math.floor(localIdx / cols);
      const x = cardX + padX + col * (cellW + gapX);
      const y = gridStartY + row * (cellH + gapY);
      const displayNum = startNumber + startIdx + localIdx;

      if (cell) {
        const owner = people.find((person) => person.id === cell.personId);
        const ownerHex = owner ? (TAILWIND_BG_HEX[owner.bg] || '#475569') : '#475569';
        const socialInfo = extractSocialInfo(cell.instagram, cell.fullName);
        const displayName = cell.socialName || cell.fullName || socialInfo.handle || '';
        const avatarSrc = cell.avatarUrl || socialInfo.avatarUrl;
        const img = avatarMap.get(avatarSrc) || null;

        drawRoundedRect(ctx, x, y, cellW, cellH, isCompact ? 14 : 20);
        ctx.fillStyle = ownerHex;
        ctx.fill();

        if (isCompact) {
          const r = Math.min(28, (cellW - 14) / 2);
          drawCircularAvatar(ctx, img, x + cellW / 2, y + 12 + r, r, displayName || String(displayNum), 'rgba(255,255,255,0.92)', 2.5);
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`#${displayNum}`, x + cellW / 2, y + 12 + r * 2 + 19);
          ctx.font = '600 13px system-ui, -apple-system, sans-serif';
          ctx.fillText(truncateTextToWidth(ctx, displayName, cellW - 8), x + cellW / 2, y + 12 + r * 2 + 41);

          if (cell.isPaid) {
            ctx.beginPath();
            ctx.arc(x + cellW - 12, y + 12, 8, 0, Math.PI * 2);
            ctx.fillStyle = '#fbbf24';
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        } else {
          const r = Math.min(43, (cellH - 42) / 2);
          drawCircularAvatar(ctx, img, x + cellW / 2, y + 12 + r, r, displayName || String(displayNum), 'rgba(255,255,255,0.95)', 3.5);
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 21px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            truncateTextToWidth(ctx, `${displayNum}. ${displayName}`, cellW - 14),
            x + cellW / 2,
            y + cellH - 20
          );

          if (cell.isPaid) {
            ctx.beginPath();
            ctx.arc(x + cellW - 18, y + 18, 10, 0, Math.PI * 2);
            ctx.fillStyle = '#fbbf24';
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        }
      } else {
        drawRoundedRect(ctx, x, y, cellW, cellH, isCompact ? 14 : 20);
        ctx.fillStyle = '#f1f5f9';
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.font = `800 ${isCompact ? 34 : 44}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(displayNum), x + cellW / 2, y + cellH / 2 + 1);
      }
    });

    // Leyenda compacta al pie
    const legendY = STATUS_H - 96;
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // Punto libre
    ctx.beginPath();
    ctx.arc(62, legendY + 46, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillText('Libre', 82, legendY + 46);

    // Punto ocupado
    ctx.beginPath();
    ctx.arc(185, legendY + 46, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillText('Ocupado', 205, legendY + 46);

    // Punto pagado
    ctx.beginPath();
    ctx.arc(342, legendY + 46, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.fillText('Pagado', 362, legendY + 46);

    ctx.fillStyle = '#b45309';
    ctx.textAlign = 'right';
    ctx.fillText(new Date().toLocaleDateString('es-MX'), STATUS_W - 48, legendY + 46);

    pages.push({
      dataUrl: canvas.toDataURL('image/png'),
      filename: totalPages > 1
        ? `lecbe-tablero-parte-${p + 1}-de-${totalPages}.png`
        : 'lecbe-tablero.png',
      label: totalPages > 1 ? `Parte ${p + 1} de ${totalPages} (${rangeStart}–${rangeEnd})` : `Tablero completo (${startNumber}–${endNumber})`
    });
  }

  return { pages, hadCorsIssue };
};

// Genera capturas 1080×1920 de Números Disponibles por Comprar
const generateAvailableCaptures = async ({ availableNumbers, totalFree, totalNumbers, startNumber, endNumber }) => {
  if (availableNumbers.length === 0) {
    const { canvas, ctx } = createStatusCanvas();
    drawStatusHeader(ctx, {
      title: 'Números Disponibles',
      subtitle: `0 de ${totalNumbers} disponibles  •  Tablero ${startNumber} al ${endNumber}`,
      pageIndex: 0,
      totalPages: 1
    });

    drawRoundedRect(ctx, 64, 480, STATUS_W - 128, 760, 40);
    ctx.fillStyle = '#ecfdf5';
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#065f46';
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('¡AGOTADOS!', STATUS_W / 2, 760);

    ctx.fillStyle = '#047857';
    ctx.font = '700 38px system-ui, -apple-system, sans-serif';
    ctx.fillText('Todos los números de esta', STATUS_W / 2, 870);
    ctx.fillText('rifa han sido vendidos.', STATUS_W / 2, 925);

    ctx.fillStyle = '#b45309';
    ctx.font = '800 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('¡Gracias por participar!', STATUS_W / 2, 1060);

    drawStatusFooter(ctx, `Rifa LECBE (${startNumber}–${endNumber})`, new Date().toLocaleDateString('es-MX'));
    return {
      pages: [{
        dataUrl: canvas.toDataURL('image/png'),
        filename: 'lecbe-disponibles-agotado.png',
        label: 'Todos vendidos'
      }],
      hadCorsIssue: false
    };
  }

  const perPage = 100;
  const cols = 10;
  const totalPages = Math.ceil(availableNumbers.length / perPage);
  const pages = [];
  const soldCount = totalNumbers - totalFree;
  const soldRatio = totalNumbers > 0 ? Math.min(1, Math.max(0, soldCount / totalNumbers)) : 0;

  for (let p = 0; p < totalPages; p += 1) {
    const slice = availableNumbers.slice(p * perPage, (p + 1) * perPage);
    const { canvas, ctx } = createStatusCanvas();
    drawStatusHeader(ctx, {
      title: 'Números Disponibles',
      subtitle: `${totalFree} de ${totalNumbers} por comprar  •  Tablero ${startNumber} al ${endNumber}`,
      pageIndex: p,
      totalPages
    });

    // Barra de progreso de venta
    const barX = 48;
    const barY = 266;
    const barW = STATUS_W - 96;
    const barH = 26;
    drawRoundedRect(ctx, barX, barY, barW, barH, 13);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    if (soldRatio > 0) {
      drawRoundedRect(ctx, barX, barY, Math.max(26, barW * soldRatio), barH, 13);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
    }
    ctx.fillStyle = '#334155';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Vendidos: ${soldCount} (${Math.round(soldRatio * 100)}%)`, barX, barY + 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f766e';
    ctx.fillText(`Disponibles: ${totalFree}`, barX + barW, barY + 34);

    // Tarjeta blanca de números disponibles
    const cardX = 36;
    const cardY = 344;
    const cardW = STATUS_W - 72;
    const cardH = 1320;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.stroke();

    const padX = 24;
    const padY = 28;
    const gapX = 12;
    const gapY = 14;
    const usableW = cardW - padX * 2;
    const usableH = cardH - padY * 2;
    const actualRows = Math.ceil(slice.length / cols);
    const cellW = (usableW - gapX * (cols - 1)) / cols;
    const idealCellH = Math.min(112, (usableH - gapY * (Math.max(actualRows, 1) - 1)) / Math.max(actualRows, 1));
    const totalGridH = actualRows * idealCellH + (actualRows - 1) * gapY;
    const gridStartY = cardY + padY + (usableH - totalGridH) / 2;

    slice.forEach((item, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = cardX + padX + col * (cellW + gapX);
      const y = gridStartY + row * (idealCellH + gapY);

      drawRoundedRect(ctx, x, y, cellW, idealCellH, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = `900 ${slice.length <= 40 ? 40 : 34}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(item.displayNum), x + cellW / 2, y + idealCellH / 2 + 1);
    });

    // Banner llamado a la acción
    drawRoundedRect(ctx, 48, 1692, STATUS_W - 96, 108, 28);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 36px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('¡APARTA TU NÚMERO AHORA!', STATUS_W / 2, 1732);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 23px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      totalPages > 1
        ? `Mostrando ${slice.length} números en esta parte  •  Quedan ${totalFree} en total`
        : `Quedan ${totalFree} de ${totalNumbers} números disponibles`,
      STATUS_W / 2,
      1772
    );

    drawStatusFooter(ctx, `Rifa LECBE (${startNumber}–${endNumber})`, new Date().toLocaleDateString('es-MX'));

    pages.push({
      dataUrl: canvas.toDataURL('image/png'),
      filename: totalPages > 1
        ? `lecbe-disponibles-parte-${p + 1}-de-${totalPages}.png`
        : 'lecbe-disponibles.png',
      label: totalPages > 1 ? `Parte ${p + 1} de ${totalPages} (${slice.length} núm.)` : `${totalFree} de ${totalNumbers} disponibles`
    });
  }

  return { pages, hadCorsIssue: false };
};

// Genera capturas 1080×1920 del Ranking de Compradores LECBE
const generateRankingCaptures = async ({ buyerRanking, totalOccupied, totalNumbers, startNumber, endNumber }) => {
  const tiers = [
    { title: 'DIOS DEL DINERO', items: buyerRanking.diosDelDinero, bg: '#f59e0b', fg: '#0f172a' },
    { title: 'MULTIMILLONARIO SUPREMO', items: buyerRanking.multimillonario, bg: '#9333ea', fg: '#ffffff' },
    { title: 'MAGNATE LEGENDARIO', items: buyerRanking.magnate, bg: '#4f46e5', fg: '#ffffff' },
    { title: 'MILLONARIO DE LA ELITE', items: buyerRanking.millonarioElite, bg: '#0284c7', fg: '#ffffff' },
    { title: 'RICO INTOCABLE', items: buyerRanking.ricoIntocable, bg: '#059669', fg: '#ffffff' },
    { title: 'AMIG@ APOYANDO LA BUENA CAUSA', items: buyerRanking.amigoBuenaCausa, bg: '#f43f5e', fg: '#ffffff' }
  ].filter((t) => t.items.length > 0);

  if (tiers.length === 0) {
    const { canvas, ctx } = createStatusCanvas();
    drawStatusHeader(ctx, {
      title: 'Ranking de Compradores',
      subtitle: `LECBE RIFAS  •  0 boletos vendidos`,
      pageIndex: 0,
      totalPages: 1
    });

    drawRoundedRect(ctx, 64, 540, STATUS_W - 128, 600, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 42px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Aún no hay boletos', STATUS_W / 2, 780);
    ctx.fillText('en el ranking', STATUS_W / 2, 840);
    ctx.fillStyle = '#64748b';
    ctx.font = '600 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('¡Sé el primero en aparecer aquí!', STATUS_W / 2, 940);

    drawStatusFooter(ctx, `Rifa LECBE (${startNumber}–${endNumber})`, new Date().toLocaleDateString('es-MX'));
    return {
      pages: [{
        dataUrl: canvas.toDataURL('image/png'),
        filename: 'lecbe-ranking.png',
        label: 'Ranking vacío'
      }],
      hadCorsIssue: false
    };
  }

  // Precargar avatares
  const allUrls = [];
  tiers.forEach((tier) => tier.items.forEach((b) => { if (b.avatarUrl) allUrls.push(b.avatarUrl); }));
  const { map: avatarMap, hadCorsIssue } = await preloadAvatarMap(allUrls);

  // Medición de alturas usando un canvas temporal
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  const contentX = 48;
  const contentW = STATUS_W - 96;
  const startY = 270;
  const bottomLimit = 1800;
  const tierHeaderH = 60;
  const cardGap = 14;
  const tierGap = 20;

  const computeChipRows = (numbers) => {
    mCtx.font = '800 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    const maxLineW = contentW - 44;
    const rows = [];
    let currentRow = [];
    let currentW = 0;

    numbers.forEach((num) => {
      const label = `#${num}`;
      const chipW = mCtx.measureText(label).width + 24;
      const needed = currentRow.length === 0 ? chipW : chipW + 8;
      if (currentRow.length > 0 && currentW + needed > maxLineW) {
        rows.push(currentRow);
        currentRow = [{ label, w: chipW }];
        currentW = chipW;
      } else {
        currentRow.push({ label, w: chipW });
        currentW += needed;
      }
    });
    if (currentRow.length > 0) rows.push(currentRow);
    return rows;
  };

  // Paginar elementos (sin cortar tarjetas a la mitad)
  const slideBlocks = [];
  let currentSlide = [];
  let cursorY = startY;
  let globalRank = 0;

  tiers.forEach((tier) => {
    const measuredItems = tier.items.map((buyer) => {
      globalRank += 1;
      const chipRows = computeChipRows(buyer.numbers);
      const chipH = 38;
      const chipBlockH = chipRows.length * chipH + Math.max(0, chipRows.length - 1) * 8;
      const cardH = 16 + 68 + 12 + chipBlockH + 16;
      return { buyer, rankNum: globalRank, chipRows, cardH };
    });

    const firstCardH = measuredItems[0].cardH;
    const topSpace = currentSlide.length > 0 ? tierGap : 0;
    if (currentSlide.length > 0 && cursorY + topSpace + tierHeaderH + 12 + firstCardH > bottomLimit) {
      slideBlocks.push(currentSlide);
      currentSlide = [];
      cursorY = startY;
    }

    if (currentSlide.length > 0) cursorY += tierGap;
    currentSlide.push({ type: 'tier', title: tier.title, bg: tier.bg, fg: tier.fg, y: cursorY });
    cursorY += tierHeaderH + 12;

    measuredItems.forEach((entry, idx) => {
      if (idx > 0 && cursorY + entry.cardH > bottomLimit) {
        slideBlocks.push(currentSlide);
        currentSlide = [];
        cursorY = startY;
        currentSlide.push({ type: 'tier', title: `${tier.title} (cont.)`, bg: tier.bg, fg: tier.fg, y: cursorY });
        cursorY += tierHeaderH + 12;
      }
      currentSlide.push({ type: 'buyer', ...entry, y: cursorY });
      cursorY += entry.cardH + cardGap;
    });
  });

  if (currentSlide.length > 0) slideBlocks.push(currentSlide);

  const totalPages = slideBlocks.length;
  const pages = slideBlocks.map((blocks, pIdx) => {
    const { canvas, ctx } = createStatusCanvas();
    drawStatusHeader(ctx, {
      title: 'Ranking de Compradores',
      subtitle: `LECBE RIFAS  •  ${totalOccupied} de ${totalNumbers} boletos vendidos`,
      pageIndex: pIdx,
      totalPages
    });

    blocks.forEach((block) => {
      if (block.type === 'tier') {
        ctx.font = '900 24px system-ui, -apple-system, sans-serif';
        const pillW = Math.min(contentW, ctx.measureText(block.title).width + 52);
        drawRoundedRect(ctx, contentX, block.y, pillW, tierHeaderH - 6, 27);
        ctx.fillStyle = block.bg;
        ctx.fill();
        ctx.fillStyle = block.fg;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncateTextToWidth(ctx, block.title, pillW - 44), contentX + 26, block.y + (tierHeaderH - 6) / 2 + 1);
      } else {
        const { buyer, rankNum, chipRows, cardH, y } = block;
        drawRoundedRect(ctx, contentX, y, contentW, cardH, 24);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Posición
        ctx.fillStyle = '#334155';
        ctx.font = '900 30px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${rankNum}.`, contentX + 22, y + 50);

        // Avatar
        const img = avatarMap.get(buyer.avatarUrl) || null;
        drawCircularAvatar(ctx, img, contentX + 112, y + 50, 32, buyer.name, '#f59e0b', 3.5);

        // Badge boletos
        const countLabel = `${buyer.count} ${buyer.count === 1 ? 'boleto' : 'boletos'}`;
        ctx.font = '800 24px system-ui, -apple-system, sans-serif';
        const badgeW = ctx.measureText(countLabel).width + 38;
        const badgeX = contentX + contentW - 22 - badgeW;
        drawRoundedRect(ctx, badgeX, y + 28, badgeW, 44, 22);
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.strokeStyle = '#fcd34d';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(countLabel, badgeX + badgeW / 2, y + 50);

        // Nombre del comprador
        const nameMaxW = Math.max(80, badgeX - (contentX + 162) - 14);
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 28px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncateTextToWidth(ctx, buyer.name, nameMaxW), contentX + 162, y + 50);

        // Chips de números alineados a la derecha
        let chipY = y + 96;
        ctx.font = '800 21px ui-monospace, SFMono-Regular, Menlo, monospace';
        chipRows.forEach((row) => {
          const rowTotalW = row.reduce((acc, c) => acc + c.w, 0) + Math.max(0, row.length - 1) * 8;
          let cx = contentX + contentW - 22 - rowTotalW;
          row.forEach((chip) => {
            drawRoundedRect(ctx, cx, chipY, chip.w, 38, 10);
            ctx.fillStyle = '#f1f5f9';
            ctx.fill();
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = '#334155';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(chip.label, cx + chip.w / 2, chipY + 19);
            cx += chip.w + 8;
          });
          chipY += 46;
        });
      }
    });

    drawStatusFooter(ctx, `Ranking LECBE (${buyerRanking.all.length} compradores)`, new Date().toLocaleDateString('es-MX'));

    return {
      dataUrl: canvas.toDataURL('image/png'),
      filename: totalPages > 1
        ? `lecbe-ranking-parte-${pIdx + 1}-de-${totalPages}.png`
        : 'lecbe-ranking.png',
      label: totalPages > 1 ? `Parte ${pIdx + 1} de ${totalPages}` : 'Ranking completo'
    };
  });

  return { pages, hadCorsIssue };
};

const dataUrlToFile = async (dataUrl, filename) => {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: 'image/png' });
};

// Componente memoizado para evitar re-renders masivos en la cuadrícula de números
const GridButton = memo(({ index, displayNum, cell, owner, isMine, onClick }) => {
  let bgColor = 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200';
  
  if (cell) {
    if (owner) {
      bgColor = `${owner.bg} text-white border-transparent shadow-sm`;
    } else {
      bgColor = 'bg-slate-600 text-white border-transparent';
    }
  }

  const socialInfo = cell ? extractSocialInfo(cell.instagram, cell.fullName) : null;
  const displayName = cell ? (cell.socialName || cell.fullName || socialInfo?.handle || '') : '';
  const avatarSrc = cell ? (cell.avatarUrl || socialInfo?.avatarUrl) : null;

  return (
    <button
      onClick={() => onClick(index)}
      className={`relative flex flex-col items-center justify-center ${
        cell ? 'h-[66px] py-0.5 px-0.5 gap-0.5' : 'min-h-[48px] h-full'
      } rounded-xl text-xs font-bold transition-all border ${bgColor} ${
        isMine ? 'ring-2 ring-amber-400 ring-offset-1' : ''
      } overflow-hidden`}
    >
      {cell ? (
        <>
          <img
            src={avatarSrc}
            alt={displayName}
            onError={(e) => {
              e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName || displayNum)}&background=0f172a&color=fbbf24&bold=true`;
            }}
            className="w-[44px] h-[44px] rounded-full object-cover border-[1.5px] border-white/90 shadow-sm shrink-0"
          />
          <span className="text-[8px] sm:text-[9px] leading-none font-semibold text-center w-full truncate px-0.5">
            {displayNum}. {displayName}
          </span>
        </>
      ) : (
        <span className="font-mono text-sm">{displayNum}</span>
      )}

      {cell?.isPaid && (
        <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_6px_#fbbf24] border border-slate-900"></span>
      )}
    </button>
  );
});

export default function App() {
  // PARTICIPANTES / PERSONAS
  const [people, setPeople] = useState([
    { id: 1, name: 'Persona 1', ...COLOR_PALETTE[0] },
    { id: 2, name: 'Persona 2', ...COLOR_PALETTE[1] },
    { id: 3, name: 'Persona 3', ...COLOR_PALETTE[2] },
    { id: 4, name: 'Persona 4', ...COLOR_PALETTE[3] },
    { id: 5, name: 'Persona 5', ...COLOR_PALETTE[4] }
  ]);

  // CUENTAS DE USUARIO INTERNAS (SIN LOGIN DE ENTRADA)
  const [userAccounts, setUserAccounts] = useState([
    { id: 'admin-1', username: 'AdminLC', password: 'S135#R', level: 1, personId: 1 },
    { id: 'user-2', username: 'Luis Cadena', password: '1234567', level: 2, personId: 1 }
  ]);

  // SESIÓN INICIALIZADA DIRECTAMENTE
  const [authSession, setAuthSession] = useState({
    account: { id: 'admin-1', username: 'AdminLC', password: 'S135#R', level: 1, personId: 1 },
    person: { id: 1, name: 'Persona 1', ...COLOR_PALETTE[0] }
  });
  
  // ESTADO DE NAVEGACIÓN PRINCIPAL EN EL ECOSISTEMA
  const [currentTab, setCurrentTab] = useState('home');
  const [showSideDrawer, setShowSideDrawer] = useState(false);

  // ESTADOS PARA MENÚ DE PERFIL Y CONFIGURACIONES
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [userProfileImage, setUserProfileImage] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showShareProfileModal, setShowShareProfileModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showViewAvatarModal, setShowViewAvatarModal] = useState(false);
  const [tempStatusInput, setTempStatusInput] = useState('');
  const [editProfileForm, setEditProfileForm] = useState({ fullName: '', phone: '', email: '', instagram: '' });

  // TABLERO DE NÚMEROS (100 por defecto, inicia en 0)
  const [totalNumbers, setTotalNumbers] = useState(100);
  const [startNumber, setStartNumber] = useState(0);
  const [grid, setGrid] = useState(() => Array(100).fill(null));

  // NOTIFICACIONES Y MODALES
  const [notification, setNotification] = useState(null);
  const [selectedNumIndex, setSelectedNumIndex] = useState(null);
  const [copiedRecord, setCopiedRecord] = useState(null);
  const [modalFormData, setModalFormData] = useState({
    fullName: '',
    phone: '',
    instagram: '',
    socialName: '',
    avatarUrl: '',
    paymentMethod: null,
    isPaid: false
  });

  // CONTROLES ADMIN
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminTab, setAdminTab] = useState('people');
  const [newGridSizeInput, setNewGridSizeInput] = useState('100');
  const [startNumberMode, setStartNumberMode] = useState('0'); // '0' | '1' | 'custom'
  const [customStartNumberInput, setCustomStartNumberInput] = useState('0');
  const [newPersonName, setNewPersonName] = useState('');
  const [newAccUser, setNewAccUser] = useState('');
  const [newAccPass, setNewAccPass] = useState('');
  const [newAccLevel, setNewAccLevel] = useState('2');
  const [newAccPersonId, setNewAccPersonId] = useState('');

  // PERSISTENCIA LOCAL AUTOMÁTICA
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageStatus, setStorageStatus] = useState('loading'); // 'loading' | 'saved' | 'saving' | 'error'
  const writeQueueRef = useRef(Promise.resolve());
  const importInputRef = useRef(null);

  // CAPTURAS PARA ESTADO DE WHATSAPP
  const [captureModal, setCaptureModal] = useState({
    open: false,
    type: null, // 'board' | 'available' | 'ranking'
    title: '',
    loading: false,
    compactBoard: false,
    pages: [],
    hadCorsIssue: false
  });

  const showNotification = (msg, type = 'info') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  // Sincroniza inputs del admin cuando se carga o importa un tablero
  const syncGridAdminInputs = (size, start) => {
    setNewGridSizeInput(String(size));
    if (start === 0) {
      setStartNumberMode('0');
    } else if (start === 1) {
      setStartNumberMode('1');
    } else {
      setStartNumberMode('custom');
    }
    setCustomStartNumberInput(String(start));
  };

  // Aplica un snapshot cargado de almacenamiento local o respaldo .json
  const applySnapshot = (raw) => {
    if (!raw || typeof raw !== 'object') return false;
    const data = raw.data && typeof raw.data === 'object' ? raw.data : raw;

    if (Array.isArray(data.people) && data.people.length > 0) {
      setPeople(data.people);
    }
    if (Array.isArray(data.userAccounts) && data.userAccounts.length > 0) {
      setUserAccounts(data.userAccounts);
    }
    if (data.authSession && data.authSession.account) {
      setAuthSession(data.authSession);
    }
    if (data.userProfileImage === null || (typeof data.userProfileImage === 'string' && !data.userProfileImage.startsWith('blob:'))) {
      setUserProfileImage(data.userProfileImage);
    }
    if (typeof data.statusMessage === 'string') {
      setStatusMessage(data.statusMessage);
    }
    if (typeof data.currentTab === 'string') {
      setCurrentTab(data.currentTab);
    }
    if (data.copiedRecord && typeof data.copiedRecord === 'object') {
      setCopiedRecord(data.copiedRecord);
    } else if (data.copiedRecord === null) {
      setCopiedRecord(null);
    }

    if (Array.isArray(data.grid)) {
      const parsedTotal = Number.isInteger(data.totalNumbers) && data.totalNumbers >= 10 && data.totalNumbers <= 999
        ? data.totalNumbers
        : Math.min(999, Math.max(10, data.grid.length));
      const parsedStart = Number.isInteger(data.startNumber) && data.startNumber >= 0 ? data.startNumber : 0;

      const normalizedGrid = data.grid.slice(0, parsedTotal).map((cell) => {
        if (!cell || typeof cell !== 'object') return null;
        return {
          ...cell,
          avatarUrl: typeof cell.avatarUrl === 'string' && !cell.avatarUrl.startsWith('blob:') ? cell.avatarUrl : ''
        };
      });
      while (normalizedGrid.length < parsedTotal) normalizedGrid.push(null);

      setTotalNumbers(parsedTotal);
      setStartNumber(parsedStart);
      setGrid(normalizedGrid);
      syncGridAdminInputs(parsedTotal, parsedStart);
    }
    return true;
  };

  // Cargar automáticamente todos los datos locales al iniciar la app
  useEffect(() => {
    let mounted = true;
    (async () => {
      const saved = await loadAppState();
      if (!mounted) return;
      let initialTab = 'home';
      if (saved) {
        const data = saved.data && typeof saved.data === 'object' ? saved.data : saved;
        if (typeof data.currentTab === 'string') initialTab = data.currentTab;
        applySnapshot(saved);
      }
      try {
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          window.history.replaceState({ lecbeTab: initialTab }, '');
        }
      } catch (e) {
        // Ignora si el entorno restringe replaceState
      }
      setIsHydrated(true);
      setStorageStatus('saved');
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Guardar automáticamente cada vez que cambie cualquier dato o vista
  useEffect(() => {
    if (!isHydrated) return;
    const snapshot = {
      app: 'LECBE_RIFAS',
      version: 1,
      updatedAt: new Date().toISOString(),
      people,
      userAccounts,
      authSession,
      userProfileImage: typeof userProfileImage === 'string' && userProfileImage.startsWith('blob:') ? null : userProfileImage,
      statusMessage,
      currentTab,
      totalNumbers,
      startNumber,
      grid,
      copiedRecord
    };

    setStorageStatus('saving');
    writeQueueRef.current = writeQueueRef.current
      .then(() => saveAppState(snapshot))
      .then((res) => {
        if (res.ok) {
          setStorageStatus('saved');
        } else {
          setStorageStatus('error');
          showNotification('No se pudo guardar localmente. Exporta un respaldo (.json) para no perder tus datos.', 'error');
        }
      });
  }, [
    isHydrated,
    people,
    userAccounts,
    authSession,
    userProfileImage,
    statusMessage,
    currentTab,
    totalNumbers,
    startNumber,
    grid,
    copiedRecord
  ]);

  // Manejo del botón "Atrás" del navegador/celular para cambiar de vista sin perder nada
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = (event) => {
      const stateTab = event.state?.lecbeTab;
      if (selectedNumIndex !== null) {
        setSelectedNumIndex(null);
      }
      if (captureModal.open) {
        setCaptureModal((prev) => ({ ...prev, open: false }));
      }
      if (showAdminModal) {
        setShowAdminModal(false);
      }
      if (typeof stateTab === 'string') {
        setCurrentTab(stateTab);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedNumIndex, captureModal.open, showAdminModal]);

  // EXPORTAR RESPALDO (.JSON)
  const handleExportBackup = () => {
    try {
      const payload = {
        app: 'LECBE_RIFAS',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          people,
          userAccounts,
          authSession,
          userProfileImage: typeof userProfileImage === 'string' && userProfileImage.startsWith('blob:') ? null : userProfileImage,
          statusMessage,
          currentTab,
          totalNumbers,
          startNumber,
          grid,
          copiedRecord
        }
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const datePart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const a = document.createElement('a');
      a.href = url;
      a.download = `lecbe-respaldo-${datePart}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotification('Respaldo (.json) exportado correctamente.', 'success');
    } catch (err) {
      showNotification('Error al exportar el respaldo.', 'error');
    }
  };

  // IMPORTAR RESPALDO (.JSON)
  const handleImportBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;

      if (!data || !Array.isArray(data.grid) || !Array.isArray(data.people)) {
        showNotification('El archivo seleccionado no es un respaldo (.json) válido de LECBE.', 'error');
        return;
      }

      applySnapshot(parsed);
      setSelectedNumIndex(null);
      setShowAdminModal(false);

      const occupiedCount = data.grid.filter((c) => c !== null).length;
      showNotification(`Respaldo importado: ${occupiedCount} números registrados restaurados y guardados en este dispositivo.`, 'success');
    } catch (err) {
      showNotification('No se pudo leer el archivo .json. Verifica que no esté dañado.', 'error');
    }
  };

  // MANEJADORES DE PERFIL (imagen redimensionada en Base64 para persistencia local)
  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const base64 = await resizeImageToBase64(file, 320, 0.82);
      setUserProfileImage(base64);
      setShowProfileMenu(false);
      showNotification('Foto de perfil actualizada y guardada.', 'success');
    } catch (err) {
      showNotification('No se pudo procesar la foto seleccionada.', 'error');
    }
  };

  // SUBIR FOTO DESDE GALERÍA/PC PARA UN NÚMERO DE LA RIFA (redimensionada en Base64)
  const handleNumberAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const base64 = await resizeImageToBase64(file, 200, 0.78);
      setModalFormData(prev => ({ ...prev, avatarUrl: base64 }));
      showNotification('Foto optimizada y cargada para este número.', 'success');
    } catch (err) {
      showNotification('No se pudo cargar la imagen. Intenta con otro archivo.', 'error');
    }
  };

  const handleSaveStatus = (e) => {
    e.preventDefault();
    setStatusMessage(tempStatusInput);
    setShowStatusModal(false);
    showNotification('Mensaje de estado actualizado.', 'success');
  };

  const handleOpenEditProfile = () => {
    setEditProfileForm({
      fullName: authSession?.account?.details?.fullName || activeUserName,
      phone: authSession?.account?.details?.phone || '',
      email: authSession?.account?.details?.email || '',
      instagram: authSession?.account?.details?.instagram || ''
    });
    setShowProfileMenu(false);
    setShowEditProfileModal(true);
  };

  const handleTabChange = (tabName) => {
    setShowStatusModal(false);
    setShowEditProfileModal(false);
    setShowShareProfileModal(false);
    setShowSettingsModal(false);
    setShowViewAvatarModal(false);
    setShowProfileMenu(false);
    if (tabName === currentTab) return;
    setCurrentTab(tabName);
    try {
      if (typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState({ lecbeTab: tabName }, '');
      }
    } catch (e) {
      // Ignora si el entorno restringe pushState
    }
  };

  const handleSaveProfileEdit = (e) => {
    e.preventDefault();
    setAuthSession(prev => ({
      ...prev,
      account: {
        ...prev.account,
        details: {
          ...prev.account.details,
          fullName: editProfileForm.fullName,
          phone: editProfileForm.phone,
          email: editProfileForm.email,
          instagram: editProfileForm.instagram
        }
      }
    }));
    setShowEditProfileModal(false);
    showNotification('Información del perfil actualizada con éxito.', 'success');
  };

  const handleCellClick = (index) => {
    if (authSession?.account?.level === 3) {
      showNotification('Tu cuenta está en modo espectador (Nivel 3). No puedes seleccionar números.', 'error');
      return;
    }

    const displayNum = startNumber + index;
    const currentStatus = grid[index];
    const isLevel1 = authSession?.account?.level === 1;
    const currentPersonId = authSession?.person?.id;

    if (!currentStatus || isLevel1 || currentStatus.personId === currentPersonId) {
      setSelectedNumIndex(index);
      if (currentStatus) {
        setModalFormData({
          fullName: currentStatus.fullName || '',
          phone: currentStatus.phone || '',
          instagram: currentStatus.instagram || '',
          socialName: currentStatus.socialName || '',
          avatarUrl: currentStatus.avatarUrl || '',
          paymentMethod: currentStatus.paymentMethod || null,
          isPaid: currentStatus.isPaid || false
        });
      } else {
        setModalFormData({
          fullName: '',
          phone: '',
          instagram: '',
          socialName: '',
          avatarUrl: '',
          paymentMethod: null,
          isPaid: false
        });
      }
    } else {
      const owner = people.find(p => p.id === currentStatus.personId);
      showNotification(`El número ${displayNum} ya fue seleccionado por ${owner ? owner.name : 'otra persona'}.`, 'error');
    }
  };

  const handleCopyRecord = () => {
    setCopiedRecord({
      fullName: modalFormData.fullName,
      phone: modalFormData.phone,
      instagram: modalFormData.instagram,
      socialName: modalFormData.socialName,
      avatarUrl: modalFormData.avatarUrl,
      paymentMethod: modalFormData.paymentMethod,
      isPaid: modalFormData.isPaid
    });
    showNotification('Registro copiado. Ahora puedes pegarlo en otro número.', 'success');
  };

  const handlePasteRecord = () => {
    if (!copiedRecord) return;
    setModalFormData({
      fullName: copiedRecord.fullName || '',
      phone: copiedRecord.phone || '',
      instagram: copiedRecord.instagram || '',
      socialName: copiedRecord.socialName || '',
      avatarUrl: copiedRecord.avatarUrl || '',
      paymentMethod: copiedRecord.paymentMethod || null,
      isPaid: copiedRecord.isPaid || false
    });
    showNotification('Registro pegado en el formulario.', 'info');
  };

  const handleSaveNumberForm = (e) => {
    e.preventDefault();
    if (selectedNumIndex === null) return;

    const activePerson = authSession?.person || people[0];
    const existingData = grid[selectedNumIndex];
    const personToAssign = existingData ? people.find(p => p.id === existingData.personId) || activePerson : activePerson;

    const socialInfo = extractSocialInfo(modalFormData.instagram, modalFormData.fullName);

    const updatedGrid = [...grid];
    updatedGrid[selectedNumIndex] = {
      personId: personToAssign.id,
      personName: personToAssign.name,
      claimedAt: existingData?.claimedAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      fullName: modalFormData.fullName,
      phone: modalFormData.phone,
      instagram: modalFormData.instagram,
      socialName: modalFormData.socialName.trim() || socialInfo.handle || modalFormData.fullName,
      avatarUrl: modalFormData.avatarUrl.trim() || socialInfo.avatarUrl,
      paymentMethod: modalFormData.paymentMethod,
      isPaid: modalFormData.isPaid
    };

    const displayNum = startNumber + selectedNumIndex;
    setGrid(updatedGrid);
    setSelectedNumIndex(null);
    showNotification(`Guardado con éxito para el número #${displayNum}.`, 'success');
  };

  const handleFreeNumber = () => {
    if (selectedNumIndex === null) return;
    const displayNum = startNumber + selectedNumIndex;
    const updatedGrid = [...grid];
    updatedGrid[selectedNumIndex] = null;
    setGrid(updatedGrid);
    setSelectedNumIndex(null);
    showNotification(`Número #${displayNum} liberado.`, 'info');
  };

  const handleUpdateGridSize = (e) => {
    e.preventDefault();
    const newSize = parseInt(newGridSizeInput, 10);
    if (isNaN(newSize) || newSize < 10 || newSize > 999) {
      showNotification('Ingresa un número entre 10 y 999.', 'error');
      return;
    }

    let parsedStart = 0;
    if (startNumberMode === '1') {
      parsedStart = 1;
    } else if (startNumberMode === 'custom') {
      parsedStart = parseInt(customStartNumberInput, 10);
      if (isNaN(parsedStart) || parsedStart < 0) {
        showNotification('Ingresa un número inicial válido (0 o mayor).', 'error');
        return;
      }
    }

    setGrid(prevGrid => {
      if (newSize > prevGrid.length) {
        return [...prevGrid, ...Array(newSize - prevGrid.length).fill(null)];
      } else {
        return prevGrid.slice(0, newSize);
      }
    });

    setTotalNumbers(newSize);
    setStartNumber(parsedStart);
    showNotification(
      `Tablero actualizado: ${newSize} números (del ${parsedStart} al ${parsedStart + newSize - 1}).`,
      'success'
    );
  };

  const handleAddPerson = (e) => {
    e.preventDefault();
    if (!newPersonName.trim()) return;
    const nextId = people.length > 0 ? Math.max(...people.map(p => p.id)) + 1 : 1;
    const colorTheme = COLOR_PALETTE[(nextId - 1) % COLOR_PALETTE.length];

    const newPerson = { id: nextId, name: newPersonName.trim(), ...colorTheme };
    setPeople([...people, newPerson]);
    setNewPersonName('');
    showNotification(`Persona "${newPerson.name}" agregada.`, 'success');
  };

  const handleAddAccount = (e) => {
    e.preventDefault();
    if (!newAccUser.trim() || !newAccPass.trim()) return;

    if (parseInt(newAccLevel, 10) === 1) {
      showNotification('No se permiten cuentas adicionales en Nivel 1.', 'error');
      return;
    }

    const newAcc = {
      id: `u-${Date.now()}`,
      username: newAccUser.trim(),
      password: newAccPass.trim(),
      level: parseInt(newAccLevel, 10),
      personId: newAccPersonId ? parseInt(newAccPersonId, 10) : null
    };

    setUserAccounts([...userAccounts, newAcc]);
    setNewAccUser('');
    setNewAccPass('');
    setNewAccPersonId('');
    showNotification(`Cuenta "${newAcc.username}" creada.`, 'success');
  };

  const handleDeleteAccount = (accId) => {
    if (userAccounts.length <= 1) return;
    setUserAccounts(userAccounts.filter(acc => acc.id !== accId));
    showNotification('Cuenta eliminada.', 'info');
  };

  const { totalOccupied, totalFree, availableNumbers } = useMemo(() => {
    const available = [];
    let occupied = 0;
    grid.forEach((cell, idx) => {
      if (cell !== null) {
        occupied++;
      } else {
        available.push({ index: idx, displayNum: startNumber + idx });
      }
    });
    return {
      totalOccupied: occupied,
      totalFree: totalNumbers - occupied,
      availableNumbers: available
    };
  }, [grid, totalNumbers, startNumber]);

  // Ranking agrupado por cantidad de boletos comprados
  const buyerRanking = useMemo(() => {
    const map = {};
    grid.forEach((cell, idx) => {
      if (!cell) return;
      const displayNum = startNumber + idx;
      const socialInfo = extractSocialInfo(cell.instagram, cell.fullName);
      const displayName = (cell.socialName || cell.fullName || socialInfo.handle || 'Participante').trim();
      const key = displayName.toLowerCase();

      if (!map[key]) {
        map[key] = {
          name: displayName,
          avatarUrl: cell.avatarUrl || socialInfo.avatarUrl,
          count: 0,
          numbers: []
        };
      }
      map[key].count += 1;
      map[key].numbers.push(displayNum);
    });

    const sorted = Object.values(map)
      .map((entry) => ({
        ...entry,
        numbers: entry.numbers.sort((a, b) => a - b)
      }))
      .sort((a, b) => b.count - a.count);

    return {
      all: sorted,
      diosDelDinero: sorted.filter(p => p.count >= 6),
      multimillonario: sorted.filter(p => p.count === 5),
      magnate: sorted.filter(p => p.count === 4),
      millonarioElite: sorted.filter(p => p.count === 3),
      ricoIntocable: sorted.filter(p => p.count === 2),
      amigoBuenaCausa: sorted.filter(p => p.count === 1)
    };
  }, [grid, startNumber]);

  const isLevel1 = authSession.account.level === 1;
  const isLevel3 = authSession.account.level === 3;
  const activeUserName = authSession.account.details?.fullName || authSession.person?.name || authSession.account.username;
  const endNumber = startNumber + totalNumbers - 1;

  // Abrir vista previa de capturas para Estados de WhatsApp
  const openCapture = async (type, compactOverride = null) => {
    const compactBoard = compactOverride !== null ? compactOverride : false;
    const titles = {
      board: `Tablero LECBE (${startNumber} al ${endNumber})`,
      available: `Números Disponibles (${totalFree} de ${totalNumbers})`,
      ranking: 'Ranking de Compradores LECBE'
    };

    setCaptureModal({
      open: true,
      type,
      title: titles[type] || 'Captura',
      loading: true,
      compactBoard,
      pages: [],
      hadCorsIssue: false
    });

    try {
      let result;
      if (type === 'board') {
        result = await generateBoardCaptures({
          grid,
          people,
          startNumber,
          endNumber,
          totalFree,
          totalOccupied,
          totalNumbers,
          compactMode: compactBoard
        });
      } else if (type === 'available') {
        result = await generateAvailableCaptures({
          availableNumbers,
          totalFree,
          totalNumbers,
          startNumber,
          endNumber
        });
      } else {
        result = await generateRankingCaptures({
          buyerRanking,
          totalOccupied,
          totalNumbers,
          startNumber,
          endNumber
        });
      }

      setCaptureModal((prev) => ({
        ...prev,
        loading: false,
        pages: result.pages,
        hadCorsIssue: result.hadCorsIssue
      }));
    } catch (err) {
      setCaptureModal((prev) => ({ ...prev, loading: false, open: false }));
      showNotification('No se pudo generar la captura. Intenta de nuevo.', 'error');
    }
  };

  const downloadSingleCapture = (page) => {
    const a = document.createElement('a');
    a.href = page.dataUrl;
    a.download = page.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showNotification(`Descargada: ${page.filename}`, 'success');
  };

  const downloadAllCaptures = async () => {
    for (let i = 0; i < captureModal.pages.length; i += 1) {
      const page = captureModal.pages[i];
      const a = document.createElement('a');
      a.href = page.dataUrl;
      a.download = page.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (i < captureModal.pages.length - 1) {
        await new Promise((r) => setTimeout(r, 280));
      }
    }
    showNotification(`${captureModal.pages.length} capturas descargadas.`, 'success');
  };

  const shareSingleCapture = async (page) => {
    try {
      const file = await dataUrlToFile(page.dataUrl, page.filename);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: captureModal.title
        });
      } else {
        downloadSingleCapture(page);
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        downloadSingleCapture(page);
      }
    }
  };

  // INTERFAZ MÓVIL PRINCIPAL (SI LA PESTAÑA NO ES RIFAS)
  if (currentTab !== 'rifas') {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 font-sans flex justify-center items-start sm:py-6">
        <div className="w-full max-w-md min-h-screen sm:min-h-[840px] bg-slate-950 sm:rounded-[3rem] shadow-2xl overflow-hidden border border-slate-800 flex flex-col relative">
          
          {/* ENCABEZADO AZUL MARINO DE PROFUNDIDAD ABSTRACTA */}
          <div className="relative bg-gradient-to-br from-[#061026] via-[#0b1b3d] to-[#040b1a] p-5 pb-6 border-b border-blue-900/40 overflow-hidden">
            
            {/* ONDAS ABSTRACTAS */}
            <div className="absolute inset-0 pointer-events-none opacity-40">
              <svg className="w-full h-full" viewBox="0 0 400 300" preserveAspectRatio="none">
                <path d="M-50,80 C100,180 250,-20 450,120 L450,-50 L-50,-50 Z" fill="url(#grad1)" opacity="0.6" />
                <path d="M-50,140 C150,40 300,220 450,80 L450,-50 L-50,-50 Z" fill="url(#grad2)" opacity="0.4" />
                <path d="M-50,220 C120,100 280,260 450,180 L450,-50 L-50,-50 Z" fill="url(#grad3)" opacity="0.3" />
                <defs>
                  <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.1" />
                  </linearGradient>
                  <linearGradient id="grad2" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#0f172a" stopOpacity="0.2" />
                  </linearGradient>
                  <linearGradient id="grad3" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* BARRA DE ICONOS SUPERIOR */}
            <div className="relative z-10 flex items-center justify-between mb-4">
              <button 
                onClick={() => setShowSideDrawer(!showSideDrawer)}
                className="text-white p-2 rounded-xl hover:bg-white/10 transition-colors"
              >
                <Menu className="w-6 h-6 stroke-[2.5]" />
              </button>

              <div className="flex items-center gap-3 relative">
                <button 
                  onClick={() => showNotification('No tienes notificaciones pendientes', 'info')}
                  className="text-white p-2 rounded-xl hover:bg-white/10 transition-colors relative"
                >
                  <Bell className="w-6 h-6 stroke-[2]" />
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_6px_#f59e0b]"></span>
                </button>

                {/* BOTÓN AVATAR DE PERFIL */}
                <div className="relative">
                  <button 
                    onClick={() => setShowProfileMenu(!showProfileMenu)}
                    title="Opciones de Perfil"
                    className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 to-amber-300 p-0.5 text-slate-950 font-bold flex items-center justify-center shadow-lg hover:scale-105 transition-transform overflow-hidden relative z-[10000]"
                  >
                    {userProfileImage ? (
                      <img src={userProfileImage} alt="Perfil" className="w-full h-full object-cover rounded-full" />
                    ) : (
                      <span className="text-sm uppercase">{activeUserName.charAt(0)}</span>
                    )}
                  </button>

                  {/* MENÚ DESPLEGABLE DE PERFIL OVERLAY 100% BLANCO OPACO */}
                  {showProfileMenu && (
                    <>
                      <div 
                        className="fixed inset-0 z-[9998] bg-slate-950/70 backdrop-blur-sm cursor-default"
                        onClick={() => setShowProfileMenu(false)}
                      />

                      <div 
                        className="fixed top-16 right-4 sm:right-[calc(50%-200px)] w-60 bg-white border border-slate-200 rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.6)] z-[9999] overflow-hidden text-xs py-2 select-none"
                        style={{ backgroundColor: '#ffffff', opacity: 1 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="px-3.5 py-2.5 bg-slate-100 border-b border-slate-200 mb-1" style={{ backgroundColor: '#f1f5f9' }}>
                          <p className="font-extrabold text-slate-900 truncate text-sm">{activeUserName}</p>
                          <p className="text-[10px] text-slate-500 font-mono font-medium">@{authSession.account.username}</p>
                        </div>

                        <button 
                          type="button"
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setShowViewAvatarModal(true);
                            setShowProfileMenu(false);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100 text-slate-800 text-left transition-colors font-semibold"
                        >
                          <User className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate">Ver foto de perfil</span>
                        </button>

                        <label 
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100 text-slate-800 cursor-pointer transition-colors font-semibold"
                        >
                          <Camera className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate">Cambiar foto de perfil</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            onChange={handleImageChange} 
                            className="hidden" 
                          />
                        </label>

                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setTempStatusInput(statusMessage);
                            setShowStatusModal(true);
                            setShowProfileMenu(false);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100 text-slate-800 text-left transition-colors font-semibold"
                        >
                          <Smile className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="truncate">Mensaje de estado</span>
                        </button>

                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setShowShareProfileModal(true);
                            setShowProfileMenu(false);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100 text-slate-800 text-left transition-colors font-semibold"
                        >
                          <Share2 className="w-4 h-4 text-sky-600 shrink-0" />
                          <span className="truncate">Compartir perfil</span>
                        </button>

                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            handleOpenEditProfile(); 
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100 text-slate-800 text-left transition-colors font-semibold"
                        >
                          <Edit3 className="w-4 h-4 text-purple-600 shrink-0" />
                          <span className="truncate">Editar perfil</span>
                        </button>

                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setShowSettingsModal(true);
                            setShowProfileMenu(false);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100 text-slate-800 text-left transition-colors font-semibold"
                        >
                          <Sliders className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate">Configuración</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className={`relative z-10 text-center mb-5 transition-all duration-150 ${showProfileMenu ? 'invisible opacity-0 pointer-events-none' : 'visible opacity-100'}`}>
              <h2 className="text-[28px] font-semibold text-white tracking-tight leading-tight drop-shadow-md">
                Hola, {activeUserName}
              </h2>
              {statusMessage && (
                <p className="text-xs text-amber-300 font-medium italic mt-1 bg-white/10 backdrop-blur-md px-3 py-1 rounded-full inline-block border border-amber-400/20 max-w-[85%] truncate">
                  "{statusMessage}"
                </p>
              )}
            </div>

            <div className={`relative z-10 grid grid-cols-5 gap-y-4 gap-x-2 px-1 transition-all duration-150 ${showProfileMenu ? 'invisible opacity-0 pointer-events-none' : 'visible opacity-100 pointer-events-auto'}`}>
              <button onClick={() => handleTabChange('home')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'home' ? 'ring-2 ring-amber-400' : ''}`}>
                  <Home className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Inicio</span>
              </button>

              <button onClick={() => handleTabChange('chat')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'chat' ? 'ring-2 ring-amber-400' : ''}`}>
                  <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Chat</span>
              </button>

              <button onClick={() => handleTabChange('negocio')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'negocio' ? 'ring-2 ring-amber-400' : ''}`}>
                  <Briefcase className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Negocio</span>
              </button>

              <button onClick={() => handleTabChange('buscar')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'buscar' ? 'ring-2 ring-amber-400' : ''}`}>
                  <Search className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Buscar</span>
              </button>

              <button onClick={() => handleTabChange('billetera')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'billetera' ? 'ring-2 ring-amber-400' : ''}`}>
                  <Wallet className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Billetera</span>
              </button>

              <button onClick={() => handleTabChange('recompensas')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'recompensas' ? 'ring-2 ring-amber-400' : ''}`}>
                  <Coins className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[9px] sm:text-[10px] font-medium text-white tracking-wide leading-tight text-center truncate max-w-full">Premios</span>
              </button>

              <button onClick={() => handleTabChange('rifas')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'rifas' ? 'ring-2 ring-amber-400' : ''}`}>
                  <Clover className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Rifas</span>
              </button>

              <button onClick={() => handleTabChange('donaciones')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'donaciones' ? 'ring-2 ring-amber-400' : ''}`}>
                  <HeartHandshake className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Donaciones</span>
              </button>

              <button onClick={() => handleTabChange('actividad')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'actividad' ? 'ring-2 ring-amber-400' : ''}`}>
                  <History className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Actividad</span>
              </button>

              <button onClick={() => handleTabChange('amigos')} className="flex flex-col items-center gap-1 group">
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-[20px] bg-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 ${currentTab === 'amigos' ? 'ring-2 ring-amber-400' : ''}`}>
                  <Users className="w-5 h-5 sm:w-6 sm:h-6 text-[#0b1b3d]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-white tracking-wide truncate max-w-full">Amigos</span>
              </button>
            </div>
          </div>

          <div className="flex-1 bg-white p-6 flex flex-col justify-center items-center text-center space-y-4">
            {currentTab === 'home' && (
              <div className="space-y-3">
                <div className="w-16 h-16 rounded-3xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto text-amber-600 shadow-sm">
                  <Shield className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Ecosistema Digital LECBE</h3>
                <p className="text-xs text-slate-500 max-w-xs">
                  Bienvenido a la pantalla principal. Toca el botón <strong className="text-amber-600">"Rifas"</strong> para acceder al sistema interactivo de 100 a 999 números.
                </p>
              </div>
            )}

            {currentTab !== 'home' && (
              <div className="space-y-3">
                <div className="w-16 h-16 rounded-3xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto text-amber-600 capitalize shadow-sm">
                  {currentTab === 'chat' && <MessageSquare className="w-8 h-8 text-blue-600" />}
                  {currentTab === 'negocio' && <Briefcase className="w-8 h-8 text-slate-700" />}
                  {currentTab === 'buscar' && <Search className="w-8 h-8 text-slate-700" />}
                  {currentTab === 'billetera' && <Wallet className="w-8 h-8 text-emerald-600" />}
                  {currentTab === 'recompensas' && <Coins className="w-8 h-8 text-amber-500" />}
                  {currentTab === 'donaciones' && <HeartHandshake className="w-8 h-8 text-rose-500" />}
                  {currentTab === 'amigos' && <Users className="w-8 h-8 text-sky-500" />}
                  {currentTab === 'actividad' && <History className="w-8 h-8 text-purple-600" />}
                </div>
                <h3 className="text-lg font-bold text-slate-900 capitalize">Sección: {currentTab}</h3>
                <p className="text-xs text-slate-500 max-w-xs">
                  Esta sección está lista para integrar su contenido.
                </p>
                <button
                  onClick={() => handleTabChange('rifas')}
                  className="bg-amber-600 hover:bg-amber-500 text-white font-bold py-2.5 px-5 rounded-xl text-xs transition-colors shadow-md flex items-center gap-2 mx-auto"
                >
                  <Clover className="w-4 h-4" />
                  Ir al Sistema de Rifas
                </button>
              </div>
            )}
          </div>

        </div>
      </div>
    );
  }

  // Helper para renderizar cada bloque del ranking
  let globalRankCounter = 0;
  const renderRankTier = (title, note, items, badgeClass) => {
    if (items.length === 0) return null;
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`text-xs font-black tracking-wider uppercase px-3 py-1 rounded-full ${badgeClass}`}>
            {title}
          </span>
        </div>
        <div className="space-y-2 pt-1">
          {items.map((buyer, idx) => {
            globalRankCounter += 1;
            const rankNum = globalRankCounter;
            return (
              <div
                key={`${buyer.name}-${idx}`}
                className="bg-white border border-slate-200/80 rounded-xl px-3 py-2 shadow-sm space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-black text-slate-700 w-5 shrink-0">{rankNum}.</span>
                    <img
                      src={buyer.avatarUrl}
                      alt={buyer.name}
                      onError={(e) => {
                        e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(buyer.name)}&background=0f172a&color=fbbf24&bold=true`;
                      }}
                      className="w-8 h-8 rounded-full object-cover border border-amber-400 shrink-0"
                    />
                    <span className="text-xs font-bold text-slate-800 truncate">{buyer.name}</span>
                  </div>
                  <span className="text-xs font-extrabold text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full shrink-0">
                    {buyer.count} {buyer.count === 1 ? 'boleto' : 'boletos'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  {buyer.numbers.map((num) => (
                    <span
                      key={num}
                      className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded"
                    >
                      #{num}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 sm:p-6 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        
        <header className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col gap-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => handleTabChange('home')}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                title="Volver a la Pantalla Principal"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <Shield className="w-7 h-7 text-amber-600" />
              <div>
                <h1 className="text-2xl font-black bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 bg-clip-text text-transparent font-serif tracking-widest">
                  LECBE RIFAS
                </h1>
                <p className="text-slate-500 text-xs">
                  Usuario: <strong className="text-slate-800">{authSession.account.username}</strong> 
                  {authSession.person && ` (${authSession.person.name})`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleTabChange('home')}
                className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium px-4 py-2 rounded-xl text-xs transition-colors"
              >
                <Home className="w-4 h-4 text-slate-600" />
                Menú Principal
              </button>

              {isLevel1 && (
                <button
                  onClick={() => setShowAdminModal(true)}
                  className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-medium px-4 py-2 rounded-xl text-xs transition-colors shadow-sm"
                >
                  <Settings className="w-4 h-4 text-amber-400" />
                  Panel Administrador
                </button>
              )}
            </div>
          </div>

          {/* BARRA DE RESPALDO 100% LOCAL */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              storageStatus === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : storageStatus === 'saving' || storageStatus === 'loading'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}>
              <HardDrive className="w-3.5 h-3.5" />
              {storageStatus === 'loading' && 'Cargando datos locales...'}
              {storageStatus === 'saving' && 'Guardando en dispositivo...'}
              {storageStatus === 'saved' && 'Guardado automático local activo'}
              {storageStatus === 'error' && 'Error al guardar localmente'}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-xl text-xs transition-colors shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar respaldo (.json)
              </button>

              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white font-bold px-3 py-1.5 rounded-xl text-xs transition-colors shadow-sm"
              >
                <Upload className="w-3.5 h-3.5" />
                Importar respaldo (.json)
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>
          </div>
        </header>

        {notification && (
          <div className={`p-4 rounded-xl text-xs font-medium flex items-center justify-between shadow-sm transition-all ${
            notification.type === 'error' ? 'bg-rose-50 text-rose-800 border border-rose-200' :
            notification.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
            'bg-sky-50 text-sky-800 border border-sky-200'
          }`}>
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>{notification.msg}</span>
            </div>
          </div>
        )}

        <div className={`grid grid-cols-1 ${isLevel3 ? 'grid-cols-1' : 'lg:grid-cols-3'} gap-6`}>

          {/* TABLERO PRINCIPAL */}
          <div className={`${isLevel3 ? 'col-span-1' : 'lg:col-span-2'} bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-bold text-slate-800 text-sm">
                  Tablero LECBE ({startNumber} al {endNumber})
                </h3>
                <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-200" /> Libres: <strong className="text-slate-700">{totalFree}</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-600" /> Ocupados: <strong className="text-slate-700">{totalOccupied}</strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openCapture('board', false)}
                title="Capturar Tablero para Estado de WhatsApp"
                className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold px-3 py-1.5 rounded-xl text-[11px] transition-colors shadow-sm shrink-0"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Captura</span>
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 items-stretch gap-2 max-h-[600px] overflow-y-auto p-1">
              {grid.map((cell, index) => {
                const owner = cell ? people.find(p => p.id === cell.personId) : null;
                const isMine = cell && cell.personId === authSession.person?.id;

                return (
                  <GridButton
                    key={index}
                    index={index}
                    displayNum={startNumber + index}
                    cell={cell}
                    owner={owner}
                    isMine={isMine}
                    onClick={handleCellClick}
                  />
                );
              })}
            </div>
          </div>

          {/* RESUMEN LATERAL */}
          {!isLevel3 && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-3 mb-3 flex items-center justify-between">
                  <span>Resumen de Registros</span>
                  <span className="text-xs text-slate-400 font-normal">{people.length} participantes</span>
                </h3>

                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {people.map((person) => {
                    const selectedNumbers = grid
                      .map((cell, idx) => (cell && cell.personId === person.id ? { idx, displayNum: startNumber + idx } : null))
                      .filter((val) => val !== null);

                    const isCurrent = authSession.person?.id === person.id;

                    return (
                      <div 
                        key={person.id} 
                        className={`p-3 rounded-xl border transition-all ${
                          isCurrent ? `${person.bgLight} ${person.border}` : 'bg-slate-50 border-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${person.bg}`} />
                            <span className="font-bold text-xs text-slate-800">{person.name}</span>
                          </div>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${person.badge}`}>
                            {selectedNumbers.length}
                          </span>
                        </div>

                        {selectedNumbers.length > 0 ? (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {selectedNumbers.map(({ idx, displayNum }) => (
                              <span
                                key={idx}
                                onClick={() => handleCellClick(idx)}
                                className={`text-[11px] font-mono px-1.5 py-0.5 rounded font-semibold transition-all cursor-pointer ${
                                  isCurrent 
                                    ? `${person.bg} text-white hover:opacity-80` 
                                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                }`}
                              >
                                #{displayNum}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">Sin números seleccionados</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* SEGUNDA TABLA: NÚMEROS DISPONIBLES (PARA CAPTURA) */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-800 text-sm">
              Números Disponibles por Comprar ({totalFree} de {totalNumbers})
            </h3>

            <button
              type="button"
              onClick={() => openCapture('available')}
              title="Capturar Números Disponibles para Estado de WhatsApp"
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold px-3 py-1.5 rounded-xl text-[11px] transition-colors shadow-sm shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Captura</span>
            </button>
          </div>

          {availableNumbers.length > 0 ? (
            <div className="grid grid-cols-10 gap-1 sm:gap-2">
              {availableNumbers.map(({ index, displayNum }) => (
                <div
                  key={index}
                  onClick={() => handleCellClick(index)}
                  className="h-10 rounded-lg bg-slate-100 hover:bg-amber-100 border border-slate-200 flex items-center justify-center font-mono text-xs font-bold text-slate-700 cursor-pointer transition-colors"
                >
                  {displayNum}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-700 font-bold text-center py-4 bg-emerald-50 rounded-xl border border-emerald-200">
              ¡Todos los números de esta rifa han sido vendidos!
            </p>
          )}
        </div>

        {/* RANKING / GRÁFICA DE COMPRADORES */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex flex-col items-start gap-1">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" /> Ranking de Compradores LECBE
              </h3>
              <span className="text-xs text-slate-500">
                Ordenado por cantidad de boletos comprados
              </span>
            </div>

            <button
              type="button"
              onClick={() => openCapture('ranking')}
              title="Capturar Ranking para Estado de WhatsApp"
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold px-3 py-1.5 rounded-xl text-[11px] transition-colors shadow-sm shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Captura</span>
            </button>
          </div>

          {buyerRanking.all.length === 0 ? (
            <p className="text-xs text-slate-400 italic text-center py-6">
              Aún no hay boletos comprados para mostrar en el ranking.
            </p>
          ) : (
            <div className="space-y-4">
              {renderRankTier(
                'DIOS DEL DINERO',
                'Aquí van las personas que compraron 6 o más boletos',
                buyerRanking.diosDelDinero,
                'bg-amber-500 text-slate-950'
              )}
              {renderRankTier(
                'MULTIMILLONARIO SUPREMO',
                'Aquí van las personas que solo compraron 5 boletos',
                buyerRanking.multimillonario,
                'bg-purple-600 text-white'
              )}
              {renderRankTier(
                'MAGNATE LEGENDARIO',
                'Aquí van las personas que solo compraron 4 boletos',
                buyerRanking.magnate,
                'bg-indigo-600 text-white'
              )}
              {renderRankTier(
                'MILLONARIO DE LA ELITE',
                'Aquí van las personas que solo compraron 3 boletos',
                buyerRanking.millonarioElite,
                'bg-sky-600 text-white'
              )}
              {renderRankTier(
                'RICO INTOCABLE',
                'Aquí van las personas que solo compraron 2 boletos',
                buyerRanking.ricoIntocable,
                'bg-emerald-600 text-white'
              )}
              {renderRankTier(
                'AMIG@ APOYANDO LA BUENA CAUSA',
                'Aquí van las personas que solo compraron 1 boleto',
                buyerRanking.amigoBuenaCausa,
                'bg-rose-500 text-white'
              )}
            </div>
          )}
        </div>

      </div>

      {/* MODAL VISTA PREVIA DE CAPTURAS (ESTADOS DE WHATSAPP 1080×1920) */}
      {captureModal.open && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 z-[60]">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-sm truncate">
                    {captureModal.title}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Formato Estado de WhatsApp (1080 × 1920 vertical)
                    {captureModal.pages.length > 1 ? ` • Dividido en ${captureModal.pages.length} imágenes` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCaptureModal((prev) => ({ ...prev, open: false }))}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {captureModal.type === 'board' && totalNumbers <= 100 && !captureModal.loading && (
              <div className="px-4 sm:px-5 pt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500">
                  Vista en celular:
                </span>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => openCapture('board', false)}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      !captureModal.compactBoard ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Por partes (más grande)
                  </button>
                  <button
                    type="button"
                    onClick={() => openCapture('board', true)}
                    className={`px-3 py-1 rounded-lg transition-all ${
                      captureModal.compactBoard ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Todo en 1 imagen
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {captureModal.loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
                  <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
                  <p className="text-xs font-semibold">Generando capturas para Estado de WhatsApp...</p>
                </div>
              ) : (
                <>
                  {captureModal.hadCorsIssue && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Algunas fotos cargadas desde enlaces externos fueron protegidas por el navegador y se muestran con iniciales. Las fotos subidas desde tu galería siempre salen completas.
                      </span>
                    </div>
                  )}

                  <div className={`grid gap-4 ${captureModal.pages.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-sm mx-auto'}`}>
                    {captureModal.pages.map((page, idx) => (
                      <div
                        key={page.filename}
                        className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5 flex flex-col"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                          <span>{page.label}</span>
                          <span className="text-slate-400 font-mono">{idx + 1}/{captureModal.pages.length}</span>
                        </div>
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-200 shadow-sm aspect-[9/16]">
                          <img
                            src={page.dataUrl}
                            alt={page.label}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => downloadSingleCapture(page)}
                            className="flex-1 bg-slate-900 hover:bg-slate-800 text-white font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5 text-amber-400" />
                            Descargar
                          </button>
                          <button
                            type="button"
                            onClick={() => shareSingleCapture(page)}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            Compartir
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2 bg-slate-50/70">
              {captureModal.pages.length > 1 && !captureModal.loading && (
                <button
                  type="button"
                  onClick={downloadAllCaptures}
                  className="bg-amber-600 hover:bg-amber-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center gap-2 shadow-sm transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Descargar todas ({captureModal.pages.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setCaptureModal((prev) => ({ ...prev, open: false }))}
                className="bg-white hover:bg-slate-100 text-slate-700 font-bold py-2.5 px-4 rounded-xl text-xs border border-slate-200 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DATOS DEL NÚMERO */}
      {selectedNumIndex !== null && !isLevel3 && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-5 max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="bg-amber-600 text-white font-mono font-bold text-lg px-3 py-1 rounded-xl">
                  #{startNumber + selectedNumIndex}
                </span>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Datos del Número</h3>
                  <p className="text-xs text-slate-500">Asignado a: <strong>{authSession.person?.name || 'Usuario'}</strong></p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedNumIndex(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyRecord}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-3 rounded-xl text-xs border border-slate-200 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar registro
              </button>
              {copiedRecord && (
                <button
                  type="button"
                  onClick={handlePasteRecord}
                  className="flex-1 bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold py-2 px-3 rounded-xl text-xs border border-sky-200 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  Pegar registro
                </button>
              )}
            </div>

            <form onSubmit={handleSaveNumberForm} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-amber-500" /> Nombre completo:
                </label>
                <input
                  type="text"
                  required
                  value={modalFormData.fullName}
                  onChange={(e) => setModalFormData({ ...modalFormData, fullName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-amber-500 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-amber-500" /> Número de celular:
                </label>
                <input
                  type="tel"
                  required
                  value={modalFormData.phone}
                  onChange={(e) => setModalFormData({ ...modalFormData, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-amber-500 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1.5">
                  <Instagram className="w-3.5 h-3.5 text-amber-500" /> Link de Instagram o Facebook:
                </label>
                <input
                  type="text"
                  placeholder="https://instagram.com/usuario o facebook.com/usuario"
                  value={modalFormData.instagram}
                  onChange={(e) => setModalFormData({ ...modalFormData, instagram: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-amber-500 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-sky-500" /> Nombre en Instagram / Facebook (opcional):
                </label>
                <input
                  type="text"
                  placeholder="Ej. David Leal (si se deja vacío usa el link o nombre)"
                  value={modalFormData.socialName}
                  onChange={(e) => setModalFormData({ ...modalFormData, socialName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:bg-white focus:border-amber-500 focus:outline-none transition-colors"
                />
              </div>

              {/* FOTO DE PERFIL: SUBIR DESDE GALERÍA O PEGAR LINK DIRECTO */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-purple-500" /> Foto de perfil (Recomendado: subir imagen):
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 cursor-pointer bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                    <Camera className="w-4 h-4" />
                    Subir desde galería / PC
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNumberAvatarUpload}
                      className="hidden"
                    />
                  </label>
                  {modalFormData.avatarUrl && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <img
                        src={modalFormData.avatarUrl}
                        alt="Vista previa"
                        className="w-10 h-10 rounded-full object-cover border-2 border-purple-400 shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => setModalFormData((prev) => ({ ...prev, avatarUrl: '' }))}
                        title="Quitar foto"
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <label className="block text-[11px] font-medium text-slate-500 pt-1 flex items-center gap-1">
                  <Link2 className="w-3 h-3" /> O pega un link directo de foto (opcional):
                </label>
                <input
                  type="text"
                  placeholder={modalFormData.avatarUrl.startsWith('data:')
                    ? 'Foto guardada localmente (pega un link solo para reemplazarla)'
                    : 'https://... (termina en .jpg, .png o link directo)'}
                  value={modalFormData.avatarUrl.startsWith('data:') ? '' : modalFormData.avatarUrl}
                  onChange={(e) => setModalFormData({ ...modalFormData, avatarUrl: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs focus:bg-white focus:border-amber-500 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Método de Pago:
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setModalFormData({
                      ...modalFormData, 
                      paymentMethod: modalFormData.paymentMethod === 'efectivo' ? null : 'efectivo'
                    })}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      modalFormData.paymentMethod === 'efectivo'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-200'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <DollarSign className="w-4 h-4" />
                    Efectivo
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalFormData({
                      ...modalFormData, 
                      paymentMethod: modalFormData.paymentMethod === 'transferencia' ? null : 'transferencia'
                    })}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      modalFormData.paymentMethod === 'transferencia'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-200'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    Transferencia
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setModalFormData({ ...modalFormData, isPaid: !modalFormData.isPaid })}
                  className={`w-full py-3 px-4 rounded-xl border text-xs font-extrabold tracking-wide uppercase flex items-center justify-center gap-2 transition-all ${
                    modalFormData.isPaid
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
                      : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <CheckCircle2 className={`w-4 h-4 ${modalFormData.isPaid ? 'text-slate-950' : 'text-slate-400'}`} />
                  {modalFormData.isPaid ? '¡PAGADO! (Confirmado)' : 'Marcar como Pagado'}
                </button>
              </div>

              <div className="flex items-center gap-2 pt-2">
                {grid[selectedNumIndex] && (
                  <button
                    type="button"
                    onClick={handleFreeNumber}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold px-3 py-2.5 rounded-xl text-xs border border-rose-200 transition-colors"
                  >
                    Liberar
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all shadow-md"
                >
                  Guardar Registro
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* PANEL MODAL ADMINISTRADOR */}
      {showAdminModal && isLevel1 && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Settings className="w-5 h-5 text-amber-600" /> Panel Administrador LECBE
              </h3>
              <button onClick={() => setShowAdminModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 gap-4 text-xs font-bold">
              <button 
                onClick={() => setAdminTab('people')}
                className={`pb-2 ${adminTab === 'people' ? 'border-b-2 border-amber-500 text-amber-600' : 'text-slate-500'}`}
              >
                Participantes
              </button>
              <button 
                onClick={() => setAdminTab('grid')}
                className={`pb-2 ${adminTab === 'grid' ? 'border-b-2 border-amber-500 text-amber-600' : 'text-slate-500'}`}
              >
                Tamaño del Tablero
              </button>
              <button 
                onClick={() => setAdminTab('users')}
                className={`pb-2 ${adminTab === 'users' ? 'border-b-2 border-amber-500 text-amber-600' : 'text-slate-500'}`}
              >
                Gestión de Cuentas
              </button>
            </div>

            {adminTab === 'people' && (
              <div className="space-y-4">
                <form onSubmit={handleAddPerson} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nombre del participante"
                    value={newPersonName}
                    onChange={(e) => setNewPersonName(e.target.value)}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <button type="submit" className="bg-amber-600 text-white font-bold px-4 py-2 rounded-xl text-xs">
                    Agregar
                  </button>
                </form>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {people.map(p => (
                    <div key={p.id} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg text-xs">
                      <span className="font-bold text-slate-700">{p.name}</span>
                      <span className={`w-3 h-3 rounded-full ${p.bg}`}></span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {adminTab === 'grid' && (
              <form onSubmit={handleUpdateGridSize} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Total de Números (10 a 999):
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="999"
                    value={newGridSizeInput}
                    onChange={(e) => setNewGridSizeInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ¿Desde qué número quieres iniciar?
                  </label>
                  <select
                    value={startNumberMode}
                    onChange={(e) => setStartNumberMode(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="0">Iniciar en 0 (ej. 100 números → 0 al 99)</option>
                    <option value="1">Iniciar en 1 (ej. 100 números → 1 al 100)</option>
                    <option value="custom">Otro número inicial</option>
                  </select>
                </div>

                {startNumberMode === 'custom' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Número inicial personalizado:
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={customStartNumberInput}
                      onChange={(e) => setCustomStartNumberInput(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                )}

                <button type="submit" className="w-full bg-amber-600 text-white font-bold py-2 rounded-xl text-xs">
                  Actualizar Tablero
                </button>
              </form>
            )}

            {adminTab === 'users' && (
              <div className="space-y-4">
                <form onSubmit={handleAddAccount} className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Usuario"
                    value={newAccUser}
                    onChange={(e) => setNewAccUser(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="password"
                    placeholder="Contraseña"
                    value={newAccPass}
                    onChange={(e) => setNewAccPass(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <select
                    value={newAccLevel}
                    onChange={(e) => setNewAccLevel(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="2">Nivel 2 (Gestor)</option>
                    <option value="3">Nivel 3 (Espectador)</option>
                  </select>
                  <button type="submit" className="bg-amber-600 text-white font-bold py-2 rounded-xl text-xs col-span-2">
                    Crear Cuenta
                  </button>
                </form>

                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {userAccounts.map(acc => (
                    <div key={acc.id} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg text-xs">
                      <div>
                        <span className="font-bold text-slate-800">{acc.username}</span>
                        <span className="text-[10px] text-slate-400 ml-2">Lvl {acc.level}</span>
                      </div>
                      {acc.level !== 1 && (
                        <button onClick={() => handleDeleteAccount(acc.id)} className="text-rose-500 hover:text-rose-700">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {showStatusModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Smile className="w-4 h-4 text-emerald-600" /> Mensaje de Estado
              </h3>
              <button onClick={() => setShowStatusModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveStatus} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Escribe tu mensaje personalizado:</label>
                <input
                  type="text"
                  maxLength={60}
                  value={tempStatusInput}
                  onChange={(e) => setTempStatusInput(e.target.value)}
                  placeholder="Ej. Cumpliendo metas 🚀"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="px-3 py-2 text-xs text-slate-600 font-medium hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md"
                >
                  Guardar Estado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showShareProfileModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 space-y-4 text-center">
            <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-full flex items-center justify-center mx-auto">
              <Share2 className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Compartir Mi Perfil</h3>
            <p className="text-xs text-slate-500">
              Enlace directo a tu perfil de usuario de LECBE:
            </p>
            <div className="bg-slate-100 p-2.5 rounded-xl text-[11px] font-mono text-slate-700 break-all border border-slate-200">
              https://lecbe.app/profile/{authSession.account.username}
            </div>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(`https://lecbe.app/profile/${authSession.account.username}`);
                showNotification('Enlace de perfil copiado al portapapeles.', 'success');
                setShowShareProfileModal(false);
              }}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-md"
            >
              Copiar Enlace
            </button>
            <button
              onClick={() => setShowShareProfileModal(false)}
              className="text-xs text-slate-400 hover:text-slate-600 font-medium pt-1"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {showEditProfileModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-purple-600" /> Editar Mi Información
              </h3>
              <button onClick={() => setShowEditProfileModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfileEdit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Nombre Completo</label>
                <input
                  type="text"
                  required
                  value={editProfileForm.fullName}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, fullName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:bg-white focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Celular de Contacto</label>
                <input
                  type="tel"
                  value={editProfileForm.phone}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, phone: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:bg-white focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  value={editProfileForm.email}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, email: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:bg-white focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Instagram</label>
                <input
                  type="text"
                  value={editProfileForm.instagram}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, instagram: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:bg-white focus:border-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditProfileModal(false)}
                  className="px-3 py-2 text-xs text-slate-600 font-medium hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSettingsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-600" /> Configuración de Perfil
              </h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 text-center py-4">
              Configuración de notificaciones, privacidad y preferencias del sistema.
            </p>
            <button
              onClick={() => setShowSettingsModal(false)}
              className="w-full py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl"
            >
              Aceptar
            </button>
          </div>
        </div>
      )}

      {showViewAvatarModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-[10001]" onClick={() => setShowViewAvatarModal(false)}>
          <div className="bg-white rounded-3xl max-w-xs w-full p-6 shadow-2xl border border-slate-100 space-y-4 text-center relative" onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setShowViewAvatarModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-slate-900 text-base border-b border-slate-100 pb-2">
              Foto de Perfil
            </h3>

            <div className="w-44 h-44 mx-auto rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-600 p-1 shadow-xl overflow-hidden flex items-center justify-center">
              {userProfileImage ? (
                <img 
                  src={userProfileImage} 
                  alt="Foto de perfil cargada" 
                  className="w-full h-full object-cover rounded-full"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-white text-5xl font-black uppercase">
                  {activeUserName.charAt(0)}
                </div>
              )}
            </div>

            <p className="text-xs font-semibold text-slate-700 pt-1">
              {activeUserName}
            </p>

            <button
              onClick={() => setShowViewAvatarModal(false)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
