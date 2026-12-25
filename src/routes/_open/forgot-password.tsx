import { createFileRoute } from '@tanstack/react-router';
import { ForgotPasswordForm } from '../../screens/auth/forgot-password-form.tsx';

export const Route = createFileRoute('/_open/forgot-password')({ component: ForgotPasswordForm });
