'use client';

import { useState } from 'react';

import { useForm } from 'react-hook-form';
import { useLocation } from 'react-router';

import { Alert, Button } from '@components/ui';

import { FormContainer, FormInput } from '@components/forms';
import { Conditional } from '@components/utils';

import { KitLink } from '@contexts';
import { useAppTranslation, useAuth } from '@hooks/shared';

import { authApi } from '@api/handlers/auth';
import { FULL_ROUTES_PATH } from '@routes';

import { emailRules, requiredRules } from './fields';

type LoginForm = { email: string; password: string };

/** Sign in. On success the session starts and AuthLayout sends the person on to ?next= (or the dashboard). */
function LoginPage() {
  const { signIn } = useAuth();
  const { t } = useAppTranslation('auth');
  // Carries ?next= along, so an invite survives switching between signing in and signing up.
  const { search } = useLocation();

  const form = useForm<LoginForm>({ defaultValues: { email: '', password: '' } });

  const [failure, setFailure] = useState<string | null>(null);

  const handleSubmit = async (values: LoginForm) => {
    setFailure(null);
    try {
      signIn(await authApi.signIn({ email: values.email.trim(), password: values.password }));
    } catch (error) {
      // A wrong password (401) reads as such; anything else is a connection or server problem.
      const status = (error as { status?: number } | null)?.status;
      setFailure(status === 401 ? t('login.invalid') : t('login.failed'));
    }
  };

  return (
    <section aria-labelledby="login-title" className="flex w-full max-w-sm flex-col gap-6">
      <header className="flex flex-col gap-2 text-center">
        <h1 id="login-title" className="type-display-lg text-fg">
          {t('login.title')}
        </h1>
        <p className="type-sm text-fg-muted">{t('login.subtitle')}</p>
      </header>

      <Conditional.If condition={!!failure}>
        <Alert tone="danger">
          <Alert.Description>{failure}</Alert.Description>
        </Alert>
      </Conditional.If>

      <FormContainer formContext={form} noValidate className="flex flex-col gap-4" onSuccess={handleSubmit}>
        <FormInput<LoginForm>
          name="email"
          label={t('login.email')}
          type="email"
          autoComplete="email"
          dir="ltr"
          required
          rules={emailRules(t('login.emailInvalid'))}
        />
        <FormInput<LoginForm>
          name="password"
          label={t('login.password')}
          type="password"
          autoComplete="current-password"
          dir="ltr"
          required
          rules={requiredRules(t('login.passwordRequired'))}
        />

        <KitLink
          href={FULL_ROUTES_PATH.AUTH.FORGOT_PASSWORD}
          className="text-fg-muted hover:text-fg focus-ring self-end rounded-sm text-sm underline-offset-4 hover:underline"
        >
          {t('login.forgot')}
        </KitLink>

        <Button type="submit" tone="accent" size="lg" loading={form.formState.isSubmitting}>
          {t('login.submit')}
        </Button>
      </FormContainer>

      <p className="type-sm text-fg-muted text-center">
        {t('login.noAccount')}{' '}
        <KitLink
          href={`${FULL_ROUTES_PATH.AUTH.SIGN_UP}${search}`}
          className="focus-ring text-fg rounded-sm font-semibold underline underline-offset-4"
        >
          {t('login.signUp')}
        </KitLink>
        {' · '}
        <KitLink href={FULL_ROUTES_PATH.GUEST.INDEX} className="focus-ring text-fg rounded-sm font-semibold underline underline-offset-4">
          {t('login.guest')}
        </KitLink>
      </p>
    </section>
  );
}

export default LoginPage;
