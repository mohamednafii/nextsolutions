'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { copy, legal } from '@/content/lp/agence-voyage'
import { orderFieldOrder, orderSchema, type OrderField, type OrderInput, type OrderResponse } from '@/lib/lp/order'
import { ArrowRight } from './icons'
import { whatsappHref } from '@/lib/site'
import { captureUtm, metaContext, trackCustom, trackLeadOnce } from './tracking'
import { lines } from './text'

const o = copy.order
type Failure = Exclude<keyof typeof o.failure, 'title' | 'whatsapp' | 'whatsappMessage'> | null
type Status = 'idle' | 'sending' | 'success' | 'error'

const fieldId = (k: OrderField) => (k === 'languages' ? 'lv-f-languages-fr' : `lv-f-${k}`)

function newOrderId() {
  // randomUUID needs a secure context (https / localhost); getRandomValues works everywhere.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(b, (x: number) => x.toString(16).padStart(2, '0')).join('')
}

/**
 * Order form. Validation is shared with the server (lib/lp/order.ts). Confirmation only after the
 * server says the order was accepted by the destination. Values are kept on any failure.
 * One random orderId per form = idempotency key: double clicks and retries never create two orders.
 */
export function OrderForm() {
  const [status, setStatus] = useState<Status>('idle')
  const [failure, setFailure] = useState<Failure>(null)
  const sending = useRef(false)
  const orderId = useRef<string | null>(null)
  const successRef = useRef<HTMLDivElement>(null)
  const errorsSent = useRef(new Set<string>())
  const failedAttempts = useRef(0)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, submitCount },
  } = useForm<OrderInput>({
    resolver: zodResolver(orderSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    shouldFocusError: false, // done below, in field order, including the checkbox groups
    defaultValues: { name: '', agency: '', city: '', phone: '', email: '', languages: [], terms: false as unknown as true, nsHp: '' },
  })

  useEffect(() => {
    captureUtm()
  }, [])

  useEffect(() => {
    if (status === 'success') successRef.current?.focus()
  }, [status])

  const focusFirst = (keys: string[]) => {
    const first = orderFieldOrder.find((k) => keys.includes(k))
    if (first) document.getElementById(fieldId(first))?.focus()
  }

  /**
   * FormError once per distinct error (kind + fields) per visit, with the attempt number — one visitor clicking
   * "Valider" 30 times no longer shows up as 30 errors. FormBlocked once, from the 3rd failed attempt:
   * a visitor who really wants to order and cannot (the case that costs a lead).
   */
  const reportError = (kind: string, fields?: string) => {
    failedAttempts.current += 1
    const attempt = failedAttempts.current
    const key = `${kind}|${fields ?? ''}`
    if (!errorsSent.current.has(key) && trackCustom('FormError', { kind, ...(fields ? { fields } : {}), attempt })) {
      errorsSent.current.add(key)
    }
    if (attempt === 3) trackCustom('FormBlocked', { kind, ...(fields ? { fields } : {}) })
  }

  const onInvalid = (errs: FieldErrors<OrderInput>) => {
    reportError('validation', Object.keys(errs).join(','))
    focusFirst(Object.keys(errs))
  }

  const onSubmit = async (data: OrderInput) => {
    if (sending.current) return
    sending.current = true
    setStatus('sending')
    setFailure(null)
    orderId.current ??= newOrderId()
    try {
      const res = await fetch('/api/lp/agence-voyage/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, orderId: orderId.current, utm: captureUtm(), ...metaContext() }),
      })
      const json = (await res.json().catch(() => null)) as OrderResponse | null
      if (res.ok && json?.ok) {
        // Lead ONLY now: the server confirmed the order was saved (never on click, error or retry).
        trackLeadOnce(json.orderId, { duplicate: json.duplicate, lead: json.lead })
        setStatus('success')
        return
      }
      if (json && !json.ok && json.error === 'validation' && json.fields?.length) {
        const known = json.fields.filter((f): f is OrderField => (orderFieldOrder as string[]).includes(f))
        known.forEach((f) => setError(f, { type: 'server', message: f }))
        focusFirst(known)
        setFailure('validation')
      } else if (json && !json.ok && (json.error === 'not_configured' || json.error === 'rate_limited')) {
        setFailure(json.error)
      } else {
        setFailure('generic')
      }
      reportError(json && !json.ok ? json.error : `http_${res.status}`)
      setStatus('error')
    } catch {
      reportError('network')
      setFailure('network')
      setStatus('error')
    } finally {
      sending.current = false
    }
  }

  if (status === 'success') {
    return (
      <div ref={successRef} tabIndex={-1} role="status" className="lv-success">
        <svg viewBox="0 0 48 48" className="lv-success__icon" aria-hidden="true">
          <circle cx="24" cy="24" r="24" fill="#143B33" />
          <path d="M14 24.5l7 7 13-14" fill="none" stroke="#2BC77A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h3 className="lv-success__title">{copy.success.heading}</h3>
        <p className="lv-success__text">{copy.success.text}</p>
      </div>
    )
  }

  const err = (k: OrderField) => (errors[k] ? o.errors[k] : undefined)
  const describe = (k: OrderField) => (errors[k] ? `lv-e-${k}` : undefined)
  const errorEl = (k: OrderField) =>
    err(k) ? (
      <p id={`lv-e-${k}`} className="lv-field__error">
        {err(k)}
      </p>
    ) : null

  const textField = (
    k: 'name' | 'agency' | 'city' | 'phone' | 'email',
    props: { type?: string; autoComplete: string; inputMode?: 'tel' | 'email' | 'text'; className?: string },
  ) => (
    <div className={`lv-field ${props.className ?? ''}`}>
      <label htmlFor={`lv-f-${k}`} className="lv-label">
        {o.fields[k]}
      </label>
      <input
        id={`lv-f-${k}`}
        type={props.type ?? 'text'}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        className="lv-input"
        aria-invalid={errors[k] ? true : undefined}
        aria-describedby={describe(k)}
        {...(k === 'email' ? { autoCapitalize: 'none', spellCheck: false } : {})}
        {...register(k)}
      />
      {errorEl(k)}
    </div>
  )

  const hasErrors = Object.keys(errors).length > 0
  const isSending = status === 'sending'

  return (
    <form className="lv-form" onSubmit={(e) => void handleSubmit(onSubmit, onInvalid)(e)} noValidate>
      {textField('name', { autoComplete: 'name' })}
      {textField('agency', { autoComplete: 'organization' })}
      <div className="lv-form__row">
        {textField('city', { autoComplete: 'address-level2' })}
        {textField('phone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
      </div>
      {textField('email', { type: 'email', autoComplete: 'email', inputMode: 'email' })}

      <fieldset className="lv-field lv-langs" aria-describedby={describe('languages')}>
        <legend className="lv-label">{o.fields.languages}</legend>
        <div className="lv-langs__grid">
          {o.languages.map((l) => (
            <label key={l.value} className="lv-check">
              <input
                id={`lv-f-languages-${l.value}`}
                type="checkbox"
                value={l.value}
                aria-invalid={errors.languages ? true : undefined}
                {...register('languages')}
              />
              <span className="lv-check__box" aria-hidden="true" />
              <span>{l.label}</span>
            </label>
          ))}
        </div>
        {errorEl('languages')}
      </fieldset>

      {/* Honeypot (bots fill it; people never see it). */}
      {/* Not named "company": browsers autofill that name and the order was then silently dropped. */}
      <div className="lv-hp" aria-hidden="true">
        <label htmlFor="lv-f-nshp">{o.honeypot}</label>
        <input
          id="lv-f-nshp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          data-form-type="other"
          {...register('nsHp')}
        />
      </div>

      <fieldset className="lv-pay">
        <legend className="lv-pay__title">{o.paymentTitle}</legend>
        <label className="lv-radio">
          <input type="radio" name="payment" value="virement-bancaire" checked readOnly />
          <span className="lv-radio__dot" aria-hidden="true" />
          <span>{o.paymentMethod}</span>
        </label>
        <p className="lv-pay__terms" id="lv-form-terms">
          {lines(o.paymentTerms)}
        </p>
      </fieldset>

      <div className="lv-field lv-terms">
        <label className="lv-check">
          <input
            id="lv-f-terms"
            type="checkbox"
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={describe('terms')}
            {...register('terms')}
          />
          <span className="lv-check__box" aria-hidden="true" />
          <span>
            {o.agreement.before}
            {legal.cgv ? (
              <a href={legal.cgv} target="_blank" rel="noopener">
                {o.agreement.link}
              </a>
            ) : (
              o.agreement.link
            )}
          </span>
        </label>
        {errorEl('terms')}
      </div>

      <div role="alert" className="lv-form__alert">
        {status === 'error' && failure ? (
          <div className="lv-alert">
            <p className="lv-alert__title">{o.failure.title}</p>
            <p>{o.failure[failure]}</p>
            {failure !== 'validation' && whatsappHref(o.failure.whatsappMessage) ? (
              <p>
                <a href={whatsappHref(o.failure.whatsappMessage)} target="_blank" rel="noopener">
                  {o.failure.whatsapp}
                </a>
              </p>
            ) : null}
          </div>
        ) : hasErrors && submitCount > 0 ? (
          <p className="lv-alert lv-alert--inline">{o.errors.summary}</p>
        ) : null}
      </div>

      <button type="submit" className="lv-btn lv-btn--block" disabled={isSending} aria-disabled={isSending || undefined}>
        {isSending ? (
          <>
            <span className="lv-spinner" aria-hidden="true" />
            {o.sending}
          </>
        ) : (
          <>
            {o.submit}
            <ArrowRight className="lv-btn__icon" />
          </>
        )}
      </button>

      <p className="lv-form__confirm">{lines(o.confirmation)}</p>
      <p className="lv-form__privacy">
        {lines(o.privacy.before)}
        <a href={legal.privacy}>{o.privacy.link}</a>
      </p>
    </form>
  )
}
