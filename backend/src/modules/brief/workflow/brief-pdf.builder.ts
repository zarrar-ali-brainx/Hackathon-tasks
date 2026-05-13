import PDFDocument = require('pdfkit');
import type { JiraNode, ParsedRequirements } from '../session/brief-session.types';

type PdfDoc = PDFKit.PDFDocument;

function contentWidth(doc: PdfDoc): number {
  return doc.page.width - doc.page.margins.left - doc.page.margins.right;
}

function writeParsedSummary(doc: PdfDoc, parsed: ParsedRequirements): void {
  doc.fontSize(14).fillColor('#111827').text('Requirements summary', { underline: true });
  doc.moveDown(0.5);
  doc.fontSize(10).fillColor('#374151');

  const section = (title: string, items: string[]) => {
    doc.fillColor('#111827').fontSize(11).text(title);
    doc.moveDown(0.25);
    doc.fontSize(10).fillColor('#374151');
    if (!items.length) {
      doc.text('(none)', { width: contentWidth(doc) });
    } else {
      for (const line of items) {
        doc.text(`• ${line}`, { indent: 8, width: contentWidth(doc) - 8 });
      }
    }
    doc.moveDown(0.75);
  };

  section('Features', parsed.features);
  section('Actors', parsed.actors);
  section('Goals', parsed.goals);
  section('Constraints', parsed.constraints);
  section('Missing information', parsed.missing_information);
}

function writeJiraNode(doc: PdfDoc, node: JiraNode, depth: number): void {
  const baseIndent = doc.page.margins.left + 12 + Math.min(depth, 6) * 12;
  const label = node.type.toUpperCase();
  const title = node.key ? `${node.key} — ${node.title}` : node.title;
  const titleSize = Math.max(9, 11 - Math.min(depth, 2));

  doc
    .fontSize(titleSize)
    .fillColor('#111827')
    .text(`[${label}] ${title}`, {
      indent: baseIndent - doc.page.margins.left,
      width: contentWidth(doc) - (baseIndent - doc.page.margins.left),
    });

  if (node.description?.trim()) {
    doc
      .fontSize(9)
      .fillColor('#4b5563')
      .text(node.description.trim(), {
        indent: baseIndent - doc.page.margins.left + 8,
        width: contentWidth(doc) - (baseIndent - doc.page.margins.left + 8),
      });
  }
  doc.moveDown(0.35);

  if (node.children?.length) {
    for (const c of node.children) {
      writeJiraNode(doc, c, depth + 1);
    }
  }
}

export function buildBriefPdfBuffer(params: {
  jira: JiraNode;
  parsed: ParsedRequirements | null;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: 48,
      size: 'LETTER',
      info: { Title: 'Client brief — Jira-style breakdown' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      if (params.parsed) {
        writeParsedSummary(doc, params.parsed);
        doc.moveDown(0.5);
      }
      doc.fontSize(14).fillColor('#111827').text('Jira-style breakdown', {
        underline: true,
        width: contentWidth(doc),
      });
      doc.moveDown(0.5);
      writeJiraNode(doc, params.jira, 0);
      doc.end();
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}
