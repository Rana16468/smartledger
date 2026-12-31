import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { UAParser } from 'ua-parser-js'
import { GoogleOAuthProvider, GoogleLogin, type CredentialResponse } from '@react-oauth/google'
import { LoaderCircle, ShieldCheck, Wallet } from 'lucide-react'

import { tokenRecorded } from '../components/utils/LocalStore'
import { setCredentials, type User } from '../redux/slices/authSlice'
import { useAppDispatch } from '../redux/hooks'
import { API_BASE_URL } from '../lib/api'


// ⚠️ Next.js প্রজেক্টের authApi (useCreateAccountMutation) যে endpoint কল করে, এখানে ঠিক সেটাই বসাও।
const CREATE_ACCOUNT_URL = `${API_BASE_URL}/user/create-user`
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const IP_INFO_URL = import.meta.env.VITE_IP_INFO_URL ?? 'https://api.ipify.org?format=json'

type ApiEnvelope<T> = {
  success: boolean
  message?: string
  data: T
}

type CreateAccountResult = {
  accessToken?: string
  user?: User
}

type GoogleAuthProfile = {
  name: string
  email: string
  phone?: string
  os: string
  photo?: string
  browser: string
  device: string
  ipAddress: string
  isVerify: boolean
}

type GoogleClaims = {
  name?: string
  email?: string
  email_verified?: boolean
  picture?: string
}

const getDeviceMetadata = () => {
  const result = new UAParser(navigator.userAgent).getResult()
  const deviceName = [result.device.vendor, result.device.model].filter(Boolean).join(' ')

  return {
    browser: [result.browser.name, result.browser.version?.split('.')[0]].filter(Boolean).join(' ') || 'Unknown browser',
    os: [result.os.name, result.os.version].filter(Boolean).join(' ') || 'Unknown operating system',
    device: deviceName || result.device.type || 'Desktop',
  }
}

const readMessage = (payload: unknown, fallback: string) => {
  if (payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string') {
    return payload.message
  }
  return fallback
}

// বাংলাদেশি মোবাইল নম্বর: ১১ ডিজিট, 013–019 দিয়ে শুরু
const isValidBdPhone = (phone: string) => /^01[3-9]\d{8}$/.test(phone)

// ব্যাকএন্ড নতুন ইউজারের জন্য এই মেসেজ পাঠায়
const isPhoneRequiredMessage = (message: string) => message.includes('Phone number is required')

async function createGoogleAuthProfile(credential: string): Promise<GoogleAuthProfile> {
  const encodedPayload = credential.split('.')[1]
  if (!encodedPayload) throw new Error('Google returned an invalid credential.')

  const normalized = encodedPayload.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  const bytes = Uint8Array.from(atob(padded), character => character.charCodeAt(0))
  const claims = JSON.parse(new TextDecoder().decode(bytes)) as GoogleClaims

  const metadata = getDeviceMetadata()

  let ipAddress = 'N/A'
  try {
    const response = await fetch(IP_INFO_URL)
    if (response.ok) {
      const result = (await response.json()) as { ip?: string }
      ipAddress = result.ip || 'N/A'
    }
  } catch {
    ipAddress = 'N/A'
  }

  return {
    name: claims.name || 'Unknown',
    email: claims.email || 'Unknown',
    photo: claims.picture,
    os: metadata.os,
    browser: metadata.browser,
    device: metadata.device,
    ipAddress,
    isVerify: claims.email_verified ?? false,
  }
}

class CreateAccountError extends Error {
  phoneRequired: boolean
  constructor(message: string) {
    super(message)
    this.phoneRequired = isPhoneRequiredMessage(message)
  }
}

async function requestCreateAccount(profile: GoogleAuthProfile, credential: string, fallback: string) {
  const response = await fetch(CREATE_ACCOUNT_URL, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    // credential পাঠানো হচ্ছে যাতে ব্যাকএন্ডে Google ID token verify করা যায়
    body: JSON.stringify({ ...profile, credential }),
  })
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<CreateAccountResult> | null
  if (!response.ok || !payload?.success) {
    throw new CreateAccountError(readMessage(payload, fallback))
  }
  return payload.data
}

function LoginScreen() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()

  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  // নতুন ইউজার হলে এটা সেট হয় → একই পেজে "Almost done" ফর্ম দেখায়
  const [pendingProfile, setPendingProfile] = useState<GoogleAuthProfile | null>(null)
  const [pendingCredential, setPendingCredential] = useState('')
  const [accountName, setAccountName] = useState('')
  const [phone, setPhone] = useState('');



  const isPhoneValid = isValidBdPhone(phone)
  const canContinue = accountName.trim().length >= 2 && isPhoneValid
  const toggleLanguage = () => {
    const nextLanguage = i18n.resolvedLanguage === 'bn' ? 'en' : 'bn'
    void i18n.changeLanguage(nextLanguage).then(() => {
      try {
        window.localStorage.setItem('smartledger-language', nextLanguage)
      } catch (error) {
        console.error('LANGUAGE_PREFERENCE_SAVE_FAILED', error)
      }
    })
  }

  // টোকেন সেভ + redux আপডেট + হোমে redirect
  const finishLogin = (data: CreateAccountResult, fallbackUser: { name: string; email: string; phone?: string; photo?: string }) => {
    if (!data.accessToken || !tokenRecorded(data.accessToken)) {
      throw new Error('Could not save the login token.')
    }
    // ব্যাকএন্ড user পাঠালে সেটাই, না পাঠালে Google profile থেকে বানানো
    const user = (data.user ?? fallbackUser) as User
    dispatch(setCredentials({ user, token: data.accessToken }))
    navigate('/', { replace: true })
  }

  // ---------- STEP 1: Google বাটনে ক্লিক ----------
  //  • একাউন্ট আগে থেকেই থাকলে → সাথে সাথে লগইন
  //  • একাউন্ট না থাকলে (Phone number is required) → একই পেজে ফোন নম্বর ফর্ম
  async function handleGoogleSuccess(response: CredentialResponse) {
    if (!response.credential) {
      setErrorMsg(t('Google sign-in failed. Please try again.'))
      return
    }

    setBusy(true)
    setErrorMsg('')
    try {
      const profile = await createGoogleAuthProfile(response.credential)
      try {
        const data = await requestCreateAccount(profile, response.credential, t('Could not sign you in. Please try again.'))
        finishLogin(data, { name: profile.name, email: profile.email, photo: profile.photo })
      } catch (requestError) {
        if (!(requestError instanceof CreateAccountError) || !requestError.phoneRequired) throw requestError
        setAccountName(profile.name === 'Unknown' ? '' : profile.name)
        setPendingProfile(profile)
        setPendingCredential(response.credential)
      }
    } catch (requestError) {
      setErrorMsg(requestError instanceof Error ? requestError.message : t('Could not sign you in. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  // ---------- STEP 2: নতুন ইউজার — নাম + ফোন নম্বর দিয়ে একাউন্ট তৈরি ----------
  async function handleCompleteSetup() {
    if (!pendingProfile || !canContinue) return

    setBusy(true)
    setErrorMsg('')
    try {
      const name = accountName.trim()
      const profile: GoogleAuthProfile = { ...pendingProfile, name, phone }
      const data = await requestCreateAccount(profile, pendingCredential, t('Could not create your account. Please try again.'))
      finishLogin(data, { name, email: profile.email, phone, photo: profile.photo })
    } catch (requestError) {
      setErrorMsg(requestError instanceof Error ? requestError.message : t('Could not create your account. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  function cancelSetup() {
    setPendingProfile(null)
    setPendingCredential('')
    setPhone('')
    setErrorMsg('')
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-8">
        <div className="mb-8 flex items-center gap-3 text-xl font-bold">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white"><Wallet size={21} /></span>
          <span>Finora</span>
          <button
            type="button"
            className="ml-auto rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium dark:border-slate-700"
            onClick={toggleLanguage}
          >
            {i18n.resolvedLanguage === 'bn' ? 'English' : 'বাংলা'}
          </button>
        </div>

        {pendingProfile ? (
          /* ============ Almost done: নাম (এডিটেবল) + মোবাইল নম্বর ============ */
          <div>
            <h1 className="text-3xl font-bold">
              {pendingProfile.name !== 'Unknown'
                ? t('Almost done, {{name}}', { name: pendingProfile.name.split(' ')[0] })
                : t('Almost done')}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">{t('Add your mobile number to finish creating your account.')}</p>

            <label className="mt-6 block">
              <span className="text-sm font-semibold">{t('Full name')}</span>
              <input
                type="text"
                autoComplete="name"
                placeholder={t('Your full name')}
                className="input mt-2"
                value={accountName}
                onChange={event => { setAccountName(event.target.value); setErrorMsg('') }}
              />
            </label>

            <label className="mt-4 block">
              <span className="text-sm font-semibold">{t('Mobile number')}</span>
              <input
                inputMode="numeric"
                autoComplete="tel"
                placeholder={t('01XXXXXXXXX')}
                maxLength={11}
                className="input mt-2"
                value={phone}
                onChange={event => { setPhone(event.target.value.replace(/\D/g, '')); setErrorMsg('') }}
              />
            </label>
            {phone.length > 0 && !isPhoneValid && (
              <p className="mt-1.5 text-xs text-rose-500">{t('Enter a valid 11-digit Bangladeshi mobile number (013–019).')}</p>
            )}
            {errorMsg && <p role="alert" className="mt-3 text-xs text-rose-500">{errorMsg}</p>}

            <button
              type="button"
              className="btn mt-5 w-full"
              disabled={!canContinue || busy}
              onClick={() => void handleCompleteSetup()}
            >
              {busy ? t('Creating your account…') : t('Create account')}
            </button>
            <button type="button" className="mt-3 text-xs text-slate-500 underline" onClick={cancelSetup}>
              {t('Use a different Google account')}
            </button>
          </div>
        ) : (
          /* ============ Google sign in ============ */
          <div>
            <h1 className="text-3xl font-bold">{t('Sign in to your business')}</h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">{t('Continue with your Google account. New here? We’ll ask for your mobile number to create your account.')}</p>

            <div className={`mt-6 flex justify-center ${busy ? 'pointer-events-none opacity-50' : ''}`}>
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setErrorMsg(t('Google sign-in failed. Please try again.'))}
                shape="pill"
                theme="outline"
                size="medium"
                width="320"
                text="continue_with"
              />
            </div>
            {busy && (
              <p className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-500">
                <LoaderCircle className="animate-spin" size={14} />{t('Checking your account…')}
              </p>
            )}
            {errorMsg && <p role="alert" className="mt-3 text-center text-xs text-rose-500">{errorMsg}</p>}

            <div className="mt-8 flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <ShieldCheck className="mt-0.5 shrink-0 text-emerald-600" size={19} />
              <span>{t('Your email comes verified from Google. Browser, operating system, and device details are sent for this login session.')}</span>
            </div>
          </div>
        )}
      </section>
    </main>
  )
};




// https://console.cloud.google.com/auth/clients?organizationId=0&project=gen-lang-client-0267165256
export default function Login() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <LoginScreen />
    </GoogleOAuthProvider>
  )
}