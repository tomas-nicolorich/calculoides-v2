import { createFileRoute } from '@tanstack/react-router';
import { LoginForm } from '../../screens/auth/login-form.tsx';

export const Route = createFileRoute('/_auth/login')({ component: LoginForm });
