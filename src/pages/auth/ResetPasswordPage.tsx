import { useState } from 'react';
import { useNavigate } from 'react-router';

import { useForm } from 'react-hook-form';

import { Alert, Button } from '@components/ui';

import { FormContainer, FormInput } from '@components/forms';
import { Conditional } from '@components/utils';

import { KitLink } from '@contexts';
import { useAppTranslation, useAuth } from '@hooks/shared';

import { authApi } from '@api/handlers/auth';
import { FULL_ROUTES_PATH } from '@routes';

type ResetForm = { password: string };

const MIN_PASSWORD = 8;

/** Where the link in the reset email leads. Supabase reads the session from the address, and the new password uses it. */
function ResetPasswordPage() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const { t } = useAppTranslation('auth');

  const form = useForm<ResetForm>({ defaultValues: { password: '' } });

  const [failed, setFailed] = useState(false);

  const handleSubmit = async ({ password }: ResetForm) => {
    setFailed(false);
    try {
      await signIn(await authApi.setPassword(password));
      await navigate(FULL_ROUTES_PATH.HOME.DASHBOARD, { replace: true });
    } catch {
      setFailed(true);
    }
  };

  return (
    <main data-club="neutral" className="bg-canvas text-fg flex min-h-dvh items-center justify-center p-6">
      <section aria-labelledby="reset-title" className="flex w-full max-w-sm flex-col gap-6">
        <h1 id="reset-title" className="type-display-lg text-center">
          {t('reset.title')}
        </h1>
        <Conditional.If condition={failed}>
          <Alert tone="danger">
            <Alert.Description>{t('reset.failed')}</Alert.Description>
          </Alert>
        </Conditional.If>
        <FormContainer formContext={form} noValidate className="flex flex-col gap-4" onSuccess={handleSubmit}>
          <FormInput<ResetForm>
            name="password"
            label={t('reset.password')}
            placeholder={t('signup.passwordHint')}
            type="password"
            autoComplete="new-password"
            dir="ltr"
            required
            rules={{ minLength: { value: MIN_PASSWORD, message: t('signup.passwordShort') }, required: t('signup.passwordShort') }}
          />
          <Button type="submit" tone="accent" size="lg" loading={form.formState.isSubmitting}>
            {t('reset.submit')}
          </Button>
        </FormContainer>
        <KitLink
          href={FULL_ROUTES_PATH.AUTH.FORGOT_PASSWORD}
          className="focus-ring type-sm text-fg-muted self-center rounded-sm underline underline-offset-4"
        >
          {t('reset.again')}
        </KitLink>
      </section>
    </main>
  );
}

export default ResetPasswordPage;
