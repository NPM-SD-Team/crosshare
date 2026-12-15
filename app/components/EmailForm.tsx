import { sendSignInLinkToEmail } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { getAuth } from '../lib/firebaseWrapper.js';
import { withBasePath } from '../lib/basePath.js';

import { SyntheticEvent, useState } from 'react';

// our local sided reference for our email. Held so we can access it later.
const emailStorageKey = 'emailForSignIn';
type EmailLinkFlow = 'sign-in' | 'link';

interface EmailFormProps {
  flow: EmailLinkFlow;
  user?: User;
  text?: string;
}

export function EmailSignInForm({ text }: { text?: string }) {
  console.log('Email Flow (account page): sign-in');
  return <EmailForm flow="sign-in" text={text ?? 'Sign in with email'} />;
}

export function EmailLinkForm({ user, text }: { user: User; text?: string }) {
  console.log('Email Flow (account page): link');
  return <EmailForm flow="link" user={user} text={text ?? 'Link email'} />;
}

function EmailForm({ flow, user, text }: EmailFormProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      setSubmitting(true);
      if (
        flow === 'link' &&
        (!user?.isAnonymous || getAuth().currentUser?.uid !== user?.uid)
      ) {
        setStatus(
          'Your guest session has expired. Please sign in again to link your email.'
        );
        return;
      }

      await sendEmail(email, flow);
      setStatus('Email link sent! Please check your email to continue.');
    } catch (error) {
      console.error('Error sending email link:', error);
      setStatus('Failed to send email link. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Email:
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>
      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Sending...' : text}
      </button>
      <p role="status">{status}</p>
    </form>
  );
}

async function sendEmail(email: string, flow: EmailLinkFlow) {
  const auth = getAuth();
  const callbackURL = new URL(
    withBasePath('/auth/email-link'),
    window.location.origin
  );

  callbackURL.searchParams.set('flow', flow);
  const normalizedEmail = email.trim();
  //callbackURL.searchParams.set('email', normalizedEmail);

  const actionCodeSettings = {
    url: callbackURL.toString(),
    handleCodeInApp: true,
  };

  await sendSignInLinkToEmail(auth, normalizedEmail, actionCodeSettings);
  console.info('Email sign in link request accepted');

  try {
    window.localStorage.setItem(emailStorageKey, normalizedEmail);
  } catch (error) {
    console.warn(
      'Could not save the email address for link completion:',
      error
    );
  }
}
