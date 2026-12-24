// What every email looks like around its own words.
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
const heading = { color: '#1a1a1a', textAlign: 'center' as const };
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
const note = { fontSize: '14px', color: '#999' };
const rule = { borderColor: '#eee' };
const footer = { fontSize: '12px', color: '#999', textAlign: 'center' as const };

export function EmailLayout({
  preview,
  title,
  children,
}: {
  /** What an inbox shows next to the subject. */
  preview: string;
  title: string;
  children: ReactNode;
}): ReactElement {
  return (
    <Html lang="en">
      <Head />
      <Body style={page}>
        <Preview>{preview}</Preview>
        <Container style={container}>
          <Heading style={heading}>{title}</Heading>
          {children}
          <Hr style={rule} />
          <Text style={footer}>Calculoides - Shared budget tracking for groups</Text>
        </Container>
      </Body>
    </Html>
  );
}

export function EmailText({ children }: { children: ReactNode }): ReactElement {
  return <Text style={text}>{children}</Text>;
}

/** The link the email exists for. */
export function EmailAction({ href, children }: { href: string; children: string }): ReactElement {
  return (
    <div style={action}>
      <Button href={href} style={button}>
        {children}
      </Button>
    </div>
  );
}

/** The aside under it. */
export function EmailNote({ children }: { children: ReactNode }): ReactElement {
  return <Text style={note}>{children}</Text>;
}
