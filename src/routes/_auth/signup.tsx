import { createFileRoute } from '@tanstack/react-router';
import { SignupForm } from '../../screens/auth/signup-form.tsx';

export const Route = createFileRoute('/_auth/signup')({ component: SignupForm });
