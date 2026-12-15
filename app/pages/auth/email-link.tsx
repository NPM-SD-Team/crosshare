import {
  EmailAuthProvider,
  isSignInWithEmailLink,
  linkWithCredential,
  signInWithCredential,
  signInWithEmailLink,
} from 'firebase/auth';
import { query, where } from 'firebase/firestore';
import { useRouter } from 'next/router';
import { useContext, useEffect, useState } from 'react';
import type { SyntheticEvent } from 'react';
import { AuthContext } from '../../components/AuthContext.js';
import ParentWebsiteHeader from '../../components/ParentWebsiteHeader.js';
import { DefaultTopBar } from '../../components/TopBar.js';
import { copyPlaysIfDestinationMissing } from '../../lib/anonymousPlayMigration.js';
import { getValidatedAndDelete } from '../../lib/dbUtils.js';
import { LegacyPlayV } from '../../lib/dbtypes.js';
import { getAuth, getCollection } from '../../lib/firebaseWrapper.js';

const emailStorageKey = 'emailForSignIn';
type EmailLinkFlow = 'sign-in' | 'link';

export default function EmailLinkCallbackPage() {
  const { user, loading } = useContext(AuthContext);
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [flow, setFlow] = useState<EmailLinkFlow>();
  const [linkUrl, setLinkUrl] = useState('');
  const [status, setStatus] = useState('Checking your email link...');
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [emailSaved, setEmailSaved] = useState(false);

  /**
   * This effect runs on start. It checks the URL for a valid email link
   * and retrieves the flow from the query parameters. It also attempts
   * to retrieve the email from local storage.
   */
  useEffect(() => {
    const url = window.location.href;
    setLinkUrl(url);

    // Check if the URL is a valid sign-in with email link
    if (!isSignInWithEmailLink(getAuth(), url)) {
      setStatus('This email link is invalid or expired.');
      return;
    }

    // Determine the flow from the URL query parameters
    const requestedFlow = new URL(url).searchParams.get('flow');
    if (requestedFlow !== 'sign-in' && requestedFlow !== 'link') {
      setStatus(
        'This link is missing its flow. Please request a new email link.'
      );
      return;
    } else {
      console.log('Email Flow (email-link page):', requestedFlow);
    }

    // Set the flow state based on the URL parameter and save to local storage
    setFlow(requestedFlow);
    try {
      // Retrieve the email from local storage if available
      const storedEmail = window.localStorage.getItem(emailStorageKey);
      if (storedEmail) {
        setEmail(storedEmail);
        setStatus('');
        setEmailSaved(true);
      } else {
        setEmailSaved(false);
        setStatus('Please enter your email to continue.');
      }
      //setEmail(window.localStorage.getItem(emailStorageKey) ?? '');
    } catch (error) {
      // If reading from local storage returns null an error, log it and set a status message.
      console.warn('Could not read the saved email address:', error);
      setStatus(
        'Error detecting your email address. Please request a new email link.'
      );
      return;
    }
  }, []);

  /**
   * This function handles the email link sign-in or linking process.
   * @param event Our Form submission event.
   * @returns
   */

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading || submitting || completed || !flow || !linkUrl) {
      return;
    }

    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setStatus('Please enter a valid email to continue.');
      return;
    }

    setSubmitting(true);

    try {
      const auth = getAuth();

      // Check if our link is valid and matches our expected params.
      if (!isSignInWithEmailLink(auth, linkUrl)) {
        setStatus('This email link is invalid or expired.');
        return;
      }

      const currentUser = auth.currentUser;

      // If we're in the sign in flow and our current user is anonymous, we want to stop that flow.
      // User should never be anonymous in the sign-in flow.
      if (flow === 'sign-in' && currentUser) {
        if (currentUser.isAnonymous) {
          setStatus('Bruh how did you get here?');
          console.log('Anonymous user accessing sign-in flow');
        } else {
          setStatus('code check for a user already signed in');
          console.log(
            'Recieved flow sign-in and a current user. A user may already be signed in here?'
          );
        }
        return;
      }

      // If our flow is link
      if (flow === 'link') {
        // Check if the user is not anonymous, the current user is not anounymous
        // or if the current user and the cached user are mismatched. These should all
        // prevent sign in through this flow.
        if (
          !user?.isAnonymous ||
          !currentUser?.isAnonymous ||
          currentUser.uid !== user.uid
        ) {
          setStatus('Return to the browser where you started linking email.');
          return;
        }

        const credential = EmailAuthProvider.credentialWithLink(
          normalizedEmail,
          linkUrl
        );

        try {
          // Since we're linking, we call this to link our current user with the appropriate credentials.
          await linkWithCredential(currentUser, credential);
          await finishSuccessfulAuth(
            'Email sign-in is now linked to your account. Please close this window.'
          );
        } catch (error) {
          const errorCode = getFirebaseErrorCode(error);

          // if we get another error besides the failed linking, throw that
          if (
            errorCode !== 'auth/credential-already-in-use' &&
            errorCode !== 'auth/email-already-in-use'
          ) {
            throw error;
          }
          // if we get a failed link, just flag for records. We handle sign in outside of this 'if'
          else {
            console.error(
              'Failed to sign in due to the following error: ',
              error
            );
          }

          // Read plays from anonymous account and save into local memory for transfer.
          // Delete from the source account to reduce duplicate data. Copied from Google sign in
          const plays = await getValidatedAndDelete(
            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            query(getCollection('p'), where('u', '==', user.uid)),
            LegacyPlayV
          );

          // Sign into the account that already owns this email credential.
          const result = await signInWithCredential(auth, credential);

          try {
            // Copy only missing plays; existing destination plays are preserved.
            await copyPlaysIfDestinationMissing(plays, result.user.uid);
          } catch (error) {
            console.error('Error copying plays to existing account:', error);
            setStatus(
              'You are signed in, but we could not copy your plays to your existing account. Please contact support.'
            );
            return;
          }

          await finishSuccessfulAuth(
            'Signed in to your existing account. Existing plays and preferences were kept.'
          );
        }

        return;
      }

      // For all other flows and account information, just sign in witht he email link
      await signInWithEmailLink(auth, normalizedEmail, linkUrl);
      await finishSuccessfulAuth(
        'You are signed in. Please close this window.'
      );
    } catch (error) {
      console.error('Error completing email authentication:', error);
      setStatus(
        'Could not complete email authentication. Check the email address or request a new link.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function finishSuccessfulAuth(successMessage: string) {
    // Now that we're logged in, remove the email data from local storage
    try {
      window.localStorage.removeItem(emailStorageKey);
    } catch (error) {
      // Authentication succeeded, but failed to remove from local storage
      // should not be reported as a failed sign-in.
      console.warn('Could not clear the saved email address:', error);
    }

    setStatus(successMessage);
    setCompleted(true);

    try {
      // replace the address with a generic link that doesn't have all the query data
      await router.replace(router.pathname, undefined, { shallow: true });
    } catch (error) {
      console.error(
        'Could not remove the email-link query from the URL:',
        error
      );
    }
  }

  /**
   * This is just a helper tool for interpreting the firebase erros
   * @param error Our error we recieved from firebase
   * @returns the error code in a clean format
   */
  function getFirebaseErrorCode(error: unknown): string | undefined {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string'
    ) {
      return error.code;
    }
    return undefined;
  }

  return (
    <>
      <DefaultTopBar />
      <ParentWebsiteHeader />
      {emailSaved}
      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <label>
          Email:
          <input
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
            required
          />
        </label>
        <button
          type="submit"
          disabled={loading || submitting || completed || !linkUrl || !flow}
        >
          {flow === 'link' ? 'Link email' : 'Sign in with email'}
        </button>
        <p role="status">{status}</p>
      </form>
    </>
  );
}
