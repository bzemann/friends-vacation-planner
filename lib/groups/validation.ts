export type ValidationResult =
  { ok: true; name: string } | { ok: false; message: string };

function validateLength(
  s: string,
  max: number,
  message: string,
): ValidationResult {
  const name = s.trim();
  if (name.length < 1 || name.length > max) {
    return { ok: false, message };
  }
  return { ok: true, name };
}

export function validateGroupName(s: string): ValidationResult {
  return validateLength(
    s,
    100,
    "Please enter a name between 1 and 100 characters.",
  );
}

export function validateDisplayName(s: string): ValidationResult {
  return validateLength(
    s,
    80,
    "Please enter a name between 1 and 80 characters.",
  );
}
