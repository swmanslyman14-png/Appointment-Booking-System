/** Client-side rules mirroring the API validation (zod schemas in backend/src/validators). */
export const nameRules = (t) => [
  { required: true, whitespace: true, message: t('v.required') },
  { min: 2, message: t('v.nameMin') },
  { max: 120 },
];

export const emailRules = (t) => [
  { required: true, message: t('v.required') },
  { type: 'email', message: t('v.email') },
];

const passwordBytesRule = (t) => ({
  validator: (_, value) =>
    !value || new TextEncoder().encode(value).length <= 72
      ? Promise.resolve()
      : Promise.reject(new Error(t('v.passBytes'))),
});

export const passwordRules = (t) => [
  { required: true, message: t('v.required') },
  { min: 8, message: t('v.passMin') },
  passwordBytesRule(t),
  { pattern: /\p{L}/u, message: t('v.passLetter') },
  { pattern: /\p{N}/u, message: t('v.passDigit') },
];

export const loginPasswordRules = (t) => [
  { required: true, message: t('v.required') },
  passwordBytesRule(t),
];

/** Shows server-side `details[]` next to the matching form fields. Returns true if any were applied. */
export function applyServerErrors(form, error) {
  if (!Array.isArray(error?.details) || error.details.length === 0) return false;
  form.setFields(
    error.details
      .filter((d) => d?.field)
      .map((d) => ({ name: String(d.field).split('.'), errors: [d.message] }))
  );
  return true;
}
