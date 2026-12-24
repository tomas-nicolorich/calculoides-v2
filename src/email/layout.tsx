// What every email looks like: a heading, one paragraph, one button and a note.
import type { ReactElement, ReactNode } from 'react';
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Text } from 'react-email';

const page = { fontFamily: 'sans-serif' };
const container = {
  maxWidth: '600px',
  margin: '0 auto',
  padding: '20px',
  border: '1px solid #eee',
  borderRadius: '10px',
};
const headingStyle = { color: '#1a1a1a', textAlign: 'center' as const };
const text = { fontSize: '16px', color: '#4a4a4a', lineHeight: '1.5' };
const action = { textAlign: 'center' as const, margin: '40px 0' };
const button = {
  background: '#000',
  color: '#fff',
  padding: '14px 28px',
  borderRadius: '6px',
  fontWeight: 'bold' as const,
  fontSize: '16px',
};
const noteStyle = { fontSize: '14px', color: '#999' };
const rule = { borderColor: '#eee' };
const footer = { fontSize: '12px', color: '#999', textAlign: 'center' as const };

export function ActionEmail({
  preview,
  heading,
  link,
  label,
  note,
  children,
}: {
  /** What the inbox shows next to the subject. */
  preview: string;
  heading: string;
  link: string;
  /** What the button says. */
  label: string;
  /** The small print under the button, such as for someone who didn't expect the email. */
  note: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <Html lang="en">
      <Head />
      <Body style={page}>
        <Preview>{preview}</Preview>
        <Container style={container}>
          <Heading style={headingStyle}>{heading}</Heading>
          <Text style={text}>{children}</Text>
          <div style={action}>
            <Button href={link} style={button}>
              {label}
            </Button>
          </div>
          <Text style={noteStyle}>{note}</Text>
          <Hr style={rule} />
          <Text style={footer}>Calculoides - Shared budget tracking for groups</Text>
        </Container>
      </Body>
    </Html>
  );
}
