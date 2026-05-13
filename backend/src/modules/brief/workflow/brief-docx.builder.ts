import { Document, Packer, Paragraph, TextRun } from 'docx';
import type { JiraNode, ParsedRequirements } from '../session/brief-session.types';

function flattenJiraParagraphs(node: JiraNode, depth: number): Paragraph[] {
  const indent = Math.min(depth, 8) * 200;
  const label = node.type.toUpperCase();
  const title = node.key ? `${node.key} — ${node.title}` : node.title;
  const out: Paragraph[] = [
    new Paragraph({
      spacing: { before: depth === 0 ? 240 : 120 },
      indent: { left: indent },
      children: [
        new TextRun({ text: `[${label}] `, bold: true }),
        new TextRun(title),
      ],
    }),
  ];
  if (node.description?.trim()) {
    out.push(
      new Paragraph({
        indent: { left: indent + 200 },
        children: [new TextRun(node.description.trim())],
      }),
    );
  }
  if (node.children?.length) {
    for (const c of node.children) {
      out.push(...flattenJiraParagraphs(c, depth + 1));
    }
  }
  return out;
}

function summaryParagraphs(parsed: ParsedRequirements): Paragraph[] {
  const sec = (title: string, items: string[]) => {
    const out: Paragraph[] = [
      new Paragraph({
        children: [new TextRun({ text: title, bold: true })],
        spacing: { before: 200 },
      }),
    ];
    if (items.length === 0) {
      out.push(new Paragraph({ children: [new TextRun('(none)')] }));
    } else {
      for (const line of items) {
        out.push(
          new Paragraph({
            children: [new TextRun(`• ${line}`)],
          }),
        );
      }
    }
    return out;
  };
  return [
    new Paragraph({
      children: [new TextRun({ text: 'Requirements summary', bold: true })],
      spacing: { after: 120 },
    }),
    ...sec('Features', parsed.features),
    ...sec('Actors', parsed.actors),
    ...sec('Goals', parsed.goals),
    ...sec('Constraints', parsed.constraints),
    ...sec('Missing information', parsed.missing_information),
  ];
}

export async function buildBriefDocxBuffer(params: {
  jira: JiraNode;
  parsed: ParsedRequirements | null;
}): Promise<Buffer> {
  const children: Paragraph[] = [];
  if (params.parsed) {
    children.push(...summaryParagraphs(params.parsed));
  }
  children.push(
    new Paragraph({
      children: [new TextRun({ text: 'Jira-style breakdown', bold: true })],
      spacing: { before: 360, after: 120 },
    }),
  );
  children.push(...flattenJiraParagraphs(params.jira, 0));

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });
  return await Packer.toBuffer(doc);
}
