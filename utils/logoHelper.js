'use strict';

function detectRasterImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  return null;
}

function parseValidatedLogoUpload(rawInput, maxBytes) {
  const limit = maxBytes || 2 * 1024 * 1024;
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    return { error: 'Data gambar logo kosong.' };
  }
  let base64Part = rawInput.trim();
  const match = base64Part.match(/^data:image\/(?:png|jpeg|jpg);base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (match) {
    base64Part = match[1];
  } else if (/^data:/i.test(base64Part)) {
    return { error: 'Format logo harus PNG atau JPG/JPEG.' };
  }

  const cleaned = base64Part.replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    return { error: 'Data base64 logo tidak valid.' };
  }

  const buffer = Buffer.from(cleaned, 'base64');
  if (buffer.length === 0 || buffer.length > limit) {
    return { error: 'Ukuran logo maksimal 2 MB.' };
  }

  const mime = detectRasterImageMime(buffer);
  if (!mime) {
    return { error: 'File logo harus berupa gambar PNG atau JPG/JPEG yang valid.' };
  }

  return {
    mime,
    buffer,
    dataUrl: 'data:' + mime + ';base64,' + buffer.toString('base64'),
  };
}

function decodeStoredLogo(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.trim()) return null;
  const match = dataUrl.trim().match(/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const buffer = Buffer.from(match[2], 'base64');
  const mime = detectRasterImageMime(buffer);
  if (!mime) return null;
  return {
    mime,
    docxType: mime === 'image/png' ? 'png' : 'jpg',
    buffer,
  };
}

function detectFaviconMime(buffer) {
  const raster = detectRasterImageMime(buffer);
  if (raster) return raster;
  // ICO: 00 00 01 00 + image count >= 1
  if (
    Buffer.isBuffer(buffer) &&
    buffer.length >= 6 &&
    buffer[0] === 0x00 &&
    buffer[1] === 0x00 &&
    buffer[2] === 0x01 &&
    buffer[3] === 0x00 &&
    buffer.readUInt16LE(4) >= 1
  ) {
    return 'image/x-icon';
  }
  return null;
}

function parseValidatedFaviconUpload(rawInput, maxBytes) {
  const limit = maxBytes || 1 * 1024 * 1024;
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    return { error: 'Data gambar favicon kosong.' };
  }
  let base64Part = rawInput.trim();
  const match = base64Part.match(
    /^data:(?:image\/(?:png|jpeg|jpg|x-icon|vnd\.microsoft\.icon|ico)|application\/octet-stream);base64,([A-Za-z0-9+/=\r\n]+)$/i
  );
  if (match) {
    base64Part = match[1];
  } else if (/^data:/i.test(base64Part)) {
    return { error: 'Format favicon harus PNG, ICO, atau JPG/JPEG.' };
  }

  const cleaned = base64Part.replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    return { error: 'Data base64 favicon tidak valid.' };
  }

  const buffer = Buffer.from(cleaned, 'base64');
  if (buffer.length === 0 || buffer.length > limit) {
    return { error: 'Ukuran favicon maksimal 1 MB.' };
  }

  const mime = detectFaviconMime(buffer);
  if (!mime) {
    return { error: 'File favicon harus berupa gambar PNG, ICO, atau JPG/JPEG yang valid.' };
  }

  return {
    mime,
    buffer,
    dataUrl: 'data:' + mime + ';base64,' + buffer.toString('base64'),
  };
}

function decodeStoredFavicon(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.trim()) return null;
  const match = dataUrl.trim().match(/^data:(image\/(?:png|jpeg|x-icon));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const buffer = Buffer.from(match[2], 'base64');
  const mime = detectFaviconMime(buffer);
  if (!mime) return null;
  return {
    mime,
    buffer,
  };
}

function toPublicSettings(settings) {
  if (!settings) return {};
  const hasKemenag = Boolean(decodeStoredLogo(settings.logo_kemenag));
  const hasMadrasah = Boolean(decodeStoredLogo(settings.logo_madrasah));
  const hasFavicon = Boolean(decodeStoredFavicon(settings.favicon_data));
  const version = encodeURIComponent(String(settings.logos_updated_at || '1'));
  return {
    id: settings.id || 1,
    school_name: settings.school_name || 'MAN 1 Gunungkidul',
    school_address: settings.school_address || '',
    app_name: settings.app_name || 'SIGAP MANSAGEKA',
    active_academic_year: settings.active_academic_year || '2026/2027',
    active_semester: settings.active_semester || 'GANJIL',
    headmaster_name: settings.headmaster_name || '',
    headmaster_nip: settings.headmaster_nip || '',
    kakemenag_name: settings.kakemenag_name || '',
    kakemenag_nip: settings.kakemenag_nip || '',
    weight_tugas: Number(settings.weight_tugas ?? 30),
    weight_uh: Number(settings.weight_uh ?? 30),
    weight_uts: Number(settings.weight_uts ?? 20),
    weight_uas: Number(settings.weight_uas ?? 20),
    has_logo_kemenag: hasKemenag,
    has_logo_madrasah: hasMadrasah,
    has_favicon: hasFavicon,
    logo_kemenag_url: hasKemenag ? '/api/settings/logo/kemenag?v=' + version : '',
    logo_madrasah_url: hasMadrasah ? '/api/settings/logo/madrasah?v=' + version : '',
    favicon_url: hasFavicon ? '/api/settings/logo/favicon?v=' + version : '',
    logos_updated_at: settings.logos_updated_at || '',
  };
}

module.exports = {
  detectRasterImageMime,
  detectFaviconMime,
  parseValidatedLogoUpload,
  parseValidatedFaviconUpload,
  decodeStoredLogo,
  decodeStoredFavicon,
  toPublicSettings,
};
