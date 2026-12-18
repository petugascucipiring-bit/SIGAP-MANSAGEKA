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

module.exports = {
  sendExcelWorkbook,
  sendWordDocument,
  sendPdfDocument,
  sendBeritaAcaraWord,
  sendBeritaAcaraPdf,
};
