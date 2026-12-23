import type { ReactElement } from 'react';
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

function ConfirmEmail({ link }: { link: string }): ReactElement {
  return (
    <Html lang="en">
      <Head />
      <Body style={page}>
        <Preview>Confirm your email to finish creating your account.</Preview>
        <Container style={container}>
          <Heading style={heading}>Confirm your email</Heading>
          <Text style={text}>
            Open this link to finish creating your Calculoides account. It works for 24 hours.
          </Text>
          <div style={action}>
            <Button href={link} style={button}>
              Confirm email
            </Button>
          </div>
          <Text style={note}>If you didn&apos;t sign up, you can safely ignore this email.</Text>
          <Hr style={rule} />
          <Text style={footer}>Calculoides - Shared budget tracking for groups</Text>
        </Container>
      </Body>
    </Html>
  );
}

// What the local preview shows.
ConfirmEmail.PreviewProps = {
  link: 'http://localhost:3000/api/auth/verify-email?token=example&callbackURL=%2Fgroups',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default ConfirmEmail;
