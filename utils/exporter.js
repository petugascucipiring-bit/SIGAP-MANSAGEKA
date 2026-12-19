'use strict';

const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  TextRun,
  ImageRun,
  WidthType,
  AlignmentType,
  BorderStyle,
} = require('docx');
const { decodeStoredLogo } = require('./logoHelper');

const NO_BORDERS = {
  top: { style: BorderStyle.NONE },
  bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE },
  right: { style: BorderStyle.NONE },
};

function buildWordKopParagraphs(settings) {
  const schoolName = (settings && settings.school_name ? settings.school_name : 'MAN 1 GUNUNGKIDUL').toUpperCase();
  const schoolAddr =
    settings && settings.school_address
      ? settings.school_address
      : 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813';
  const kemenag = decodeStoredLogo(settings && settings.logo_kemenag);
  const madrasah = decodeStoredLogo(settings && settings.logo_madrasah);

  const centerTextParagraphs = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA', bold: true, size: 22 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: schoolName, bold: true, size: 26 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: schoolAddr, size: 18 })],
    }),
  ];

  if (!kemenag && !madrasah) {
    return [
      centerTextParagraphs[0],
      centerTextParagraphs[1],
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: { bottom: { style: BorderStyle.DOUBLE, size: 12, color: '000000' } },
        spacing: { after: 200 },
        children: [new TextRun({ text: schoolAddr, size: 18 })],
      }),
    ];
  }

  const leftCell = new TableCell({
    width: { size: 15, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: kemenag
          ? [
              new ImageRun({
                data: kemenag.buffer,
                transformation: { width: 52, height: 52 },
                type: kemenag.docxType,
              }),
            ]
          : [],
      }),
    ],
  });

  const midCell = new TableCell({
    width: { size: 70, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    children: centerTextParagraphs,
  });

  const rightCell = new TableCell({
    width: { size: 15, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: madrasah
          ? [
              new ImageRun({
                data: madrasah.buffer,
                transformation: { width: 52, height: 52 },
                type: madrasah.docxType,
              }),
            ]
          : [],
      }),
    ],
  });

  return [
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [new TableRow({ children: [leftCell, midCell, rightCell] })],
    }),
    new Paragraph({
      border: { bottom: { style: BorderStyle.DOUBLE, size: 12, color: '000000' } },
      spacing: { after: 200 },
      children: [],
    }),
  ];
}

function drawPdfKopHeader(doc, settings, margin, pageWidth) {
  const schoolName = (settings && settings.school_name ? settings.school_name : 'MAN 1 GUNUNGKIDUL').toUpperCase();
  const schoolAddr =
    settings && settings.school_address
      ? settings.school_address
      : 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813';
  const kemenag = decodeStoredLogo(settings && settings.logo_kemenag);
  const madrasah = decodeStoredLogo(settings && settings.logo_madrasah);

  const topY = doc.y;
  const logoBox = 44;
  if (kemenag) {
    try {
      doc.image(kemenag.buffer, margin, topY, { fit: [logoBox, logoBox], align: 'center', valign: 'center' });
    } catch (_) {}
  }
  if (madrasah) {
    try {
      doc.image(madrasah.buffer, margin + pageWidth - logoBox, topY, {
        fit: [logoBox, logoBox],
        align: 'center',
        valign: 'center',
      });
    } catch (_) {}
  }

  const textX = margin + (kemenag || madrasah ? 52 : 0);
  const textW = pageWidth - (kemenag || madrasah ? 104 : 0);

  doc.font('Helvetica-Bold').fontSize(11).text('KEMENTERIAN AGAMA REPUBLIK INDONESIA', textX, topY, {
    width: textW,
    align: 'center',
  });
  doc.font('Helvetica-Bold').fontSize(13).text(schoolName, textX, doc.y, {
    width: textW,
    align: 'center',
  });
  doc.font('Helvetica').fontSize(8.5).text(schoolAddr, textX, doc.y, {
    width: textW,
    align: 'center',
  });

  const lineY = Math.max(doc.y + 6, topY + logoBox + 4);
  doc.moveTo(margin, lineY).lineTo(margin + pageWidth, lineY).lineWidth(1.5).stroke();
  doc.x = margin;
  doc.y = lineY + 12;
}

function safeExcelCell(val) {
  if (typeof val === 'number') return val;
  const s = String(val === null || val === undefined ? '' : val);
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

async function sendExcelWorkbook({ res, filename, title, subtitle, columns, rows, notesTitle, notesLines, dualSignature }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SIGAP MANSAGEKA';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Laporan', {
    pageSetup: { paperSize: 9, orientation: columns.length > 8 ? 'landscape' : 'portrait' },
  });

  sheet.addRow([safeExcelCell(title || 'SIGAP MANSAGEKA - MAN 1 Gunungkidul')]);
  sheet.getRow(1).font = { name: 'Calibri', size: 14, bold: true };
  if (subtitle) {
    sheet.addRow([safeExcelCell(subtitle)]);
    sheet.getRow(2).font = { name: 'Calibri', size: 10, italic: true };
  }
  sheet.addRow([]);

  const headerRow = sheet.addRow(columns.map((c) => safeExcelCell(c.label)));
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
  });

  rows.forEach((row) => {
    const values = columns.map((c) => safeExcelCell(row[c.key]));
    const dataRow = sheet.addRow(values);
    dataRow.eachCell((cell, colNumber) => {
      const colDef = columns[colNumber - 1];
      cell.font = { name: 'Calibri', size: 10 };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colDef && colDef.align ? colDef.align : 'left',
        wrapText: true,
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  if (Array.isArray(notesLines) && notesLines.length > 0) {
    sheet.addRow([]);
    if (notesTitle) {
      const titleRow = sheet.addRow([safeExcelCell(notesTitle)]);
      titleRow.font = { name: 'Calibri', size: 11, bold: true };
    }
    notesLines.forEach((line) => {
      const noteRow = sheet.addRow([safeExcelCell(line)]);
      noteRow.font = { name: 'Calibri', size: 10 };
    });
  }

  if (dualSignature) {
    sheet.addRow([]);
    sheet.addRow([]);
    const rightColIdx = Math.max(Math.min(columns.length, 6), 4);
    const makeSigRow = (leftText, rightText, opts = {}) => {
      const arr = new Array(Math.max(columns.length, rightColIdx)).fill('');
      arr[0] = safeExcelCell(leftText || '');
      arr[rightColIdx - 1] = safeExcelCell(rightText || '');
      const r = sheet.addRow(arr);
      r.getCell(1).font = { name: 'Calibri', size: 10, bold: !!opts.bold, underline: !!opts.underline };
      r.getCell(rightColIdx).font = { name: 'Calibri', size: 10, bold: !!opts.bold, underline: !!opts.underline };
      return r;
    };
    makeSigRow(dualSignature.leftTop || 'Mengetahui,', dualSignature.rightTop || '');
    makeSigRow(dualSignature.leftTitle || '', dualSignature.rightTitle || '');
    sheet.addRow([]);
    sheet.addRow([]);
    sheet.addRow([]);
    makeSigRow(dualSignature.leftName || '', dualSignature.rightName || '', { bold: true, underline: true });
    makeSigRow(dualSignature.leftNip || '', dualSignature.rightNip || '');
  }

  columns.forEach((c, idx) => {
    sheet.getColumn(idx + 1).width = c.width || 16;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  return res.send(Buffer.from(buffer));
}

async function sendWordDocument({ res, filename, title, subtitle, columns, rows, footerLines, settings, notesTitle, notesLines, dualSignature }) {
  const headerCells = columns.map(
    (c) =>
      new TableCell({
        shading: { fill: '047857' },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: String(c.label),
                bold: true,
                size: 18,
                color: 'FFFFFF',
              }),
            ],
          }),
        ],
      })
  );

  const dataRows = rows.map(
    (r) =>
      new TableRow({
        children: columns.map(
          (c) =>
            new TableCell({
              children: [
                new Paragraph({
                  alignment: c.align === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT,
                  children: [
                    new TextRun({
                      text: String(r[c.key] === null || r[c.key] === undefined ? '' : r[c.key]),
                      size: 18,
                    }),
                  ],
                }),
              ],
            })
        ),
      })
  );

  const children = [
    ...buildWordKopParagraphs(settings),
    new Paragraph({
      spacing: { before: 120, after: 80 },
      children: [new TextRun({ text: title || 'Laporan Data', bold: true, size: 24 })],
    }),
  ];

  if (subtitle) {
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [new TextRun({ text: subtitle, italics: true, size: 20 })],
      })
    );
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [new TableRow({ children: headerCells }), ...dataRows],
    })
  );

  if (Array.isArray(notesLines) && notesLines.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 200, after: 80 },
        children: [new TextRun({ text: notesTitle || 'Catatan Tambahan', bold: true, size: 20 })],
      })
    );
    notesLines.forEach((line) => {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [new TextRun({ text: String(line), size: 18 })],
        })
      );
    });
  }

  if (dualSignature) {
    children.push(new Paragraph({ text: '', spacing: { before: 280 } }));
    const makeSigCell = (topText, titleText, nameText, nipText) =>
      new TableCell({
        width: { size: 50, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: String(topText || ''), size: 19 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 560 },
            children: [new TextRun({ text: String(titleText || ''), size: 19 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: String(nameText || '.........................'),
                bold: true,
                underline: {},
                size: 19,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: String(nipText || ''), size: 18 })],
          }),
        ],
      });

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeSigCell(dualSignature.leftTop || 'Mengetahui,', dualSignature.leftTitle, dualSignature.leftName, dualSignature.leftNip),
              makeSigCell(dualSignature.rightTop, dualSignature.rightTitle, dualSignature.rightName, dualSignature.rightNip),
            ],
          }),
        ],
      })
    );
  } else if (Array.isArray(footerLines) && footerLines.length > 0) {
    children.push(new Paragraph({ text: '', spacing: { before: 240 } }));
    footerLines.forEach((line) => {
      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ text: line, size: 20 })],
        })
      );
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: columns.length > 8 ? 'landscape' : 'portrait',
            },
          },
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  return res.send(buffer);
}

function sendPdfDocument({ res, filename, title, subtitle, columns, rows, landscape, footerLines, settings, notesTitle, notesLines, dualSignature, autoRowHeight }) {
  const isLandscape = landscape !== undefined ? landscape : columns.length > 8;
  const doc = new PDFDocument({
    size: 'A4',
    layout: isLandscape ? 'landscape' : 'portrait',
    margin: 36,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  doc.pipe(res);

  const pageWidth = doc.page.width - 72;

  drawPdfKopHeader(doc, settings, 36, pageWidth);

  doc.font('Helvetica-Bold').fontSize(11).text(title || 'Laporan SIGAP MANSAGEKA');
  if (subtitle) {
    doc.font('Helvetica').fontSize(9).fillColor('#475569').text(subtitle);
    doc.fillColor('#000000');
  }
  doc.moveDown(0.6);

  const totalWeight = columns.reduce((s, c) => s + (c.width || 12), 0);
  const colWidths = columns.map((c) => ((c.width || 12) / totalWeight) * pageWidth);

  function measureRowHeight(cells, isHeader) {
    if (isHeader) return 22;
    if (!autoRowHeight) return 19;
    doc.font('Helvetica').fontSize(7.5);
    let maxH = 19;
    cells.forEach((text, i) => {
      const w = Math.max(colWidths[i] - 8, 12);
      const h = doc.heightOfString(String(text === null || text === undefined ? '' : text), { width: w });
      if (h + 10 > maxH) maxH = Math.min(Math.ceil(h + 10), 140);
    });
    return maxH;
  }

  function drawRow(cells, isHeader, yPos, rowHeight) {
    let x = 36;
    if (isHeader) {
      doc.rect(36, yPos, pageWidth, rowHeight).fill('#047857');
    }
    cells.forEach((text, i) => {
      const w = colWidths[i];
      if (!isHeader) {
        doc.rect(x, yPos, w, rowHeight).strokeColor('#CBD5E1').lineWidth(0.5).stroke();
      }
      const textOpts = {
        width: w - 8,
        align: columns[i].align === 'right' ? 'right' : 'left',
      };
      if (!autoRowHeight || isHeader) {
        textOpts.height = rowHeight - 6;
        textOpts.ellipsis = true;
      }
      doc
        .font(isHeader ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(isHeader ? 8 : 7.5)
        .fillColor(isHeader ? '#FFFFFF' : '#0F172A')
        .text(String(text === null || text === undefined ? '' : text), x + 4, yPos + 5, textOpts);
      x += w;
    });
    return yPos + rowHeight;
  }

  let y = doc.y;
  y = drawRow(
    columns.map((c) => c.label),
    true,
    y,
    22
  );

  rows.forEach((r) => {
    const cellValues = columns.map((c) => r[c.key]);
    const rh = measureRowHeight(cellValues, false);
    if (y + rh > doc.page.height - 54) {
      doc.addPage();
      y = 36;
      y = drawRow(
        columns.map((c) => c.label),
        true,
        y,
        22
      );
    }
    y = drawRow(cellValues, false, y, rh);
  });

  if (Array.isArray(notesLines) && notesLines.length > 0) {
    if (y > doc.page.height - 110) {
      doc.addPage();
      y = 36;
    } else {
      y += 14;
    }
    doc.y = y;
    if (notesTitle) {
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#0F172A').text(notesTitle, 36, doc.y);
      doc.moveDown(0.3);
    }
    doc.font('Helvetica').fontSize(8.2).fillColor('#334155');
    notesLines.forEach((line) => {
      if (doc.y > doc.page.height - 56) {
        doc.addPage();
      }
      doc.text(String(line), 36, doc.y, { width: pageWidth });
    });
    y = doc.y;
  }

  if (dualSignature) {
    if (y > doc.page.height - 135) {
      doc.addPage();
      y = 36;
    }
    const sigY = y + 20;
    const colW = pageWidth / 2;

    doc.font('Helvetica').fontSize(9).fillColor('#000000');
    doc.text(dualSignature.leftTop || 'Mengetahui,', 36, sigY, { width: colW, align: 'center' });
    doc.text(dualSignature.leftTitle || '', 36, sigY + 13, { width: colW, align: 'center' });
    doc.font('Helvetica-Bold').text(dualSignature.leftName || '.........................', 36, sigY + 62, {
      width: colW,
      align: 'center',
      underline: true,
    });
    doc.font('Helvetica').fontSize(8.5).text(dualSignature.leftNip || '', 36, sigY + 75, {
      width: colW,
      align: 'center',
    });

    doc.font('Helvetica').fontSize(9).fillColor('#000000');
    doc.text(dualSignature.rightTop || '', 36 + colW, sigY, { width: colW, align: 'center' });
    doc.text(dualSignature.rightTitle || '', 36 + colW, sigY + 13, { width: colW, align: 'center' });
    doc.font('Helvetica-Bold').text(dualSignature.rightName || '.........................', 36 + colW, sigY + 62, {
      width: colW,
      align: 'center',
      underline: true,
    });
    doc.font('Helvetica').fontSize(8.5).text(dualSignature.rightNip || '', 36 + colW, sigY + 75, {
      width: colW,
      align: 'center',
    });
  } else if (Array.isArray(footerLines) && footerLines.length > 0) {
    if (y > doc.page.height - 100) {
      doc.addPage();
      y = 36;
    }
    doc.y = y + 18;
    doc.font('Helvetica').fontSize(9).fillColor('#000000');
    footerLines.forEach((line) => {
      doc.text(line, 36, doc.y, { width: pageWidth, align: 'right' });
    });
  }

  doc.end();
}

const DECISION_LABELS = {
  BELUM_ADA: 'Belum Diputuskan',
  PEMBINAAN_LANJUT: 'Pembinaan Lanjut',
  SKORSING: 'Skorsing',
  PENGEMBALIAN_SEMENTARA: 'Pengembalian Sementara ke Orang Tua',
  MUTASI: 'Mutasi / Pindah',
  DIKELUARKAN: 'Dikeluarkan dari Madrasah',
};

function buildBeritaAcaraPairs(minute, caseData) {
  const stageLabels = {
    GURU_MAPEL: 'Tahap 1 — Guru Mata Pelajaran',
    WALI_KELAS: 'Tahap 2 — Wali Kelas',
    GURU_BK: 'Tahap 3 — Guru Bimbingan Konseling (BK)',
    KEPALA_MADRASAH: 'Tahap 4 — Kepala Madrasah',
  };
  const escLabels = {
    TIDAK: 'Tetap di Tahap Berjalan',
    WALI_KELAS: 'Dieskalasi ke Tahap 2 (Wali Kelas)',
    GURU_BK: 'Dieskalasi ke Tahap 3 (Guru BK)',
    KEPALA_MADRASAH: 'Dieskalasi ke Tahap 4 (Kepala Madrasah)',
    SELESAI: 'Selesai / Tuntas',
  };

  const pairs = [
    ['Nama Siswa', caseData.student_name],
    ['NIS / Kelas', (caseData.nis || '-') + ' / ' + (caseData.class_name || '-')],
    [
      'Orang Tua / Wali',
      (caseData.parent_name || '-') + (caseData.parent_phone ? ' (' + caseData.parent_phone + ')' : ''),
    ],
    ['Tanggal Kejadian', caseData.occurred_on || '-'],
    ['Kategori Pelanggaran', (caseData.severity || '-') + ' — ' + (caseData.manual_criteria || '-')],
  ];
  if (caseData.description) {
    pairs.push(['Kronologi Awal', caseData.description]);
  }
  pairs.push(
    [
      'Tahap Penanganan',
      (stageLabels[minute.stage] || minute.stage) + ' (Penanganan ke-' + minute.handling_sequence + ')',
    ],
    ['Petugas Penangan', minute.handler_name || '-'],
    ['Kehadiran Orang Tua', minute.parent_present ? 'Hadir' : 'Tidak Hadir / Belum Dijadwalkan'],
    ['Uraian Pembinaan', minute.summary || '-'],
    ['Rencana Tindak Lanjut', minute.follow_up_plan || '-'],
    ['Komitmen Siswa', minute.student_commitment || '-'],
    ['Status Eskalasi', escLabels[minute.escalated_to] || minute.escalated_to || '-']
  );

  if (
    (minute.stage === 'KEPALA_MADRASAH' || minute.escalated_to === 'SELESAI') &&
    caseData.final_decision &&
    caseData.final_decision !== 'BELUM_ADA'
  ) {
    pairs.push([
      'Keputusan Akhir',
      DECISION_LABELS[caseData.final_decision] || caseData.final_decision,
    ]);
    if (caseData.final_decision_note) {
      pairs.push(['Catatan Keputusan', caseData.final_decision_note]);
    }
  }
  return pairs;
}

async function sendBeritaAcaraWord({ res, filename, settings, minute, caseData }) {
  const schoolName = (settings && settings.school_name ? settings.school_name : 'MAN 1 GUNUNGKIDUL').toUpperCase();
  const schoolAddr =
    settings && settings.school_address
      ? settings.school_address
      : 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813';
  const pairs = buildBeritaAcaraPairs(minute, caseData);

  const doc = new Document({
    sections: [
      {
        children: [
          ...buildWordKopParagraphs(settings),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 40 },
            children: [
              new TextRun({ text: 'BERITA ACARA PENANGANAN PEMBINAAN SISWA', bold: true, size: 24, underline: {} }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [new TextRun({ text: 'Nomor: ' + minute.document_number, size: 20 })],
          }),
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text:
                  'Pada hari ini tanggal ' +
                  minute.action_date +
                  ', telah dilaksanakan proses pembinaan berjenjang peserta didik ' +
                  (settings && settings.school_name ? settings.school_name : 'MAN 1 Gunungkidul') +
                  ' dengan rincian sebagai berikut:',
                size: 20,
              }),
            ],
          }),
          ...pairs.map(
            (pair) =>
              new Paragraph({
                spacing: { after: 80 },
                children: [
                  new TextRun({ text: pair[0] + ': ', bold: true, size: 20 }),
                  new TextRun({ text: String(pair[1] || '-'), size: 20 }),
                ],
              })
          ),
          new Paragraph({
            spacing: { before: 160, after: 240 },
            children: [
              new TextRun({
                text:
                  'Demikian Berita Acara penanganan pembinaan siswa ini dibuat dengan sebenarnya untuk digunakan sebagaimana mestinya.',
                size: 20,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    borders: {
                      top: { style: BorderStyle.NONE },
                      bottom: { style: BorderStyle.NONE },
                      left: { style: BorderStyle.NONE },
                      right: { style: BorderStyle.NONE },
                    },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new TextRun({ text: 'Mengetahui,', size: 20 })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 560 },
                        children: [new TextRun({ text: 'Siswa / Orang Tua Wali,', size: 20 })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: caseData.student_name || '.........................',
                            bold: true,
                            underline: {},
                            size: 20,
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    borders: {
                      top: { style: BorderStyle.NONE },
                      bottom: { style: BorderStyle.NONE },
                      left: { style: BorderStyle.NONE },
                      right: { style: BorderStyle.NONE },
                    },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [new TextRun({ text: 'Wonosari, ' + minute.action_date, size: 20 })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { after: 560 },
                        children: [new TextRun({ text: 'Petugas Penangan Pembinaan,', size: 20 })],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: minute.handler_name || 'Petugas Pembinaan',
                            bold: true,
                            underline: {},
                            size: 20,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  return res.send(buffer);
}

function sendBeritaAcaraPdf({ res, filename, settings, minute, caseData }) {
  const schoolName = (settings && settings.school_name ? settings.school_name : 'MAN 1 GUNUNGKIDUL').toUpperCase();
  const schoolAddr =
    settings && settings.school_address
      ? settings.school_address
      : 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813';
  const pairs = buildBeritaAcaraPairs(minute, caseData);

  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  doc.pipe(res);

  const pageWidth = doc.page.width - 96;
  drawPdfKopHeader(doc, settings, 48, pageWidth);

  doc.font('Helvetica-Bold').fontSize(12).text('BERITA ACARA PENANGANAN PEMBINAAN SISWA', { align: 'center', underline: true });
  doc.font('Helvetica').fontSize(10).text('Nomor: ' + minute.document_number, { align: 'center' });
  doc.moveDown(1.1);

  doc.font('Helvetica').fontSize(10).text(
    'Pada hari ini tanggal ' +
      minute.action_date +
      ', telah dilaksanakan proses pembinaan berjenjang peserta didik ' +
      (settings && settings.school_name ? settings.school_name : 'MAN 1 Gunungkidul') +
      ' dengan rincian sebagai berikut:'
  );
  doc.moveDown(0.75);

  pairs.forEach((pair) => {
    if (doc.y > doc.page.height - 96) {
      doc.addPage();
    }
    doc.font('Helvetica-Bold').fontSize(10).text(pair[0] + ': ', { continued: true });
    doc.font('Helvetica').text(String(pair[1] || '-'));
    doc.moveDown(0.32);
  });

  doc.moveDown(0.6);
  doc.font('Helvetica').fontSize(10).text(
    'Demikian Berita Acara penanganan pembinaan siswa ini dibuat dengan sebenarnya untuk digunakan sebagaimana mestinya.'
  );

  if (doc.y > doc.page.height - 140) {
    doc.addPage();
  }
  doc.moveDown(1.8);
  const sigY = doc.y;
  const colW = pageWidth / 2;

  doc.font('Helvetica').fontSize(10).text('Mengetahui,', 48, sigY, { width: colW, align: 'center' });
  doc.text('Siswa / Orang Tua Wali,', 48, sigY + 14, { width: colW, align: 'center' });
  doc.font('Helvetica-Bold').text(caseData.student_name || '-', 48, sigY + 68, { width: colW, align: 'center', underline: true });

  doc.font('Helvetica').fontSize(10).text('Wonosari, ' + minute.action_date, 48 + colW, sigY, { width: colW, align: 'center' });
  doc.text('Petugas Penangan Pembinaan,', 48 + colW, sigY + 14, { width: colW, align: 'center' });
  doc.font('Helvetica-Bold').text(minute.handler_name || '-', 48 + colW, sigY + 68, { width: colW, align: 'center', underline: true });

  doc.end();
}

const COACHING_STAGE_LABELS = {
  GURU_MAPEL: 'Tahap 1 — Guru Mata Pelajaran',
  WALI_KELAS: 'Tahap 2 — Wali Kelas',
  GURU_BK: 'Tahap 3 — Guru BK',
  KEPALA_MADRASAH: 'Tahap 4 — Kepala Madrasah',
  SELESAI: 'Selesai / Tuntas',
};

const COACHING_ESC_LABELS = {
  TIDAK: 'Tetap di Tahap Berjalan',
  WALI_KELAS: 'Dieskalasi ke Tahap 2 (Wali Kelas)',
  GURU_BK: 'Dieskalasi ke Tahap 3 (Guru BK)',
  KEPALA_MADRASAH: 'Dieskalasi ke Tahap 4 (Kepala Madrasah)',
  SELESAI: 'Selesai / Tuntas',
};

function formatStudentHistoryMetaLines(report) {
  const st = report.student || {};
  const cls = report.classInfo || {};
  const semText =
    report.semester === 'GANJIL'
      ? 'Semester Ganjil'
      : report.semester === 'GENAP'
      ? 'Semester Genap'
      : 'Semua Semester';
  const yearText = (report.settings && report.settings.active_academic_year) || '2026/2027';
  return {
    subtitle:
      ((report.settings && report.settings.school_name) || 'MAN 1 Gunungkidul') +
      ' · Tahun Ajaran ' +
      yearText +
      ' · ' +
      semText,
    identityPairs: [
      ['Nama Peserta Didik', st.full_name || '-'],
      ['NIS / NISN', (st.nis || '-') + (st.nisn ? ' / ' + st.nisn : '')],
      ['Kelas / Jenjang', (st.class_name || cls.name || '-') + (cls.grade_level ? ' (Kelas ' + cls.grade_level + ')' : '')],
      ['Jenis Kelamin', st.gender === 'P' ? 'Perempuan' : 'Laki-laki'],
      ['Wali Kelas', cls.homeroom_teacher_name || '-'],
      [
        'Orang Tua / Wali',
        (st.parent_name || '-') + (st.parent_phone ? ' (' + st.parent_phone + ')' : ''),
      ],
      ['Periode Rekap', 'Tahun Ajaran ' + yearText + ' · ' + semText],
    ],
  };
}

async function sendStudentCoachingHistoryWord({ res, filename, settings, report }) {
  const meta = formatStudentHistoryMetaLines(report);
  const sum = report.summary || {};
  const cases = Array.isArray(report.cases) ? report.cases : [];
  const positives = Array.isArray(report.positives) ? report.positives : [];
  const achievements = Array.isArray(report.achievements) ? report.achievements : [];
  const sig = report.dualSignature || {};

  const thinBorder = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  };

  function makeCell(text, opts = {}) {
    return new TableCell({
      borders: opts.noBorder ? NO_BORDERS : thinBorder,
      width: opts.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
      shading: opts.shading ? { fill: opts.shading } : undefined,
      children: [
        new Paragraph({
          alignment: opts.align || AlignmentType.LEFT,
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({
              text: String(text === null || text === undefined ? '-' : text),
              bold: !!opts.bold,
              underline: opts.underline ? {} : undefined,
              size: opts.size || 18,
              color: opts.color || '0F172A',
            }),
          ],
        }),
      ],
    });
  }

  const children = [
    ...buildWordKopParagraphs(settings),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 40 },
      children: [
        new TextRun({
          text: 'REKAPITULASI RIWAYAT PEMBINAAN BERJENJANG PESERTA DIDIK',
          bold: true,
          size: 24,
          underline: {},
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [new TextRun({ text: meta.subtitle, size: 19, color: '475569' })],
    }),
    new Paragraph({
      spacing: { before: 60, after: 80 },
      children: [new TextRun({ text: 'A. IDENTITAS PESERTA DIDIK', bold: true, size: 20 })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: meta.identityPairs.map(
        (pair) =>
          new TableRow({
            children: [
              makeCell(pair[0], { bold: true, widthPct: 30, shading: 'F8FAFC' }),
              makeCell(pair[1], { widthPct: 70 }),
            ],
          })
      ),
    }),
    new Paragraph({
      spacing: { before: 180, after: 80 },
      children: [new TextRun({ text: 'B. RINGKASAN PEMBINAAN BERJENJANG', bold: true, size: 20 })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeCell('Total Kasus Pelanggaran', { bold: true, align: AlignmentType.CENTER, shading: '047857', color: 'FFFFFF' }),
            makeCell('Total Berita Acara', { bold: true, align: AlignmentType.CENTER, shading: '047857', color: 'FFFFFF' }),
            makeCell('Catatan Positif', { bold: true, align: AlignmentType.CENTER, shading: '047857', color: 'FFFFFF' }),
            makeCell('Prestasi Siswa', { bold: true, align: AlignmentType.CENTER, shading: '047857', color: 'FFFFFF' }),
          ],
        }),
        new TableRow({
          children: [
            makeCell(
              `${sum.totalCases || 0} kasus (Ringan: ${sum.severityRingan || 0}, Sedang: ${sum.severitySedang || 0}, Berat: ${sum.severityBerat || 0})`,
              { align: AlignmentType.CENTER }
            ),
            makeCell(
              `${sum.totalMinutes || 0} BA (Mapel: ${sum.stageMapelMinutes || 0}, Wali: ${sum.stageWaliMinutes || 0}, BK: ${sum.stageBkMinutes || 0}, Kepmad: ${sum.stageKepmadMinutes || 0})`,
              { align: AlignmentType.CENTER }
            ),
            makeCell(`${sum.totalPositives || 0} catatan`, { align: AlignmentType.CENTER }),
            makeCell(`${sum.totalAchievements || 0} prestasi`, { align: AlignmentType.CENTER }),
          ],
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 200, after: 80 },
      children: [new TextRun({ text: 'C. RIWAYAT KASUS PELANGGARAN & PENANGANAN BERJENJANG', bold: true, size: 20 })],
    }),
  ];

  if (cases.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: 'Tidak terdapat catatan kasus pelanggaran pada periode rekap ini.',
            italics: true,
            size: 19,
            color: '475569',
          }),
        ],
      })
    );
  } else {
    cases.forEach((c, idx) => {
      const decText =
        c.final_decision && c.final_decision !== 'BELUM_ADA'
          ? DECISION_LABELS[c.final_decision] || c.final_decision
          : '-';
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 40 },
          children: [
            new TextRun({
              text: `${idx + 1}. [${c.occurred_on || '-'}] Pelanggaran ${c.severity || '-'} — ${c.manual_criteria || '-'}`,
              bold: true,
              size: 19,
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text:
                `Tahap Saat Ini: ${COACHING_STAGE_LABELS[c.current_stage] || c.current_stage} | ` +
                `Eskalasi (M/W/BK): ${c.mapel_count || 0}/3 · ${c.walikelas_count || 0}/3 · ${c.bk_count || 0}/3 | ` +
                `Keputusan Akhir: ${decText}` +
                (c.description ? `\nKronologi: ${c.description}` : ''),
              size: 18,
              color: '334155',
            }),
          ],
        })
      );

      const mins = Array.isArray(c.minutes) ? c.minutes : [];
      if (mins.length > 0) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  makeCell('No. BA & Tanggal', { bold: true, shading: 'F1F5F9', widthPct: 18, size: 17 }),
                  makeCell('Tahap & Petugas', { bold: true, shading: 'F1F5F9', widthPct: 22, size: 17 }),
                  makeCell('Uraian Pembinaan & Tindak Lanjut', { bold: true, shading: 'F1F5F9', widthPct: 40, size: 17 }),
                  makeCell('Status / Eskalasi', { bold: true, shading: 'F1F5F9', widthPct: 20, size: 17 }),
                ],
              }),
              ...mins.map(
                (m) =>
                  new TableRow({
                    children: [
                      makeCell(`${m.document_number || '-'}\n${m.action_date || '-'}`, { size: 17 }),
                      makeCell(
                        `${COACHING_STAGE_LABELS[m.stage] || m.stage} (Ke-${m.handling_sequence || 1})\nPetugas: ${m.handler_name || '-'}\nOrtu: ${m.parent_present ? 'Hadir' : 'Tidak Hadir'}`,
                        { size: 17 }
                      ),
                      makeCell(
                        `${m.summary || '-'}` +
                          (m.follow_up_plan ? `\nTindak Lanjut: ${m.follow_up_plan}` : '') +
                          (m.student_commitment ? `\nKomitmen Siswa: ${m.student_commitment}` : ''),
                        { size: 17 }
                      ),
                      makeCell(COACHING_ESC_LABELS[m.escalated_to] || m.escalated_to || '-', { size: 17 }),
                    ],
                  })
              ),
            ],
          })
        );
      } else {
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: '   (Belum ada Berita Acara penanganan tercatat untuk kasus ini.)',
                italics: true,
                size: 17,
                color: '64748B',
              }),
            ],
          })
        );
      }
    });
  }

  children.push(
    new Paragraph({
      spacing: { before: 200, after: 80 },
      children: [new TextRun({ text: 'D. RIWAYAT CATATAN PERILAKU POSITIF', bold: true, size: 20 })],
    })
  );

  if (positives.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: 'Belum ada catatan perilaku positif pada periode rekap ini.',
            italics: true,
            size: 18,
            color: '475569',
          }),
        ],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeCell('No', { bold: true, shading: 'F1F5F9', widthPct: 7, align: AlignmentType.CENTER }),
              makeCell('Tanggal', { bold: true, shading: 'F1F5F9', widthPct: 16 }),
              makeCell('Aspek', { bold: true, shading: 'F1F5F9', widthPct: 17 }),
              makeCell('Kriteria & Uraian', { bold: true, shading: 'F1F5F9', widthPct: 40 }),
              makeCell('Pencatat', { bold: true, shading: 'F1F5F9', widthPct: 20 }),
            ],
          }),
          ...positives.map(
            (p, idx) =>
              new TableRow({
                children: [
                  makeCell(idx + 1, { align: AlignmentType.CENTER }),
                  makeCell(p.recorded_on || '-'),
                  makeCell(p.aspect || '-'),
                  makeCell((p.manual_criteria || '-') + (p.description ? ' — ' + p.description : '')),
                  makeCell(p.recorder_name || '-'),
                ],
              })
          ),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { before: 200, after: 80 },
      children: [new TextRun({ text: 'E. RIWAYAT PRESTASI PESERTA DIDIK', bold: true, size: 20 })],
    })
  );

  if (achievements.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: 'Belum ada catatan prestasi siswa pada periode rekap ini.',
            italics: true,
            size: 18,
            color: '475569',
          }),
        ],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              makeCell('No', { bold: true, shading: 'F1F5F9', widthPct: 7, align: AlignmentType.CENTER }),
              makeCell('Tanggal', { bold: true, shading: 'F1F5F9', widthPct: 16 }),
              makeCell('Tingkat', { bold: true, shading: 'F1F5F9', widthPct: 17 }),
              makeCell('Kejuaraan & Capaian', { bold: true, shading: 'F1F5F9', widthPct: 40 }),
              makeCell('Wali Kelas', { bold: true, shading: 'F1F5F9', widthPct: 20 }),
            ],
          }),
          ...achievements.map(
            (a, idx) =>
              new TableRow({
                children: [
                  makeCell(idx + 1, { align: AlignmentType.CENTER }),
                  makeCell(a.achieved_on || '-'),
                  makeCell(a.level || '-'),
                  makeCell(
                    (a.title || '-') +
                      ' — ' +
                      (a.rank_result || '-') +
                      (a.organizer ? ' (' + a.organizer + ')' : '')
                  ),
                  makeCell(a.recorder_name || '-'),
                ],
              })
          ),
        ],
      })
    );
  }

  children.push(
    new Paragraph({ spacing: { before: 240, after: 60 }, children: [] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: sig.leftTop || 'Mengetahui,', size: 19 })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 560 },
                  children: [new TextRun({ text: sig.leftTitle || 'Kepala Madrasah', size: 19 })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: sig.leftName || '.........................',
                      bold: true,
                      underline: {},
                      size: 19,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: sig.leftNip || '', size: 18 })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: sig.rightTop || 'Wonosari, ' + new Date().toISOString().slice(0, 10), size: 19 })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 560 },
                  children: [new TextRun({ text: sig.rightTitle || 'Petugas Pembinaan', size: 19 })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: sig.rightName || '.........................',
                      bold: true,
                      underline: {},
                      size: 19,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: sig.rightNip || '', size: 18 })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  const doc = new Document({ sections: [{ children }] });
  const buffer = await Packer.toBuffer(doc);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  return res.send(buffer);
}

function sendStudentCoachingHistoryPdf({ res, filename, settings, report }) {
  const meta = formatStudentHistoryMetaLines(report);
  const sum = report.summary || {};
  const cases = Array.isArray(report.cases) ? report.cases : [];
  const positives = Array.isArray(report.positives) ? report.positives : [];
  const achievements = Array.isArray(report.achievements) ? report.achievements : [];
  const sig = report.dualSignature || {};

  const doc = new PDFDocument({ size: 'A4', margin: 42 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
  doc.pipe(res);

  const margin = 42;
  const pageWidth = doc.page.width - margin * 2;
  const ensureSpace = (needed) => {
    if (doc.y + needed > doc.page.height - 54) {
      doc.addPage();
      doc.x = margin;
    }
  };

  drawPdfKopHeader(doc, settings, margin, pageWidth);

  doc
    .font('Helvetica-Bold')
    .fontSize(11.5)
    .text('REKAPITULASI RIWAYAT PEMBINAAN BERJENJANG PESERTA DIDIK', margin, doc.y, {
      width: pageWidth,
      align: 'center',
      underline: true,
    });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#475569')
    .text(meta.subtitle, margin, doc.y + 3, { width: pageWidth, align: 'center' });
  doc.fillColor('#0F172A').moveDown(0.9);

  // A. Identitas
  doc.font('Helvetica-Bold').fontSize(10).text('A. IDENTITAS PESERTA DIDIK', margin);
  doc.moveDown(0.3);
  meta.identityPairs.forEach((pair) => {
    ensureSpace(16);
    const y = doc.y;
    doc.font('Helvetica-Bold').fontSize(9).text(pair[0], margin, y, { width: 135 });
    doc.font('Helvetica').fontSize(9).text(': ' + String(pair[1] || '-'), margin + 138, y, {
      width: pageWidth - 138,
    });
    doc.y = Math.max(doc.y, y + 13);
  });

  // B. Ringkasan
  doc.moveDown(0.7);
  ensureSpace(50);
  doc.font('Helvetica-Bold').fontSize(10).text('B. RINGKASAN PEMBINAAN BERJENJANG', margin);
  doc.moveDown(0.3);
  doc
    .font('Helvetica')
    .fontSize(9)
    .text(
      `• Kasus Pelanggaran: ${sum.totalCases || 0} kasus (Ringan: ${sum.severityRingan || 0}, Sedang: ${sum.severitySedang || 0}, Berat: ${sum.severityBerat || 0} | Aktif: ${sum.activeCases || 0}, Tuntas: ${sum.resolvedCases || 0})`,
      margin,
      doc.y,
      { width: pageWidth }
    );
  doc.text(
    `• Berita Acara Penanganan: ${sum.totalMinutes || 0} dokumen (Guru Mapel: ${sum.stageMapelMinutes || 0}, Wali Kelas: ${sum.stageWaliMinutes || 0}, Guru BK: ${sum.stageBkMinutes || 0}, Kepala Madrasah: ${sum.stageKepmadMinutes || 0})`,
    margin,
    doc.y + 2,
    { width: pageWidth }
  );
  doc.text(
    `• Catatan Perilaku Positif: ${sum.totalPositives || 0} catatan   |   Prestasi Siswa: ${sum.totalAchievements || 0} prestasi`,
    margin,
    doc.y + 2,
    { width: pageWidth }
  );

  // C. Kasus & Kronologi
  doc.moveDown(0.8);
  ensureSpace(36);
  doc.font('Helvetica-Bold').fontSize(10).text('C. RIWAYAT KASUS PELANGGARAN & PENANGANAN BERJENJANG', margin);
  doc.moveDown(0.35);

  if (cases.length === 0) {
    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor('#475569')
      .text('Tidak terdapat catatan kasus pelanggaran pada periode rekap ini.', margin);
    doc.fillColor('#0F172A');
  } else {
    cases.forEach((c, idx) => {
      ensureSpace(54);
      const decText =
        c.final_decision && c.final_decision !== 'BELUM_ADA'
          ? DECISION_LABELS[c.final_decision] || c.final_decision
          : '-';
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(
          `${idx + 1}. [${c.occurred_on || '-'}] Pelanggaran ${c.severity || '-'} — ${c.manual_criteria || '-'}`,
          margin,
          doc.y,
          { width: pageWidth }
        );
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#334155')
        .text(
          `Tahap Saat Ini: ${COACHING_STAGE_LABELS[c.current_stage] || c.current_stage} | Eskalasi (M/W/BK): ${c.mapel_count || 0}/3 · ${c.walikelas_count || 0}/3 · ${c.bk_count || 0}/3 | Keputusan: ${decText}`,
          margin + 10,
          doc.y + 2,
          { width: pageWidth - 10 }
        );
      if (c.description) {
        doc.text(`Kronologi: ${c.description}`, margin + 10, doc.y + 1, { width: pageWidth - 10 });
      }
      doc.fillColor('#0F172A');

      const mins = Array.isArray(c.minutes) ? c.minutes : [];
      if (mins.length > 0) {
        mins.forEach((m) => {
          ensureSpace(44);
          doc
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .text(
              `   • ${m.document_number || '-'} (${m.action_date || '-'}) — ${COACHING_STAGE_LABELS[m.stage] || m.stage} Ke-${m.handling_sequence || 1} · Petugas: ${m.handler_name || '-'}`,
              margin + 6,
              doc.y + 3,
              { width: pageWidth - 6 }
            );
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .text(
              `     Uraian: ${m.summary || '-'}` +
                (m.follow_up_plan ? ` | Tindak Lanjut: ${m.follow_up_plan}` : '') +
                (m.student_commitment ? ` | Komitmen: ${m.student_commitment}` : '') +
                ` | Orang Tua: ${m.parent_present ? 'Hadir' : 'Tidak Hadir'}` +
                ` | Status: ${COACHING_ESC_LABELS[m.escalated_to] || m.escalated_to || '-'}`,
              margin + 6,
              doc.y + 1,
              { width: pageWidth - 6 }
            );
        });
      } else {
        doc
          .font('Helvetica-Oblique')
          .fontSize(8.5)
          .fillColor('#64748B')
          .text('   (Belum ada Berita Acara penanganan tercatat untuk kasus ini.)', margin + 10, doc.y + 2);
        doc.fillColor('#0F172A');
      }
      doc.moveDown(0.5);
    });
  }

  // D. Catatan Positif
  doc.moveDown(0.5);
  ensureSpace(36);
  doc.font('Helvetica-Bold').fontSize(10).text('D. RIWAYAT CATATAN PERILAKU POSITIF', margin);
  doc.moveDown(0.3);
  if (positives.length === 0) {
    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor('#475569')
      .text('Belum ada catatan perilaku positif pada periode rekap ini.', margin);
    doc.fillColor('#0F172A');
  } else {
    positives.forEach((p, idx) => {
      ensureSpace(22);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `${idx + 1}. [${p.recorded_on || '-'}] ${p.aspect || '-'} — ${p.manual_criteria || '-'}${p.description ? ' (' + p.description + ')' : ''} · Pencatat: ${p.recorder_name || '-'}`,
          margin,
          doc.y + 2,
          { width: pageWidth }
        );
    });
  }

  // E. Prestasi
  doc.moveDown(0.7);
  ensureSpace(36);
  doc.font('Helvetica-Bold').fontSize(10).text('E. RIWAYAT PRESTASI PESERTA DIDIK', margin);
  doc.moveDown(0.3);
  if (achievements.length === 0) {
    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor('#475569')
      .text('Belum ada catatan prestasi siswa pada periode rekap ini.', margin);
    doc.fillColor('#0F172A');
  } else {
    achievements.forEach((a, idx) => {
      ensureSpace(22);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `${idx + 1}. [${a.achieved_on || '-'}] Tingkat ${a.level || '-'} — ${a.title || '-'} (${a.rank_result || '-'})${a.organizer ? ' · ' + a.organizer : ''} · Wali Kelas: ${a.recorder_name || '-'}`,
          margin,
          doc.y + 2,
          { width: pageWidth }
        );
    });
  }

  // Blok Tanda Tangan
  ensureSpace(115);
  doc.moveDown(1.4);
  const sigY = doc.y;
  const colW = pageWidth / 2;

  doc.font('Helvetica').fontSize(9.5).text(sig.leftTop || 'Mengetahui,', margin, sigY, { width: colW, align: 'center' });
  doc.text(sig.leftTitle || 'Kepala Madrasah', margin, sigY + 13, { width: colW, align: 'center' });
  doc
    .font('Helvetica-Bold')
    .text(sig.leftName || '.........................', margin, sigY + 62, { width: colW, align: 'center', underline: true });
  if (sig.leftNip) {
    doc.font('Helvetica').fontSize(8.5).text(sig.leftNip, margin, sigY + 75, { width: colW, align: 'center' });
  }

  doc
    .font('Helvetica')
    .fontSize(9.5)
    .text(sig.rightTop || 'Wonosari, ' + new Date().toISOString().slice(0, 10), margin + colW, sigY, {
      width: colW,
      align: 'center',
    });
  doc.text(sig.rightTitle || 'Petugas Pembinaan', margin + colW, sigY + 13, { width: colW, align: 'center' });
  doc
    .font('Helvetica-Bold')
    .text(sig.rightName || '.........................', margin + colW, sigY + 62, {
      width: colW,
      align: 'center',
      underline: true,
    });
  if (sig.rightNip) {
    doc.font('Helvetica').fontSize(8.5).text(sig.rightNip, margin + colW, sigY + 75, { width: colW, align: 'center' });
  }

  doc.end();
}

module.exports = {
  sendExcelWorkbook,
  sendWordDocument,
  sendPdfDocument,
  sendBeritaAcaraWord,
  sendBeritaAcaraPdf,
  sendStudentCoachingHistoryWord,
  sendStudentCoachingHistoryPdf,
};
